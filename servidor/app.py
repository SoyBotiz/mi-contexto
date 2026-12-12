"""Servidor de Mi Contexto.

Guarda una familia por documento y corre a los agentes cuando alguien manda
un mensaje. La familia entra con correo y contraseña; se une con el código
que comparte quien creó la familia, que es quien ve todo. La persona no tiene
cuenta: su pantalla se abre con un enlace o QR, para no pedirle nunca una
contraseña.

    uvicorn servidor.app:app --port 8377

Seguridad, en corto:
- lo personal se guarda sellado (cifrado.py); las llaves y correos, como huella;
- toda consulta a la base lleva parámetros, nunca texto pegado;
- todo lo que llega se revisa en saneo.py antes de guardarse;
- cada ruta declara qué rol puede usarla y `vista()` decide qué ve cada quien.

Variables: MC_DATOS (carpeta de la base), MC_LLAVE_DATOS (llave de cifrado),
MC_BASE (dirección pública, para enlaces y QR), y las de modelo.py,
escucha.py, voz.py y correo.py.
"""
import hashlib
import hmac
import io
import json
import os
import re
import secrets
import sqlite3
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import segno
from fastapi import Body, Depends, FastAPI, File, Form, Header, HTTPException, Request, Response, UploadFile
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

from . import agentes, cifrado, correo, entrevista, escucha, memoria, modelo, saneo, semilla, voz

RAIZ = Path(__file__).resolve().parent.parent
DATOS = Path(os.environ.get("MC_DATOS", RAIZ / "datos"))
DATOS.mkdir(parents=True, exist_ok=True)
cifrado.preparar(DATOS)
BASE = os.environ.get("MC_BASE", "").rstrip("/")
TOPE_AUDIO = 12 * 1024 * 1024
TOPE_EXPEDIENTE = 3 * 1024 * 1024
TOPE_FAMILIAS = 300
DIAS_DE_SESION = 30
MINUTOS_DE_REPUESTO = 30
MINUTOS_DE_FICHA = 20
SIN_ENVIAR = ("preparando", "borrador", "detenido")
# Sin letras ni números que se confundan al dictarlos (O y 0, I y 1, L).
LETRAS_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def ahora() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def nuevo_id(prefijo: str) -> str:
    return prefijo + secrets.token_hex(4)


# Freno a quien prueba contraseñas o códigos: pocos intentos por dirección.
TOPE_INTENTOS = int(os.environ.get("MC_TOPE_INTENTOS", "12"))
_intentos: dict[str, list[float]] = {}


def frenar(pedido: Request, ventana: int = 300):
    quien = pedido.client.host if pedido.client else "?"
    hoy = time.time()
    recientes = [t for t in _intentos.get(quien, []) if hoy - t < ventana]
    if len(recientes) >= TOPE_INTENTOS:
        raise HTTPException(429, "Demasiados intentos. Espera unos minutos y prueba otra vez.")
    _intentos[quien] = recientes + [hoy]


class Almacen:
    """SQLite con un candado: un solo proceso, cambios de uno en uno.
    Todas las consultas usan parámetros (?), nunca texto pegado."""

    def __init__(self, ruta: Path):
        self.c = sqlite3.connect(ruta, check_same_thread=False)
        self.candado = threading.RLock()
        with self.candado:
            self.c.executescript("""
                CREATE TABLE IF NOT EXISTS familias (id TEXT PRIMARY KEY, doc BLOB NOT NULL, version INTEGER NOT NULL);
                CREATE TABLE IF NOT EXISTS sesiones (huella TEXT PRIMARY KEY, familia TEXT NOT NULL, rol TEXT NOT NULL, quien TEXT NOT NULL, creada REAL NOT NULL, secreto BLOB);
                CREATE TABLE IF NOT EXISTS audios (familia TEXT NOT NULL, id TEXT NOT NULL, mime TEXT NOT NULL, datos BLOB NOT NULL, PRIMARY KEY (familia, id));
                CREATE TABLE IF NOT EXISTS cuentas (huella TEXT PRIMARY KEY, correo BLOB NOT NULL, sal BLOB NOT NULL, clave BLOB NOT NULL, familia TEXT NOT NULL, quien TEXT NOT NULL, rol TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS codigos (huella TEXT PRIMARY KEY, familia TEXT NOT NULL, secreto BLOB NOT NULL);
                CREATE TABLE IF NOT EXISTS repuestos (huella TEXT PRIMARY KEY, cuenta TEXT NOT NULL, vence REAL NOT NULL);
                CREATE TABLE IF NOT EXISTS fichas (huella TEXT PRIMARY KEY, familia TEXT NOT NULL, para TEXT NOT NULL, vence REAL NOT NULL);
            """)
            self.c.commit()

    def _uno(self, consulta: str, datos: tuple = ()):
        with self.candado:
            return self.c.execute(consulta, datos).fetchone()

    def _hacer(self, consulta: str, datos: tuple = ()):
        with self.candado:
            self.c.execute(consulta, datos)
            self.c.commit()

    # ——— Familias ———

    def leer(self, fid: str) -> tuple[dict, int]:
        fila = self._uno("SELECT doc, version FROM familias WHERE id = ?", (fid,))
        if not fila:
            raise HTTPException(404, "Esa familia ya no existe.")
        return json.loads(cifrado.abrir(fila[0])), fila[1]

    def _guardar(self, fid: str, doc: dict, version: int):
        sellado = cifrado.sellar(json.dumps(doc, ensure_ascii=False).encode())
        self._hacer("INSERT INTO familias VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET doc = excluded.doc, version = excluded.version",
                    (fid, sellado, version))

    def crear(self, fid: str, doc: dict):
        with self.candado:
            fila = self._uno("SELECT version FROM familias WHERE id = ?", (fid,))
            self._guardar(fid, doc, (fila[0] if fila else 0) + 1)

    def cambiar(self, fid: str, hacer):
        """Lee, aplica `hacer(doc)` y guarda, todo bajo el candado."""
        with self.candado:
            doc, version = self.leer(fid)
            resultado = hacer(doc)
            self._guardar(fid, doc, version + 1)
            return resultado

    def cuantas(self) -> int:
        return self._uno("SELECT COUNT(*) FROM familias")[0]

    # ——— Sesiones ———

    def sesion(self, llave: str) -> dict | None:
        h = cifrado.huella(llave)
        fila = self._uno("SELECT familia, rol, quien, creada, secreto FROM sesiones WHERE huella = ?", (h,))
        if not fila:
            return None
        # Las sesiones de login caducan; la pantalla de la persona, no.
        if fila[4] is None and time.time() - fila[3] > DIAS_DE_SESION * 86400:
            self._hacer("DELETE FROM sesiones WHERE huella = ?", (h,))
            return None
        return {"familia": fila[0], "rol": fila[1], "quien": fila[2], "llave": llave}

    def dar_llave(self, fid: str, rol: str, quien: str, fija: bool = False) -> str:
        llave = secrets.token_urlsafe(24)
        secreto = cifrado.sellar(llave.encode()) if fija else None
        self._hacer("INSERT INTO sesiones VALUES (?, ?, ?, ?, ?, ?)", (cifrado.huella(llave), fid, rol, quien, time.time(), secreto))
        return llave

    def llave_fija(self, fid: str, rol: str, quien: str = "") -> str:
        """Llave que hay que poder volver a mostrar: la de la pantalla de la
        persona (va en su QR) y la de la familia de ejemplo."""
        with self.candado:
            fila = self._uno("SELECT secreto FROM sesiones WHERE familia = ? AND rol = ? AND secreto IS NOT NULL", (fid, rol))
            return cifrado.abrir(fila[0]).decode() if fila else self.dar_llave(fid, rol, quien, fija=True)

    def llave_de(self, fid: str, rol: str) -> str | None:
        fila = self._uno("SELECT secreto FROM sesiones WHERE familia = ? AND rol = ? AND secreto IS NOT NULL", (fid, rol))
        return cifrado.abrir(fila[0]).decode() if fila else None

    def quitar_rol(self, fid: str, rol: str):
        self._hacer("DELETE FROM sesiones WHERE familia = ? AND rol = ?", (fid, rol))

    def quitar_llave(self, llave: str):
        self._hacer("DELETE FROM sesiones WHERE huella = ?", (cifrado.huella(llave),))

    # ——— Audios ———

    def guardar_audio(self, fid: str, aid: str, mime: str, datos: bytes):
        self._hacer("INSERT OR REPLACE INTO audios VALUES (?, ?, ?, ?)", (fid, aid, mime, cifrado.sellar(datos)))

    def audio(self, fid: str, aid: str) -> tuple[str, bytes] | None:
        fila = self._uno("SELECT mime, datos FROM audios WHERE familia = ? AND id = ?", (fid, aid))
        return (fila[0], cifrado.abrir(fila[1])) if fila else None

    def borrar_audios(self, fid: str):
        self._hacer("DELETE FROM audios WHERE familia = ?", (fid,))

    # ——— Cuentas ———

    def cuenta(self, correo_: str) -> dict | None:
        f = self._uno("SELECT huella, sal, clave, familia, quien, rol FROM cuentas WHERE huella = ?", (cifrado.huella(correo_),))
        return {"huella": f[0], "sal": f[1], "clave": f[2], "familia": f[3], "quien": f[4], "rol": f[5]} if f else None

    def crear_cuenta(self, correo_: str, clave: str, fid: str, quien: str, rol: str):
        sal = secrets.token_bytes(16)
        self._hacer("INSERT INTO cuentas VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (cifrado.huella(correo_), cifrado.sellar(correo_.encode()), sal, cifrado.clave(clave, sal), fid, quien, rol))

    def con_cuenta(self, fid: str) -> list[str]:
        with self.candado:
            return [f[0] for f in self.c.execute("SELECT quien FROM cuentas WHERE familia = ?", (fid,)).fetchall()]

    def cuenta_de(self, fid: str, quien: str) -> str | None:
        f = self._uno("SELECT huella FROM cuentas WHERE familia = ? AND quien = ?", (fid, quien))
        return f[0] if f else None

    def correo_de(self, huella_cuenta: str) -> str | None:
        f = self._uno("SELECT correo FROM cuentas WHERE huella = ?", (huella_cuenta,))
        return cifrado.abrir(f[0]).decode() if f else None

    def cambiar_clave(self, huella_cuenta: str, clave: str) -> dict | None:
        """Pone la contraseña nueva y cierra todas las sesiones de esa cuenta."""
        with self.candado:
            f = self._uno("SELECT familia, quien, rol FROM cuentas WHERE huella = ?", (huella_cuenta,))
            if not f:
                return None
            sal = secrets.token_bytes(16)
            self.c.execute("UPDATE cuentas SET sal = ?, clave = ? WHERE huella = ?", (sal, cifrado.clave(clave, sal), huella_cuenta))
            self.c.execute("DELETE FROM sesiones WHERE familia = ? AND quien = ? AND rol = ? AND secreto IS NULL", f)
            self.c.execute("DELETE FROM repuestos WHERE cuenta = ?", (huella_cuenta,))
            self.c.commit()
            return {"familia": f[0], "quien": f[1], "rol": f[2]}

    def sacar(self, fid: str, quien: str | None = None):
        """Borra la cuenta y cierra las sesiones de un familiar (o de todos)."""
        with self.candado:
            if quien is None:
                self.c.execute("DELETE FROM cuentas WHERE familia = ? AND rol = 'familiar'", (fid,))
                self.c.execute("DELETE FROM sesiones WHERE familia = ? AND rol = 'familiar'", (fid,))
            else:
                self.c.execute("DELETE FROM cuentas WHERE familia = ? AND quien = ? AND rol = 'familiar'", (fid, quien))
                self.c.execute("DELETE FROM sesiones WHERE familia = ? AND quien = ? AND rol = 'familiar'", (fid, quien))
            self.c.commit()

    # ——— Código de familia y cambio de contraseña ———

    def codigo_de(self, fid: str) -> str:
        with self.candado:
            f = self._uno("SELECT secreto FROM codigos WHERE familia = ?", (fid,))
            if f:
                return cifrado.abrir(f[0]).decode()
            codigo = "".join(secrets.choice(LETRAS_CODIGO) for _ in range(6))
            self._hacer("INSERT INTO codigos VALUES (?, ?, ?)", (cifrado.huella(codigo), fid, cifrado.sellar(codigo.encode())))
            return codigo

    def familia_de_codigo(self, codigo: str) -> str | None:
        f = self._uno("SELECT familia FROM codigos WHERE huella = ?", (cifrado.huella(codigo),))
        return f[0] if f else None

    def repuesto_nuevo(self, huella_cuenta: str) -> str:
        ficha = secrets.token_urlsafe(24)
        with self.candado:
            self.c.execute("DELETE FROM repuestos WHERE vence < ? OR cuenta = ?", (time.time(), huella_cuenta))
            self.c.execute("INSERT INTO repuestos VALUES (?, ?, ?)", (cifrado.huella(ficha), huella_cuenta, time.time() + MINUTOS_DE_REPUESTO * 60))
            self.c.commit()
        return ficha

    def repuesto_usar(self, ficha: str) -> str | None:
        """Sirve una sola vez y sólo dentro de su plazo."""
        with self.candado:
            h = cifrado.huella(ficha)
            f = self._uno("SELECT cuenta, vence FROM repuestos WHERE huella = ?", (h,))
            self._hacer("DELETE FROM repuestos WHERE huella = ?", (h,))
            return f[0] if f and f[1] > time.time() else None


    # ——— Fichas para subir una foto desde el teléfono ———

    def ficha_nueva(self, fid: str, para: str) -> str:
        ficha = secrets.token_urlsafe(18)
        with self.candado:
            self.c.execute("DELETE FROM fichas WHERE vence < ?", (time.time(),))
            self.c.execute("INSERT INTO fichas VALUES (?, ?, ?, ?)", (cifrado.huella(ficha), fid, para, time.time() + MINUTOS_DE_FICHA * 60))
            self.c.commit()
        return ficha

    def ficha(self, ficha: str) -> tuple[str, str] | None:
        f = self._uno("SELECT familia, para FROM fichas WHERE huella = ? AND vence > ?", (cifrado.huella(ficha), time.time()))
        return (f[0], f[1]) if f else None

    def ficha_gastar(self, ficha: str):
        self._hacer("DELETE FROM fichas WHERE huella = ?", (cifrado.huella(ficha),))


A = Almacen(DATOS / "micontexto2.db")


def asegurar_llaves(fid: str, doc: dict):
    """La pantalla de la persona siempre tiene su enlace. A quien se borra del
    expediente o se marca «no se menciona» se le cierra la cuenta."""
    siguen = {f["id"] for f in doc["familia"] if not f.get("vetado")}
    for quien in set(A.con_cuenta(fid)) - siguen:
        A.sacar(fid, quien)
    A.llave_fija(fid, "persona")


def sembrar_demo():
    A.crear("demo", semilla.familia_ejemplo())
    A.borrar_audios("demo")
    A.sacar("demo")
    A.llave_fija("demo", "admin", "rosa")
    asegurar_llaves("demo", A.leer("demo")[0])


try:
    A.leer("demo")
except HTTPException:
    sembrar_demo()


# ——— Sesión y vistas ———

def sesion(x_llave: str = Header(default="")) -> dict:
    s = A.sesion(x_llave[:200]) if x_llave else None
    if not s:
        raise HTTPException(401, "Tu sesión terminó. Vuelve a entrar.")
    return s


def solo(*roles):
    def revisar(s: dict = Depends(sesion)) -> dict:
        if s["rol"] not in roles:
            raise HTTPException(403, "Eso lo hace quien creó la familia.")
        return s
    return revisar


GENTE = ("admin", "familiar", "persona")  # la llave «lector» sólo lee la memoria


def lector(x_llave: str = Header(default=""), authorization: str = Header(default="")) -> dict:
    """Otra IA entra con la llave de sólo lectura, en X-Llave o como Bearer."""
    llave = x_llave or authorization.removeprefix("Bearer ").strip()
    s = A.sesion(llave[:200]) if llave else None
    if not s or s["rol"] not in ("lector", "admin"):
        raise HTTPException(401, "Hace falta la llave de lectura que da la familia.")
    return s


def nombre_de(doc: dict, quien: str) -> str:
    return next((f["nombre"] for f in doc["familia"] if f["id"] == quien), "familia")


def marcar_origenes(doc: dict, antes: dict, quien: str):
    """Cada hecho nuevo o cambiado queda con quién lo escribió y cuándo."""
    ahora_hay = agentes.hechos_del_expediente(doc)
    marcas = {k: v for k, v in doc.get("origenes", {}).items() if k in ahora_hay}
    for hid, h in ahora_hay.items():
        if antes.get(hid, {}).get("texto") != h["texto"]:
            marcas[hid] = {"quien": nombre_de(doc, quien), "cuando": ahora()}
    doc["origenes"] = marcas


def cuida(s: dict, doc: dict) -> bool:
    """Quien creó la familia, o quien ella marcó como la persona que cuida."""
    return s["rol"] == "admin" or (s["rol"] == "familiar" and any(
        f["id"] == s["quien"] and f.get("cuida") and not f.get("vetado") for f in doc["familia"]))


def quien_cuida(s: dict = Depends(solo("admin", "familiar"))) -> dict:
    if not cuida(s, A.leer(s["familia"])[0]):
        raise HTTPException(403, "Esta parte es de quien cuida a la persona.")
    return s


def con_imagen(doc: dict, m: dict) -> dict:
    """Si el mensaje habla de un recuerdo que tiene foto, la lleva consigo con
    su título. Así la persona la ve sin recibir el expediente."""
    a = next((x for x in agentes.recuerdos_permitidos(doc) if x["id"] == m.get("recuerdo") and x.get("foto")), None)
    if not saneo.ajustes(doc.get("ajustes"))["fotos"]:
        a = None  # la familia apagó las fotos de recuerdos
    # Con voz elegida, todo mensaje con contexto tiene voz: si no está
    # grabada, se graba al pedirla. Así nunca suena la voz del aparato.
    con_voz = m.get("voz") or bool(voz.URL_REMOTA and m.get("contexto"))
    return {**m, "voz": con_voz, "imagen": {"titulo": a["titulo"], "foto": a["foto"]} if a else None,
            "nombrado": nombrado(doc, m)}


def nombrado(doc: dict, m: dict) -> dict | None:
    """La persona que el contexto presenta («Leo es tu nieto»), con su retrato,
    para que la pantalla la enseñe junto a quien manda el mensaje. Sólo si no
    está vetada y el contexto la sigue nombrando: si la familia lo corrigió a
    mano y ya no habla de ella, su foto no sale."""
    f = next((x for x in doc["familia"] if x["id"] == m.get("mencion") and not x.get("vetado")), None)
    if not f or not f.get("nombre") or f["id"] == m.get("de"):
        return None
    if agentes.regla.llano(f["nombre"]) not in agentes.regla.llano(m.get("contexto", "")):
        return None
    return {k: f.get(k, "") for k in ("nombre", "lazo", "tono", "foto")}


def visibles(doc: dict) -> list:
    return [con_imagen(doc, m) for m in doc["mensajes"] if m["estado"] not in SIN_ENVIAR]


def vista(fid: str, s: dict) -> dict:
    """Cada rol recibe sólo lo que necesita."""
    doc, version = A.leer(fid)
    comun = {"version": version, "rol": s["rol"], "yo": s["quien"], "demo": doc.get("demo", False),
             "ajustes": saneo.ajustes(doc.get("ajustes")), "cuido": cuida(s, doc),
             # avisos en el aparato: cada quien decide los suyos; apagados por omisión
             "avisos": (doc.get("avisos") or {}).get(s["quien"]) is True}
    cuidado = {"medicamentos": doc.get("medicamentos", []), "consultas": doc.get("consultas", [])[-20:]}
    if s["rol"] == "admin":
        return {**doc, **cuidado, **comun, "mensajes": visibles(doc), "conCuenta": A.con_cuenta(fid),
                "entrevista": {"faltan": sum(1 for x in entrevista.pendientes(doc) if not x.get("extra")), "hechas": hechas_de(doc)}}
    gente = [{k: f.get(k) for k in ("id", "nombre", "lazo", "tono", "foto")} | {"datos": [], "vetado": False}
             for f in doc["familia"] if not f.get("vetado")]
    persona = {k: doc["persona"].get(k, "") for k in ("nombre", "apodo")}
    if s["rol"] == "familiar":
        mios = [m for m in visibles(doc) if m["de"] == s["quien"]]
        return {**comun, **(cuidado if comun["cuido"] else {}), "persona": persona, "familia": gente, "mensajes": mios,
                "dudas": [], "anecdotas": [], "vetos": [], "notas": []}
    return {**comun, "persona": persona, "familia": gente,
            "mensajes": [{k: m.get(k) for k in ("id", "de", "cuando", "oido", "estado", "veces", "texto", "contexto", "audio", "voz", "imagen", "nombrado")}
                         for m in visibles(doc)]}


def mensaje_de(doc: dict, mid: str) -> dict:
    m = next((x for x in doc["mensajes"] if x["id"] == mid), None)
    if not m:
        raise HTTPException(404, "Ese mensaje ya no existe.")
    return m


def puede_ver(s: dict, m: dict):
    if s["rol"] == "familiar" and m["de"] != s["quien"]:
        raise HTTPException(403, "Ese mensaje es de otra persona de la familia.")
    if s["rol"] == "persona" and m["estado"] in SIN_ENVIAR:
        raise HTTPException(404, "Ese mensaje ya no existe.")


def direccion(pedido: Request) -> str:
    if BASE:
        return BASE
    esquema = pedido.headers.get("x-forwarded-proto", pedido.url.scheme)
    return f"{esquema}://{pedido.headers.get('host', 'localhost')}"


def invitacion(pedido: Request, fid: str) -> dict:
    codigo = A.codigo_de(fid)
    return {"codigo": f"{codigo[:3]}-{codigo[3:]}", "url": f"{direccion(pedido)}/web/entrar.html#c={codigo}",
            "pantalla": f"{direccion(pedido)}/app/#k={A.llave_fija(fid, 'persona')}"}


def datos_de_clave(datos: dict) -> str:
    clave = str(datos.get("clave") or "")
    if not 8 <= len(clave) <= 200:
        raise HTTPException(422, "La contraseña lleva al menos 8 letras o números.")
    return clave


def datos_de_cuenta(datos: dict) -> tuple[str, str]:
    correo_ = saneo.texto(datos.get("correo"), 120).lower()
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", correo_):
        raise HTTPException(422, "Ese correo no parece completo. Revísalo.")
    clave = datos_de_clave(datos)
    if A.cuenta(correo_):
        raise HTTPException(409, "Ese correo ya tiene cuenta. Entra con tu contraseña.")
    return correo_, clave


app = FastAPI(title="Mi Contexto", docs_url=None, redoc_url=None, openapi_url=None)
threading.Thread(target=voz.calentar, daemon=True).start()


@app.middleware("http")
async def cabeceras(pedido: Request, seguir):
    de_api = pedido.url.path.startswith("/api/")
    # Un panel de escritorio corre en un origen opaco: sólo puede leer respuestas
    # que acepten cualquier origen. No abre nada: aquí nadie entra por
    # cookie, toda ruta pide su llave en la cabecera X-Llave.
    if de_api and pedido.method == "OPTIONS":
        r = Response(status_code=204)
    else:
        r = await seguir(pedido)
    r.headers.setdefault("X-Content-Type-Options", "nosniff")
    if de_api:
        r.headers.setdefault("Cache-Control", "no-store")
        r.headers["Access-Control-Allow-Origin"] = "*"
        r.headers["Access-Control-Allow-Headers"] = "X-Llave, Content-Type"
        r.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
        r.headers["Access-Control-Max-Age"] = "600"
    return r


# ——— Entrada ———

@app.get("/api/salud")
def salud():
    return {"modelo": modelo.disponible(), "escucha": escucha.disponible(), "voz": voz.disponible(), "correo": correo.disponible()}


@app.get("/api/demo")
def demo():
    """La llave de la familia de ejemplo es pública a propósito: es la demostración."""
    return {"llave": A.llave_fija("demo", "admin", "rosa")}


@app.post("/api/entrar")
def entrar(pedido: Request, datos: dict = Body(...)):
    frenar(pedido)
    cuenta = A.cuenta(saneo.texto(datos.get("correo"), 120).lower())
    clave = str(datos.get("clave") or "")[:200]
    # Se calcula siempre, exista o no la cuenta, para tardar lo mismo.
    probada = cifrado.clave(clave, cuenta["sal"] if cuenta else b"0" * 16)
    if not cuenta or not hmac.compare_digest(probada, cuenta["clave"]):
        raise HTTPException(401, "El correo o la contraseña no coinciden.")
    return {"llave": A.dar_llave(cuenta["familia"], cuenta["rol"], cuenta["quien"])}


# Vincular un panel de escritorio sin escribir la contraseña ahí: quien ya entró al
# portal pide un código de un solo uso, que vive diez minutos, y lo escribe en
# el panel. El panel recibe una llave de sesión propia, con el mismo rol.
_vinculos: dict[str, tuple] = {}
LETRAS_VINCULO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # sin 0/O ni 1/I/L


@app.post("/api/vinculo")
def pedir_vinculo(s: dict = Depends(solo("admin", "familiar"))):
    ahora = time.time()
    for k in [k for k, v in _vinculos.items() if v[3] < ahora]:
        _vinculos.pop(k, None)
    codigo = "".join(secrets.choice(LETRAS_VINCULO) for _ in range(6))
    _vinculos[codigo] = (s["familia"], s["rol"], s["quien"], ahora + 600)
    return {"codigo": codigo, "minutos": 10}


@app.post("/api/vinculo/entrar")
def entrar_con_vinculo(pedido: Request, datos: dict = Body(...)):
    frenar(pedido)
    codigo = re.sub(r"[^A-Z0-9]", "", str(datos.get("codigo") or "").upper())[:6]
    v = _vinculos.pop(codigo, None)
    if not v or v[3] < time.time():
        raise HTTPException(404, "Ese código no sirve o ya venció. Pide otro en el portal.")
    return {"llave": A.llave_fija(v[0], v[1], v[2]) if v[0] == "demo" else A.dar_llave(v[0], v[1], v[2])}


@app.post("/api/salir")
def salir(s: dict = Depends(sesion)):
    # La familia de ejemplo y la pantalla de la persona comparten llave: no se les quita.
    if s["familia"] != "demo" and s["rol"] in ("admin", "familiar"):
        A.quitar_llave(s["llave"])
    return {"listo": True}


@app.post("/api/registro/familia")
def crear_familia(pedido: Request, datos: dict = Body(...)):
    frenar(pedido)
    persona, nombre, lazo = saneo.texto(datos.get("persona"), 60), saneo.texto(datos.get("nombre"), 60), saneo.texto(datos.get("lazo"), 40).lower()
    if not (persona and nombre and lazo):
        raise HTTPException(422, "Faltan datos: su nombre, tu nombre y qué eres de ella o de él.")
    correo_, clave = datos_de_cuenta(datos)
    if A.cuantas() >= TOPE_FAMILIAS:
        raise HTTPException(429, "Por ahora no se pueden crear más familias.")
    fid = nuevo_id("f")
    A.crear(fid, semilla.familia_nueva(persona, nombre, lazo))
    A.crear_cuenta(correo_, clave, fid, "yo", "admin")
    asegurar_llaves(fid, A.leer(fid)[0])
    grabar_preguntas(fid)  # para cuando llegue a la entrevista ya están dichas
    return {"llave": A.dar_llave(fid, "admin", "yo")}


def familia_del_codigo(codigo) -> str:
    fid = A.familia_de_codigo(re.sub(r"[^A-Z0-9]", "", str(codigo).upper())[:12])
    if not fid:
        raise HTTPException(404, "No encontramos ese código. Pídeselo otra vez a tu familia.")
    return fid


@app.get("/api/registro/codigo/{codigo}")
def ver_codigo(codigo: str, pedido: Request):
    """Con el código se ve a quién le escribe esta familia y quién falta por
    entrar, para que cada quien se elija en vez de duplicarse."""
    frenar(pedido)
    fid = familia_del_codigo(codigo)
    doc, _ = A.leer(fid)
    ya = set(A.con_cuenta(fid))
    return {"persona": doc["persona"]["nombre"],
            "libres": [{"id": f["id"], "nombre": f["nombre"], "lazo": f["lazo"]}
                       for f in doc["familia"] if not f.get("vetado") and f["id"] not in ya]}


@app.post("/api/registro/unirse")
def unirse(pedido: Request, datos: dict = Body(...)):
    frenar(pedido)
    fid = familia_del_codigo(datos.get("codigo", ""))
    correo_, clave = datos_de_cuenta(datos)
    quien = str(datos.get("quien") or "")[:24]
    nombre, lazo = saneo.texto(datos.get("nombre"), 60), saneo.texto(datos.get("lazo"), 40).lower()

    def aplicar(doc):
        if quien:
            f = next((x for x in doc["familia"] if x["id"] == quien and not x.get("vetado")), None)
            if not f or quien in A.con_cuenta(fid):
                raise HTTPException(409, "Esa persona ya entró con otra cuenta.")
            return quien
        if not (nombre and lazo):
            raise HTTPException(422, "Faltan tu nombre y qué eres de la persona.")
        if len(doc["familia"]) >= 60:
            raise HTTPException(429, "Esta familia ya no admite más personas.")
        nuevo = nuevo_id("f")
        doc["familia"].append({"id": nuevo, "nombre": nombre, "lazo": lazo, "tono": "", "datos": [], "vetado": False, "cuida": False})
        return nuevo

    yo = A.cambiar(fid, aplicar)
    A.crear_cuenta(correo_, clave, fid, yo, "familiar")
    return {"llave": A.dar_llave(fid, "familiar", yo)}


# ——— Contraseña olvidada ———

def enlace_de_repuesto(pedido: Request, huella_cuenta: str) -> str:
    return f"{direccion(pedido)}/web/entrar.html#r={A.repuesto_nuevo(huella_cuenta)}"


@app.post("/api/clave/olvide")
def olvide(pedido: Request, datos: dict = Body(...)):
    """Contesta lo mismo exista o no la cuenta, para no revelar quién tiene una."""
    frenar(pedido)
    cuenta = A.cuenta(saneo.texto(datos.get("correo"), 120).lower())
    if cuenta and correo.disponible():
        destino = A.correo_de(cuenta["huella"])
        threading.Thread(target=correo.mandar_enlace, args=(destino, enlace_de_repuesto(pedido, cuenta["huella"])), daemon=True).start()
    return {"listo": True, "correo": correo.disponible()}


@app.post("/api/clave/enlace")
def enlace_para_familiar(pedido: Request, datos: dict = Body(...), s: dict = Depends(solo("admin"))):
    """Quien creó la familia le da a un familiar un enlace para cambiar su contraseña."""
    if s["familia"] == "demo":
        raise HTTPException(403, "En la familia de ejemplo no hay cuentas que recuperar.")
    huella_cuenta = A.cuenta_de(s["familia"], str(datos.get("quien") or "")[:24])
    if not huella_cuenta:
        raise HTTPException(404, "Esa persona todavía no tiene cuenta.")
    return {"url": enlace_de_repuesto(pedido, huella_cuenta), "minutos": MINUTOS_DE_REPUESTO}


@app.post("/api/clave/nueva")
def clave_nueva(pedido: Request, datos: dict = Body(...)):
    frenar(pedido)
    clave = datos_de_clave(datos)
    huella_cuenta = A.repuesto_usar(str(datos.get("ficha") or "")[:80])
    cuenta = A.cambiar_clave(huella_cuenta, clave) if huella_cuenta else None
    if not cuenta:
        raise HTTPException(410, "Ese enlace ya no sirve. Pide uno nuevo.")
    return {"llave": A.dar_llave(cuenta["familia"], cuenta["rol"], cuenta["quien"])}


@app.get("/api/estado")
def estado(v: int = 0, s: dict = Depends(solo(*GENTE))):
    if v and v == A.leer(s["familia"])[1]:
        return Response(status_code=204)
    return vista(s["familia"], s)


@app.put("/api/avisos")
def guardar_avisos(datos: dict = Body(...), s: dict = Depends(solo("admin", "familiar"))):
    """Si a quien entró se le avisa cuando la persona escucha o responde."""
    def aplicar(doc):
        doc.setdefault("avisos", {})[s["quien"]] = datos.get("activos") is True
    A.cambiar(s["familia"], aplicar)
    return vista(s["familia"], s)


# ——— Expediente (sólo quien creó la familia) ———

@app.put("/api/expediente")
async def guardar_expediente(pedido: Request, s: dict = Depends(solo("admin"))):
    crudo = await pedido.body()
    if len(crudo) > TOPE_EXPEDIENTE:
        raise HTTPException(413, "El expediente pesa demasiado. Prueba con fotos más chicas.")
    try:
        nuevo = json.loads(crudo)
    except ValueError:
        raise HTTPException(422, "No se pudo guardar. Recarga la página e intenta otra vez.")

    def aplicar(doc):
        limpio = saneo.expediente(nuevo, doc)
        yo = next((f for f in limpio["familia"] if f["id"] == s["quien"]), None)
        if not yo or yo["vetado"]:
            raise HTTPException(422, "Quien lleva el expediente no se puede quitar.")
        antes = agentes.hechos_del_expediente(doc)
        doc.update(limpio)
        marcar_origenes(doc, antes, s["quien"])
        return doc

    asegurar_llaves(s["familia"], A.cambiar(s["familia"], aplicar))
    return vista(s["familia"], s)


@app.post("/api/restaurar")
def restaurar(s: dict = Depends(solo("admin"))):
    if s["familia"] != "demo":
        raise HTTPException(403, "Sólo la familia de ejemplo se puede restaurar.")
    sembrar_demo()
    grabar_preguntas("demo")
    return vista("demo", s)


@app.get("/api/invitacion")
def ver_invitacion(pedido: Request, s: dict = Depends(solo("admin"))):
    return invitacion(pedido, s["familia"])


@app.get("/api/qr/{que}")
def qr(que: str, pedido: Request, s: dict = Depends(solo("admin"))):
    if que not in ("codigo", "pantalla"):
        raise HTTPException(404, "Ese código no existe.")
    inv = invitacion(pedido, s["familia"])
    salida = io.BytesIO()
    segno.make(inv["url" if que == "codigo" else "pantalla"], error="m").save(
        salida, kind="svg", scale=6, border=2, dark="#171c2b", xmldecl=False, svgns=True, nl=False)
    return Response(salida.getvalue(), media_type="image/svg+xml")


# ——— Mensajes ———

def correr_agentes(fid: str, mid: str, de: str, escrito: str, audio: bytes | None):
    def paso(agente, tipo, hecho):
        def anotar(doc):
            mensaje_de(doc, mid)["pasos"].append({"agente": agente, "tipo": tipo, "hecho": hecho})
        A.cambiar(fid, anotar)

    try:
        r = agentes.preparar(lambda: A.leer(fid)[0], paso, de, escrito, audio, decir=lambda f: voz_de(fid, f))
    except HTTPException:
        return  # lo descartaron mientras se preparaba
    except Exception:
        # Si los agentes fallan, el mensaje no sale sin revisar: se detiene.
        r = {"texto": escrito, "contexto": "", "alerta": True, "voz": None, "detenido": True,
             "motivo_alerta": "No pudimos revisar tu mensaje. Intenta otra vez en un momento."}
    if r["voz"]:
        A.guardar_audio(fid, f"c-{mid}", "audio/wav", r["voz"])

    def cerrar(doc):
        mensaje_de(doc, mid).update(
            texto=r["texto"], contexto=r["contexto"], alerta=r["alerta"], motivo_alerta=r["motivo_alerta"],
            voz=bool(r["voz"]), estado="detenido" if r["detenido"] else "borrador",
            recuerdo=r.get("recuerdo", ""), objeto=r.get("objeto", ""), mencion=r.get("mencion", ""))
    try:
        A.cambiar(fid, cerrar)
    except HTTPException:
        pass


@app.post("/api/mensajes")
async def preparar_mensaje(texto: str = Form(""), audio: UploadFile | None = File(None),
                           s: dict = Depends(solo("admin", "familiar"))):
    fid = s["familia"]
    doc, _ = A.leer(fid)
    de = s["quien"]  # el mensaje es de quien entró; nadie manda a nombre de otro
    if not any(f["id"] == de and not f.get("vetado") for f in doc["familia"]):
        raise HTTPException(422, "No encontramos quién manda el mensaje.")
    datos = await audio.read(TOPE_AUDIO + 1) if audio else b""
    if len(datos) > TOPE_AUDIO:
        raise HTTPException(413, "El audio es muy largo. Prueba con uno más corto.")
    texto = saneo.texto(texto, 2000)
    if not datos and not texto:
        raise HTTPException(422, "Graba tu mensaje o escríbelo.")
    mid = nuevo_id("m")
    if datos:
        A.guardar_audio(fid, mid, saneo.tipo_de_audio(audio.content_type), datos)
    nuevo = {"id": mid, "de": de, "tipo": "voz", "seg": 0, "cuando": ahora(), "estado": "preparando", "veces": 0,
             "texto": texto, "contexto": "", "pasos": [], "audio": bool(datos), "voz": False, "alerta": False}
    A.cambiar(fid, lambda d: d["mensajes"].append(nuevo))
    threading.Thread(target=correr_agentes, args=(fid, mid, de, texto, datos or None), daemon=True).start()
    return nuevo


@app.get("/api/mensajes/{mid}")
def ver_mensaje(mid: str, s: dict = Depends(solo("admin", "familiar"))):
    doc, _ = A.leer(s["familia"])
    m = mensaje_de(doc, mid)
    puede_ver(s, m)
    return con_imagen(doc, m)


@app.post("/api/mensajes/{mid}/enviar")
def enviar_mensaje(mid: str, datos: dict = Body(...), s: dict = Depends(solo("admin", "familiar"))):
    fid = s["familia"]
    frase = saneo.texto(datos.get("contexto"), 400)
    texto = saneo.texto(datos.get("texto"), 2000)
    if not frase:
        raise HTTPException(422, "El contexto no puede ir vacío.")

    def aplicar(doc):
        m = mensaje_de(doc, mid)
        puede_ver(s, m)
        if m["estado"] == "detenido":
            raise HTTPException(409, m.get("motivo_alerta") or "Este mensaje no se puede enviar.")
        if m["estado"] != "borrador":
            raise HTTPException(409, "Ese mensaje ya se envió o se sigue preparando.")
        # Lo que la familia corrige a mano también pasa por la regla fija.
        motivo = agentes.revision_fija(doc, f"{frase} {texto or m['texto']}")
        if motivo:
            raise HTTPException(409, motivo)
        cambio = frase != m["contexto"]
        if cambio:
            m["pasos"].append({"agente": "Familia", "tipo": "hecho", "hecho": "Corrigió el contexto a mano antes de enviar."})
            m["voz"] = False
            aprender(doc, frase, s["quien"])
        if texto:
            m["texto"] = texto
        if datos.get("sin_foto") is True:
            m["recuerdo"] = ""
        m.update(contexto=frase, estado="pendiente", cuando=ahora())
        sugerir_foto(doc, m)
        return cambio

    if A.cambiar(fid, aplicar):
        threading.Thread(target=regrabar, args=(fid, mid, frase), daemon=True).start()
    return vista(fid, s)


def sugerir_foto(doc: dict, m: dict):
    """Si el mensaje habla de un recuerdo sin foto, o de algo querido que aún
    no está en el expediente, se le propone a la familia añadir una foto."""
    a = next((x for x in doc.get("anecdotas", []) if x["id"] == m.get("recuerdo")), None)
    if a and a.get("foto"):
        return
    titulo = a["titulo"] if a else m.get("objeto", "")
    lista = doc.setdefault("sugerencias", [])
    if not titulo or any(x["titulo"].lower() == titulo.lower() for x in lista):
        return
    lista.append({"id": nuevo_id("s"), "mensaje": m["id"], "de": m["de"], "recuerdo": a["id"] if a else "", "titulo": titulo})
    del lista[:-20]


def aprender(doc: dict, frase: str, quien: str):
    """Lo que la familia corrige a mano se guarda como memoria, con su origen."""
    lista = doc.setdefault("aprendido", [])
    if all(c["texto"] != frase for c in lista):
        lista.append({"id": nuevo_id("c")[1:], "texto": frase, "quien": nombre_de(doc, quien), "cuando": ahora()})
        del lista[:-40]


def voz_de(fid: str, frase: str) -> tuple[bytes | None, str]:
    """El contexto en voz, reusando las frases que esta familia ya tiene
    grabadas: sólo se genera lo nuevo."""
    return voz.decir_con(frase, lambda k: (A.audio(fid, k) or (None, None))[1],
                         lambda k, audio: A.guardar_audio(fid, k, "audio/wav", audio))


def regrabar(fid: str, mid: str, frase: str):
    grabado = voz_de(fid, frase)[0]
    if not grabado:
        return
    A.guardar_audio(fid, f"c-{mid}", "audio/wav", grabado)

    def marcar(doc):
        m = mensaje_de(doc, mid)
        if m["contexto"] == frase:
            m["voz"] = True
    try:
        A.cambiar(fid, marcar)
    except HTTPException:
        pass


@app.delete("/api/mensajes/{mid}")
def descartar_mensaje(mid: str, s: dict = Depends(solo("admin", "familiar"))):
    def aplicar(doc):
        m = mensaje_de(doc, mid)
        puede_ver(s, m)
        if m["estado"] not in SIN_ENVIAR:
            raise HTTPException(409, "Ese mensaje ya se envió.")
        doc["mensajes"].remove(m)
    A.cambiar(s["familia"], aplicar)
    return {"listo": True}


@app.patch("/api/mensajes/{mid}")
def corregir_contexto(mid: str, datos: dict = Body(...), s: dict = Depends(solo("admin"))):
    fid = s["familia"]
    frase = saneo.texto(datos.get("contexto"), 400)
    if not frase:
        raise HTTPException(422, "El contexto no puede ir vacío.")

    def aplicar(doc):
        motivo = agentes.revision_fija(doc, frase)
        if motivo:
            raise HTTPException(409, motivo)
        m = mensaje_de(doc, mid)
        m["contexto"] = frase
        m["voz"] = False
        m["pasos"].append({"agente": "Familia", "tipo": "hecho", "hecho": "Corrigió el contexto a mano."})
        aprender(doc, frase, s["quien"])
    A.cambiar(fid, aplicar)
    threading.Thread(target=regrabar, args=(fid, mid, frase), daemon=True).start()
    return vista(fid, s)


@app.post("/api/mensajes/{mid}/oido")
def marcar_oido(mid: str, s: dict = Depends(solo("persona"))):
    def aplicar(doc):
        m = mensaje_de(doc, mid)
        puede_ver(s, m)
        m["veces"] = m.get("veces", 0) + 1
        # Cuándo lo oyó por última vez: su pantalla ofrece repetir ése, no el más nuevo por fecha de envío.
        m["oido"] = ahora()
        if m["estado"] == "pendiente":
            m["estado"] = "escuchado"
    A.cambiar(s["familia"], aplicar)
    return vista(s["familia"], s)


@app.post("/api/mensajes/{mid}/respuesta")
async def responder(mid: str, seg: int = Form(1), audio: UploadFile = File(...), s: dict = Depends(solo("persona"))):
    datos = await audio.read(TOPE_AUDIO + 1)
    if not datos or len(datos) > TOPE_AUDIO:
        raise HTTPException(413, "No se pudo guardar la respuesta.")
    fid = s["familia"]
    puede_ver(s, mensaje_de(A.leer(fid)[0], mid))
    A.guardar_audio(fid, f"r-{mid}", saneo.tipo_de_audio(audio.content_type), datos)

    def aplicar(doc):
        m = mensaje_de(doc, mid)
        m["estado"] = "respondio"
        m["respuesta"] = {"seg": max(1, min(int(seg), 3600)), "cuando": ahora(), "texto": ""}
    A.cambiar(fid, aplicar)
    return vista(fid, s)


@app.get("/api/audios/{aid}")
def audio(aid: str, s: dict = Depends(solo(*GENTE))):
    fid = s["familia"]
    mid = aid[2:] if aid[:2] in ("r-", "c-", "p-") else aid
    m = mensaje_de(A.leer(fid)[0], mid)
    puede_ver(s, m)
    fila = A.audio(fid, aid)
    if not fila and aid[:2] == "c-" and voz.URL_REMOTA and m.get("contexto"):
        # Un mensaje sin contexto grabado (los de ejemplo, los de antes) se
        # graba cuando se pide, con la voz elegida, y ya queda guardado.
        grabado = voz_de(fid, m["contexto"])[0]
        if grabado:
            A.guardar_audio(fid, aid, "audio/wav", grabado)
            fila = ("audio/wav", grabado)
    if not fila and aid[:2] == "p-" and voz.URL_REMOTA:
        # La invitación a responder, con la misma voz del contexto. La frase es
        # fija y sólo lleva el nombre de quien mandó el mensaje.
        de = next((f for f in A.leer(fid)[0]["familia"] if f["id"] == m.get("de") and not f.get("vetado")), None)
        grabado = voz_de(fid, f"¿Quieres decirle algo a {de['nombre']}?")[0] if de else None
        if grabado:
            A.guardar_audio(fid, aid, "audio/wav", grabado)
            fila = ("audio/wav", grabado)
    if not fila:
        raise HTTPException(404, "Ese audio no está guardado.")
    # Aunque alguien suba otra cosa disfrazada de audio, el navegador no la ejecuta.
    return Response(fila[1], media_type=fila[0], headers={
        "Cache-Control": "private, max-age=3600", "Content-Security-Policy": "default-src 'none'; sandbox",
        "Content-Disposition": 'inline; filename="audio"'})


# ——— Entrevista: los agentes arman el expediente con lo que la familia contesta ———

def voz_de_pregunta(texto: str) -> str:
    """Id del audio de una pregunta. Sale del texto, así una pregunta que
    cambia (otro nombre) no reusa una grabación vieja."""
    return "q-" + hashlib.sha256(("v4 " + texto).encode()).hexdigest()[:20]  # v3: voz nueva del 11 de diciembre


def hechas_de(doc: dict) -> int:
    e = doc.get("entrevista", {})
    return len(set(e.get("hechas", [])) | {h["pregunta"]["id"] for h in e.get("historial", [])})


GRABANDO: set[str] = set()
COMUN = "_comun"  # audios que sirven a todas las familias; no es una familia


def grabar_preguntas(fid: str):
    """Deja dichas en voz las preguntas que faltan, antes de que toquen, para
    que la conversación no espere a la voz. Una familia a la vez."""
    if not voz.disponible() or fid in GRABANDO:
        return
    GRABANDO.add(fid)

    def tarea():
        try:
            for _ in range(30):
                doc, _v = A.leer(fid)
                # Antes que nada, «Este mensaje te lo manda…» de cada quien:
                # es lo que más se repite y así el contexto sale casi al instante.
                saludo = next((t for t in (f"Este mensaje te lo manda {f['nombre']}, tu {f['lazo']}."
                                           for f in doc["familia"] if not f.get("vetado"))
                               if not A.audio(fid, voz.llave_de(t))), None) if voz.URL_REMOTA else None
                if saludo:
                    grabado = voz.remota(saludo, 60)
                    if not grabado:
                        return
                    A.guardar_audio(fid, voz.llave_de(saludo), "audio/wav", grabado)
                    continue
                # Primero la que toca; luego las demás, en orden.
                cola = [q for q in [entrevista.siguiente(doc)] if q] + entrevista.pendientes(doc)
                falta = next((q for q in cola if not A.audio(fid, voz_de_pregunta(q["texto"]))), None)
                # El cierre es de todas las familias: se guarda aparte, una vez.
                donde = fid
                if not falta and not A.audio(COMUN, voz_de_pregunta(entrevista.CIERRE)):
                    falta, donde = {"texto": entrevista.CIERRE}, COMUN
                if not falta:
                    return
                # Una sola voz en toda la plática: si hay voz elegida, sólo ésa.
                # Si no contesta, la pregunta se queda sin grabar y se reintenta.
                grabado = voz.remota(falta["texto"], 60) if voz.URL_REMOTA else voz.local(falta["texto"])
                if not grabado:
                    return
                A.guardar_audio(donde, voz_de_pregunta(falta["texto"]), "audio/wav", grabado)
        finally:
            GRABANDO.discard(fid)
    threading.Thread(target=tarea, daemon=True).start()


def estado_de_entrevista(fid: str) -> dict:
    doc, _ = A.leer(fid)
    e = doc.get("entrevista", {})
    q = entrevista.siguiente(doc)
    if q and voz.disponible():
        q = {**q, "voz": voz_de_pregunta(q["texto"])}
    grabar_preguntas(fid)
    # De lo anotado sale sólo el texto; lo demás es para poder deshacerlo.
    historial = [{"pregunta": h["pregunta"], "respuesta": h.get("respuesta", ""), "saltada": h.get("saltada", False),
                  "anotado": [x["texto"] for x in h.get("anotado", [])], "pasos": h.get("pasos", [])}
                 for h in e.get("historial", [])]
    cola = entrevista.pendientes(doc)
    fotos = fotos_por_pedir(doc)
    # «faltan» cuenta lo básico; lo de repaso no se acaba, se retoma cuando se quiera.
    cierre = {"texto": entrevista.CIERRE} | ({"voz": voz_de_pregunta(entrevista.CIERRE)} if voz.disponible() else {})
    return {"pregunta": q, "faltan": sum(1 for x in cola if not x.get("extra")), "hechas": hechas_de(doc), "historial": historial,
            "cierre": cierre, "foto": fotos[0] if fotos else None, "fotos_de_la_respuesta": [x["id"] for x in fotos]}


def fotos_por_pedir(doc: dict) -> list[dict]:
    """De lo que anotó la última respuesta, las personas y recuerdos que aún no
    tienen foto: la entrevista la pide ahí mismo, con la cámara del aparato.
    A quien no se menciona no se le pide foto, y lo que la familia dejó para
    después no se vuelve a pedir."""
    e = doc.get("entrevista", {})
    ultima = (e.get("historial") or [{}])[-1]
    despues = set(e.get("sin_foto", []))
    salida = []
    for x in ultima.get("anotado", []):
        if x.get("tipo") == "familiar":
            f = next((y for y in doc["familia"] if y["id"] == x.get("id")), None)
            if f and not f.get("foto") and not f.get("vetado") and f["id"] not in despues:
                salida.append({"tipo": "familiar", "id": f["id"], "titulo": f["nombre"]})
        elif x.get("tipo") == "recuerdo":
            r = next((y for y in doc.get("anecdotas", []) if y["id"] == x.get("id")), None)
            if r and not r.get("foto") and r["id"] not in despues:
                # Un título de plantilla («Su comida favorita») no dice de qué es la foto.
                de_plantilla = r["titulo"] in entrevista.TITULOS.values() or any(r["titulo"] == b[1] for b in entrevista.BANCO)
                salida.append({"tipo": "recuerdo", "id": r["id"], "titulo": "" if de_plantilla else r["titulo"]})
    return salida


@app.get("/api/entrevista")
def ver_entrevista(s: dict = Depends(solo("admin"))):
    return estado_de_entrevista(s["familia"])


@app.get("/api/entrevista/voz/{aid}")
def voz_de_la_pregunta(aid: str, s: dict = Depends(solo("admin"))):
    fila = (A.audio(s["familia"], aid) or A.audio(COMUN, aid)) if re.fullmatch(r"q-[0-9a-f]{20}", aid) else None
    if not fila:
        raise HTTPException(404, "Esa pregunta aún no está grabada.")
    return Response(fila[1], media_type=fila[0], headers={
        "Cache-Control": "private, max-age=3600", "Content-Security-Policy": "default-src 'none'; sandbox"})


@app.post("/api/entrevista/respuesta")
async def responder_entrevista(pregunta: str = Form(...), texto: str = Form(""), audio: UploadFile | None = File(None),
                               s: dict = Depends(solo("admin"))):
    """Contesta una pregunta o corrige una ya contestada. Lo que el Archivista
    separa entra de una vez al expediente y queda en el historial, de donde
    se puede corregir: corregir deshace lo que esa respuesta había puesto."""
    fid = s["familia"]
    doc, _ = A.leer(fid)
    q = entrevista.plantilla_de(doc, pregunta[:40])
    if not q:
        raise HTTPException(409, "Esa pregunta ya quedó atrás.")
    datos = await audio.read(TOPE_AUDIO + 1) if audio else b""
    if len(datos) > TOPE_AUDIO:
        raise HTTPException(413, "El audio es muy largo. Prueba con uno más corto.")
    dicho = saneo.texto(texto, 1200)
    pasos = []
    if datos and not dicho:
        pista = escucha.pista_de(A.leer(fid)[0])
        oido = await run_in_threadpool(lambda: escucha.remota(datos, pista=pista) or escucha.local(datos, pista))
        dicho = saneo.texto((oido or {}).get("texto"), 1200)
        if not dicho:
            raise HTTPException(422, "No alcancé a entenderte. Dilo otra vez o escríbelo.")
        pasos.append("Escucha transcribió tu respuesta.")
    if not dicho:
        raise HTTPException(422, "Di o escribe tu respuesta.")

    def anterior(d):
        return next((h for h in d.get("entrevista", {}).get("historial", []) if h["pregunta"]["id"] == q["id"]), None)

    # El Archivista trabaja sobre el expediente sin lo que la respuesta vieja puso.
    previa = anterior(doc)
    if previa:
        entrevista.deshacer(doc, previa.get("anotado", []))
        doc["entrevista"]["historial"] = [h for h in doc["entrevista"]["historial"] if h is not previa]
    r = await run_in_threadpool(entrevista.archivista, doc, q, dicho)

    def aplicar(d):
        e = d.setdefault("entrevista", {})
        vieja = anterior(d)
        if vieja:
            entrevista.deshacer(d, vieja.get("anotado", []))
        antes = agentes.hechos_del_expediente(d)
        anotado = entrevista.aplicar(d, r["propuestas"], s["quien"])
        marcar_origenes(d, antes, s["quien"])
        nueva = {"pregunta": {"id": q["id"], "texto": q["texto"]}, "respuesta": r["respuesta"], "anotado": anotado,
                 "pasos": pasos + r["pasos"], "cuando": ahora()}
        if vieja:
            e["historial"][e["historial"].index(vieja)] = nueva
        else:
            e.setdefault("historial", []).append(nueva)
            e["siguiente"] = r["siguiente"]
        # La duda que dejó abierta esta respuesta se pregunta enseguida. Si la
        # respuesta se corrigió, la duda vieja que nadie contestó se va.
        contestadas = {h["pregunta"]["id"] for h in e["historial"]}
        e["seguimientos"] = [g for g in e.get("seguimientos", []) if g["de"] != q["id"] or g["id"] in contestadas]
        if r.get("seguimiento"):
            g = {"id": "seg." + secrets.token_hex(3), "texto": r["seguimiento"], "de": q["id"]}
            e["seguimientos"] = (e["seguimientos"] + [g])[-40:]
            e["siguiente"] = g["id"]
        e.pop("pendiente", None)
        return d

    asegurar_llaves(fid, A.cambiar(fid, aplicar))
    return {**estado_de_entrevista(fid), "estado": vista(fid, s)}


@app.post("/api/entrevista/foto")
def foto_en_entrevista(datos: dict = Body(...), s: dict = Depends(solo("admin"))):
    """Guarda la foto que la entrevista acaba de pedir, o anota que se deja
    para después. Sólo vale para lo que anotó la última respuesta."""
    fid = s["familia"]
    imagen = saneo.foto(datos["foto"]) if datos.get("foto") else None
    ids = [str(x)[:40] for x in (datos.get("ids") if isinstance(datos.get("ids"), list) else [datos.get("id")])][:20]

    def aplicar(doc):
        pedidas = {x["id"]: x for x in fotos_por_pedir(doc)}
        e = doc.setdefault("entrevista", {})
        for i in ids:
            if i not in pedidas:
                continue
            if imagen:
                lista = doc["familia"] if pedidas[i]["tipo"] == "familiar" else doc["anecdotas"]
                next(y for y in lista if y["id"] == i)["foto"] = imagen
            else:
                e["sin_foto"] = (e.get("sin_foto", []) + [i])[-200:]

    A.cambiar(fid, aplicar)
    return {**estado_de_entrevista(fid), "estado": vista(fid, s)}


@app.post("/api/entrevista/saltar")
def saltar_pregunta(datos: dict = Body(...), s: dict = Depends(solo("admin"))):
    fid = s["familia"]

    def aplicar(doc):
        e = doc.setdefault("entrevista", {})
        qid = str(datos.get("pregunta") or "")[:40]
        q = next((x for x in entrevista.pendientes(doc) if x["id"] == qid), None)
        if q:
            e.setdefault("historial", []).append({"pregunta": {"id": q["id"], "texto": q["texto"]}, "respuesta": "",
                                                  "saltada": True, "anotado": [], "pasos": [], "cuando": ahora()})
    A.cambiar(fid, aplicar)
    return estado_de_entrevista(fid)


@app.post("/api/entrevista/retomar")
def retomar_entrevista(s: dict = Depends(solo("admin"))):
    """Otra vuelta: los temas que ya descansaban se vuelven a preguntar,
    partiendo de lo que hoy hay en el expediente."""
    fid = s["familia"]
    def otra_vuelta(d):
        e = d.setdefault("entrevista", {})
        e["vuelta"] = int(e.get("vuelta", 0)) + 1
        # Otras cinco del banco, contadas desde las que ya pasaron.
        pasadas = sum(1 for h in e.get("historial", []) if h["pregunta"]["id"].startswith("banco."))
        e["lote"] = pasadas + entrevista.LOTE
    A.cambiar(fid, otra_vuelta)
    return estado_de_entrevista(fid)


# ——— Fotos de recuerdos: se suben desde el teléfono con un QR ———

@app.delete("/api/sugerencias/{sid}")
def descartar_sugerencia(sid: str, s: dict = Depends(solo("admin"))):
    A.cambiar(s["familia"], lambda d: d.update(sugerencias=[x for x in d.get("sugerencias", []) if x["id"] != sid]))
    return vista(s["familia"], s)


@app.post("/api/fotos/ficha")
def ficha_de_foto(pedido: Request, datos: dict = Body(...), s: dict = Depends(solo("admin"))):
    """Da un enlace de un solo uso para subir la foto de un recuerdo, y su QR."""
    doc, _ = A.leer(s["familia"])
    sug = next((x for x in doc.get("sugerencias", []) if x["id"] == datos.get("sugerencia")), None)
    rec = next((a for a in doc.get("anecdotas", []) if a["id"] == datos.get("recuerdo")), None)
    if not sug and not rec:
        raise HTTPException(404, "Ese recuerdo ya no está.")
    para = {"sugerencia": sug["id"]} if sug else {"recuerdo": rec["id"]}
    url = f"{direccion(pedido)}/web/foto.html#f={A.ficha_nueva(s['familia'], json.dumps(para))}"
    salida = io.BytesIO()
    segno.make(url, error="m").save(salida, kind="svg", scale=6, border=2, dark="#171c2b", xmldecl=False, svgns=True, nl=False)
    return {"url": url, "qr": salida.getvalue().decode(), "minutos": MINUTOS_DE_FICHA}


def destino_de_ficha(ficha: str) -> tuple[str, dict, dict, dict | None, dict | None]:
    hallada = A.ficha(ficha[:60])
    if not hallada:
        raise HTTPException(410, "Este enlace ya no sirve. Pide otro código desde el portal.")
    fid, para = hallada[0], json.loads(hallada[1])
    doc, _ = A.leer(fid)
    sug = next((x for x in doc.get("sugerencias", []) if x["id"] == para.get("sugerencia")), None)
    rec = next((a for a in doc.get("anecdotas", []) if a["id"] in (para.get("recuerdo"), (sug or {}).get("recuerdo") or None)), None)
    if not sug and not rec:
        raise HTTPException(410, "Este enlace ya no sirve. Pide otro código desde el portal.")
    return fid, doc, para, sug, rec


@app.get("/api/fotos/{ficha}")
def ver_ficha(ficha: str, pedido: Request):
    """Lo mínimo para que el teléfono sepa de qué es la foto."""
    frenar(pedido)
    _, doc, _, sug, rec = destino_de_ficha(ficha)
    return {"titulo": rec["titulo"] if rec else sug["titulo"], "persona": doc["persona"]["nombre"]}


@app.post("/api/fotos/{ficha}")
def subir_foto(ficha: str, pedido: Request, datos: dict = Body(...)):
    frenar(pedido)
    fid, _, para, _, _ = destino_de_ficha(ficha)
    imagen = saneo.foto(datos.get("foto"))

    def aplicar(doc):
        sug = next((x for x in doc.get("sugerencias", []) if x["id"] == para.get("sugerencia")), None)
        rid = para.get("recuerdo") or (sug or {}).get("recuerdo")
        rec = next((a for a in doc.get("anecdotas", []) if a["id"] == rid), None)
        if not rec:
            if not sug:
                raise HTTPException(410, "Ese recuerdo ya no está.")
            # Algo que se mencionó y no estaba en el expediente: nace como recuerdo.
            titulo = sug["titulo"][:1].upper() + sug["titulo"][1:]
            rec = {"id": nuevo_id("a"), "titulo": titulo, "epoca": "",
                   "texto": f"{nombre_de(doc, sug['de'])} lo mencionó en un mensaje."}
            doc.setdefault("anecdotas", []).append(rec)
            doc.setdefault("origenes", {})[f"a.{rec['id']}"] = {"quien": nombre_de(doc, sug["de"]), "cuando": ahora()}
        rec["foto"] = imagen
        if sug:
            # El mensaje que lo mencionó se queda con la foto.
            m = next((x for x in doc["mensajes"] if x["id"] == sug["mensaje"]), None)
            if m and not m.get("recuerdo"):
                m["recuerdo"] = rec["id"]
            doc["sugerencias"].remove(sug)
        return rec["titulo"]

    titulo = A.cambiar(fid, aplicar)
    A.ficha_gastar(ficha[:60])
    return {"listo": True, "titulo": titulo}


# ——— Cuidado: medicamentos y preguntas de quien cuida ———

@app.put("/api/cuidado/medicamentos")
def guardar_medicamentos(datos: dict = Body(...), s: dict = Depends(quien_cuida)):
    limpio = saneo.medicamentos(datos.get("medicamentos"))
    A.cambiar(s["familia"], lambda d: d.update(medicamentos=limpio))
    return vista(s["familia"], s)


@app.post("/api/cuidado/pregunta")
async def preguntar(texto: str = Form(""), audio: UploadFile | None = File(None), s: dict = Depends(quien_cuida)):
    """«Carmen me está preguntando por su gato»: Memoria contesta sólo con lo
    que hay en el expediente, o dice que no está."""
    fid = s["familia"]
    datos = await audio.read(TOPE_AUDIO + 1) if audio else b""
    if len(datos) > TOPE_AUDIO:
        raise HTTPException(413, "El audio es muy largo. Prueba con uno más corto.")
    pregunta = saneo.texto(texto, 400)
    if datos and not pregunta:
        pista = escucha.pista_de(A.leer(fid)[0])
        oido = await run_in_threadpool(lambda: escucha.remota(datos, pista=pista) or escucha.local(datos, pista))
        pregunta = saneo.texto((oido or {}).get("texto"), 400)
        if not pregunta:
            raise HTTPException(422, "No alcancé a entenderla. Dila otra vez o escríbela.")
    if not pregunta:
        raise HTTPException(422, "Di o escribe la pregunta.")
    doc, _ = A.leer(fid)
    r = await run_in_threadpool(agentes.agente_memoria, doc, pregunta)
    consulta = {"id": nuevo_id("q"), "de": s["quien"], "cuando": ahora(), "pregunta": pregunta, **r}

    def anotar(d):
        d.setdefault("consultas", []).append(consulta)
        del d["consultas"][:-60]
    A.cambiar(fid, anotar)
    return {"consulta": consulta, "estado": vista(fid, s)}


# ——— Memoria abierta: el expediente para otras IA ———

def conexion(pedido: Request, fid: str) -> dict:
    base = f"{direccion(pedido)}/api"
    return {"llave": A.llave_de(fid, "lector"), "json": f"{base}/memoria", "markdown": f"{base}/memoria.md",
            "paquete": f"{base}/memoria.zip", "mcp": f"{base}/mcp"}


@app.get("/api/memoria/llave")
def ver_llave_de_lectura(pedido: Request, s: dict = Depends(solo("admin"))):
    return conexion(pedido, s["familia"])


@app.post("/api/memoria/llave")
def crear_llave_de_lectura(pedido: Request, s: dict = Depends(solo("admin"))):
    """Crea la llave de sólo lectura; si ya había una, deja de servir."""
    A.quitar_rol(s["familia"], "lector")
    A.dar_llave(s["familia"], "lector", "", fija=True)
    return conexion(pedido, s["familia"])


@app.delete("/api/memoria/llave")
def quitar_llave_de_lectura(pedido: Request, s: dict = Depends(solo("admin"))):
    A.quitar_rol(s["familia"], "lector")
    return conexion(pedido, s["familia"])


@app.get("/api/bitacora")
def bitacora_de_la_semana(s: dict = Depends(solo("admin"))):
    """La semana en hechos contados, para el tablero del panel."""
    return memoria.bitacora(A.leer(s["familia"])[0])


@app.get("/api/memoria")
def memoria_json(s: dict = Depends(lector)):
    return memoria.todo(A.leer(s["familia"])[0])


@app.get("/api/memoria.md")
def memoria_md(s: dict = Depends(lector)):
    return Response(memoria.markdown(A.leer(s["familia"])[0]), media_type="text/markdown; charset=utf-8")


@app.get("/api/memoria.zip")
def memoria_zip(s: dict = Depends(lector)):
    return Response(memoria.paquete(A.leer(s["familia"])[0]), media_type="application/zip",
                    headers={"Content-Disposition": 'attachment; filename="memoria.zip"'})


@app.post("/api/mcp")
async def mcp(pedido: Request, s: dict = Depends(lector)):
    """Servidor MCP por HTTP, sólo de lectura: buscar_hecho, que_no_se_menciona, resumen_de_la_semana, contexto_para."""
    try:
        cuerpo = json.loads((await pedido.body())[:20000])
    except ValueError:
        raise HTTPException(400, "Se esperaba JSON-RPC.")
    doc, _ = A.leer(s["familia"])
    if isinstance(cuerpo, list):
        respuestas = [r for r in (memoria.mcp(doc, x) for x in cuerpo[:20] if isinstance(x, dict)) if r]
        return respuestas or Response(status_code=202)
    r = memoria.mcp(doc, cuerpo) if isinstance(cuerpo, dict) else None
    return r or Response(status_code=202)


# ——— Archivos del sitio (en producción los sirve Caddy) ———

@app.get("/")
def raiz():
    return RedirectResponse("/web/")


for carpeta in ("web", "app", "kit", "comun"):
    app.mount(f"/{carpeta}", StaticFiles(directory=RAIZ / carpeta, html=True), name=carpeta)
