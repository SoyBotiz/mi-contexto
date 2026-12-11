"""Servidor de Mi Contexto.

Guarda una familia por documento y corre a los agentes cuando alguien manda
un mensaje. La familia entra con correo y contraseña; se une con el código
que comparte quien creó la familia, que es quien ve todo. La persona no tiene
cuenta: su pantalla se abre con un enlace o QR, para no pedirle nunca una
contraseña.

    uvicorn servidor.app:app --port 8377

Variables: MC_DATOS (carpeta de la base), MC_BASE (dirección pública, para
enlaces y QR), y las de modelo.py, escucha.py y voz.py.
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

from . import agentes, escucha, modelo, semilla, voz

RAIZ = Path(__file__).resolve().parent.parent
DATOS = Path(os.environ.get("MC_DATOS", RAIZ / "datos"))
DATOS.mkdir(parents=True, exist_ok=True)
BASE = os.environ.get("MC_BASE", "").rstrip("/")
TOPE_AUDIO = 12 * 1024 * 1024
TOPE_EXPEDIENTE = 3 * 1024 * 1024
TOPE_FAMILIAS = 300
PARTES_EXPEDIENTE = ("persona", "familia", "anecdotas", "vetos", "notas", "ajustes", "dudas")


# Sin letras ni números que se confundan al dictarlos (O y 0, I y 1, L).
LETRAS_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def cifrar(clave: str, sal: bytes) -> bytes:
    return hashlib.scrypt(clave.encode(), salt=sal, n=2 ** 14, r=8, p=1, dklen=32)


# Freno a quien prueba contraseñas o códigos: pocos intentos por dirección.
_intentos: dict[str, list[float]] = {}


def frenar(pedido: Request, tope: int = 12, ventana: int = 300):
    quien = pedido.client.host if pedido.client else "?"
    hoy = time.time()
    recientes = [t for t in _intentos.get(quien, []) if hoy - t < ventana]
    if len(recientes) >= tope:
        raise HTTPException(429, "Demasiados intentos. Espera unos minutos y prueba otra vez.")
    _intentos[quien] = recientes + [hoy]


def ahora() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def nuevo_id(prefijo: str) -> str:
    return prefijo + secrets.token_hex(4)


class Almacen:
    """SQLite con un candado: un solo proceso, cambios de uno en uno."""

    def __init__(self, ruta: Path):
        self.c = sqlite3.connect(ruta, check_same_thread=False)
        self.candado = threading.RLock()
        with self.candado:
            self.c.executescript("""
                CREATE TABLE IF NOT EXISTS familias (id TEXT PRIMARY KEY, doc TEXT NOT NULL, version INTEGER NOT NULL);
                CREATE TABLE IF NOT EXISTS llaves (llave TEXT PRIMARY KEY, familia TEXT NOT NULL, rol TEXT NOT NULL, quien TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS audios (familia TEXT NOT NULL, id TEXT NOT NULL, mime TEXT NOT NULL, datos BLOB NOT NULL, PRIMARY KEY (familia, id));
                CREATE TABLE IF NOT EXISTS cuentas (correo TEXT PRIMARY KEY, sal BLOB NOT NULL, clave BLOB NOT NULL, familia TEXT NOT NULL, quien TEXT NOT NULL, rol TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS codigos (codigo TEXT PRIMARY KEY, familia TEXT NOT NULL);
            """)
            self.c.commit()

    def leer(self, fid: str) -> tuple[dict, int]:
        with self.candado:
            fila = self.c.execute("SELECT doc, version FROM familias WHERE id = ?", (fid,)).fetchone()
        if not fila:
            raise HTTPException(404, "Esa familia ya no existe.")
        return json.loads(fila[0]), fila[1]

    def crear(self, fid: str, doc: dict):
        with self.candado:
            self.c.execute("INSERT OR REPLACE INTO familias VALUES (?, ?, COALESCE((SELECT version FROM familias WHERE id = ?), 0) + 1)",
                           (fid, json.dumps(doc, ensure_ascii=False), fid))
            self.c.commit()

    def cambiar(self, fid: str, hacer):
        """Lee, aplica `hacer(doc)` y guarda, todo bajo el candado."""
        with self.candado:
            doc, version = self.leer(fid)
            resultado = hacer(doc)
            self.c.execute("UPDATE familias SET doc = ?, version = ? WHERE id = ?",
                           (json.dumps(doc, ensure_ascii=False), version + 1, fid))
            self.c.commit()
            return resultado

    def cuantas(self) -> int:
        with self.candado:
            return self.c.execute("SELECT COUNT(*) FROM familias").fetchone()[0]

    def sesion(self, llave: str) -> dict | None:
        with self.candado:
            fila = self.c.execute("SELECT familia, rol, quien FROM llaves WHERE llave = ?", (llave,)).fetchone()
        return {"familia": fila[0], "rol": fila[1], "quien": fila[2], "llave": llave} if fila else None

    def llaves(self, fid: str) -> list[dict]:
        with self.candado:
            filas = self.c.execute("SELECT llave, rol, quien FROM llaves WHERE familia = ?", (fid,)).fetchall()
        return [{"llave": f[0], "rol": f[1], "quien": f[2]} for f in filas]

    def dar_llave(self, fid: str, rol: str, quien: str) -> str:
        llave = secrets.token_urlsafe(18)
        with self.candado:
            self.c.execute("INSERT INTO llaves VALUES (?, ?, ?, ?)", (llave, fid, rol, quien))
            self.c.commit()
        return llave

    def quitar_llave(self, llave: str):
        with self.candado:
            self.c.execute("DELETE FROM llaves WHERE llave = ?", (llave,))
            self.c.commit()

    # ——— Cuentas y código de familia ———

    def cuenta(self, correo: str) -> dict | None:
        with self.candado:
            f = self.c.execute("SELECT sal, clave, familia, quien, rol FROM cuentas WHERE correo = ?", (correo,)).fetchone()
        return {"sal": f[0], "clave": f[1], "familia": f[2], "quien": f[3], "rol": f[4]} if f else None

    def crear_cuenta(self, correo: str, clave: str, fid: str, quien: str, rol: str):
        sal = secrets.token_bytes(16)
        with self.candado:
            self.c.execute("INSERT INTO cuentas VALUES (?, ?, ?, ?, ?, ?)", (correo, sal, cifrar(clave, sal), fid, quien, rol))
            self.c.commit()

    def con_cuenta(self, fid: str) -> list[str]:
        with self.candado:
            return [f[0] for f in self.c.execute("SELECT quien FROM cuentas WHERE familia = ?", (fid,)).fetchall()]

    def sacar(self, fid: str, quien: str | None = None):
        """Borra la cuenta y cierra las sesiones de alguien (o de toda la
        familia, menos la pantalla de la persona y quien la administra)."""
        with self.candado:
            if quien is None:
                self.c.execute("DELETE FROM cuentas WHERE familia = ?", (fid,))
                self.c.execute("DELETE FROM llaves WHERE familia = ? AND rol = 'familiar'", (fid,))
            else:
                self.c.execute("DELETE FROM cuentas WHERE familia = ? AND quien = ? AND rol = 'familiar'", (fid, quien))
                self.c.execute("DELETE FROM llaves WHERE familia = ? AND quien = ? AND rol = 'familiar'", (fid, quien))
            self.c.commit()

    def codigo_de(self, fid: str) -> str:
        with self.candado:
            f = self.c.execute("SELECT codigo FROM codigos WHERE familia = ?", (fid,)).fetchone()
            if f:
                return f[0]
            codigo = "".join(secrets.choice(LETRAS_CODIGO) for _ in range(6))
            self.c.execute("INSERT INTO codigos VALUES (?, ?)", (codigo, fid))
            self.c.commit()
            return codigo

    def familia_de_codigo(self, codigo: str) -> str | None:
        with self.candado:
            f = self.c.execute("SELECT familia FROM codigos WHERE codigo = ?", (codigo,)).fetchone()
        return f[0] if f else None

    def guardar_audio(self, fid: str, aid: str, mime: str, datos: bytes):
        with self.candado:
            self.c.execute("INSERT OR REPLACE INTO audios VALUES (?, ?, ?, ?)", (fid, aid, mime, datos))
            self.c.commit()

    def audio(self, fid: str, aid: str) -> tuple[str, bytes] | None:
        with self.candado:
            return self.c.execute("SELECT mime, datos FROM audios WHERE familia = ? AND id = ?", (fid, aid)).fetchone()

    def borrar_audios(self, fid: str):
        with self.candado:
            self.c.execute("DELETE FROM audios WHERE familia = ?", (fid,))
            self.c.commit()


A = Almacen(DATOS / "micontexto.db")


def asegurar_llaves(fid: str, doc: dict):
    """La pantalla de la persona siempre tiene su enlace. A quien se borra del
    expediente o se marca «no se menciona» se le cierra la cuenta."""
    siguen = {f["id"] for f in doc["familia"] if not f.get("vetado")}
    for quien in set(A.con_cuenta(fid)) - siguen:
        A.sacar(fid, quien)
    if not any(ll["rol"] == "persona" for ll in A.llaves(fid)):
        A.dar_llave(fid, "persona", "")


def sembrar_demo():
    A.crear("demo", semilla.familia_ejemplo())
    A.borrar_audios("demo")
    A.sacar("demo")
    if not any(ll["rol"] == "admin" for ll in A.llaves("demo")):
        A.dar_llave("demo", "admin", "rosa")
    asegurar_llaves("demo", A.leer("demo")[0])


try:
    A.leer("demo")
except HTTPException:
    sembrar_demo()


# ——— Sesión y vistas ———

def sesion(x_llave: str = Header(default="")) -> dict:
    s = A.sesion(x_llave) if x_llave else None
    if not s:
        raise HTTPException(401, "Este enlace ya no es válido. Pide uno nuevo a tu familia.")
    return s


def solo(*roles):
    def revisar(s: dict = Depends(sesion)) -> dict:
        if s["rol"] not in roles:
            raise HTTPException(403, "Este enlace no puede hacer eso.")
        return s
    return revisar


def visibles(doc: dict) -> list:
    return [m for m in doc["mensajes"] if m["estado"] not in ("preparando", "borrador")]


def vista(fid: str, s: dict) -> dict:
    """Cada rol recibe sólo lo que necesita."""
    doc, version = A.leer(fid)
    comun = {"version": version, "rol": s["rol"], "yo": s["quien"], "demo": doc.get("demo", False),
             "ajustes": doc.get("ajustes", {"autoOir": False})}
    if s["rol"] == "admin":
        return {**doc, **comun, "mensajes": visibles(doc), "conCuenta": A.con_cuenta(fid)}
    gente = [{k: f.get(k) for k in ("id", "nombre", "lazo", "tono", "foto")} | {"datos": [], "vetado": False}
             for f in doc["familia"] if not f.get("vetado")]
    persona = {k: doc["persona"].get(k, "") for k in ("nombre", "apodo")}
    if s["rol"] == "familiar":
        mios = [m for m in visibles(doc) if m["de"] == s["quien"]]
        return {**comun, "persona": persona, "familia": gente, "mensajes": mios,
                "dudas": [], "anecdotas": [], "vetos": [], "notas": []}
    return {**comun, "persona": persona, "familia": gente,
            "mensajes": [{k: m.get(k) for k in ("id", "de", "cuando", "estado", "veces", "texto", "contexto", "audio", "voz")}
                         for m in visibles(doc)]}


def mensaje_de(doc: dict, mid: str) -> dict:
    m = next((x for x in doc["mensajes"] if x["id"] == mid), None)
    if not m:
        raise HTTPException(404, "Ese mensaje ya no existe.")
    return m


def puede_ver(s: dict, m: dict):
    if s["rol"] == "familiar" and m["de"] != s["quien"]:
        raise HTTPException(403, "Ese mensaje no es tuyo.")


def direccion(pedido: Request) -> str:
    if BASE:
        return BASE
    esquema = pedido.headers.get("x-forwarded-proto", pedido.url.scheme)
    return f"{esquema}://{pedido.headers.get('host', 'localhost')}"


def invitacion(pedido: Request, fid: str) -> dict:
    codigo = A.codigo_de(fid)
    llave = next(ll["llave"] for ll in A.llaves(fid) if ll["rol"] == "persona")
    return {"codigo": f"{codigo[:3]}-{codigo[3:]}", "url": f"{direccion(pedido)}/web/entrar.html#c={codigo}",
            "pantalla": f"{direccion(pedido)}/app/#k={llave}"}


def limpio(valor, largo: int) -> str:
    return re.sub(r"\s+", " ", str(valor or "")).strip()[:largo]


def datos_de_cuenta(datos: dict) -> tuple[str, str]:
    correo = limpio(datos.get("correo"), 120).lower()
    clave = str(datos.get("clave") or "")
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", correo):
        raise HTTPException(422, "Revisa tu correo.")
    if not 8 <= len(clave) <= 200:
        raise HTTPException(422, "La contraseña lleva al menos 8 letras o números.")
    if A.cuenta(correo):
        raise HTTPException(409, "Ese correo ya tiene cuenta. Entra con tu contraseña.")
    return correo, clave


app = FastAPI(title="Mi Contexto", docs_url=None, redoc_url=None, openapi_url=None)
threading.Thread(target=voz.calentar, daemon=True).start()


# ——— Entrada ———

@app.get("/api/salud")
def salud():
    return {"modelo": modelo.disponible(), "escucha": escucha.disponible(), "voz": voz.disponible()}


@app.get("/api/demo")
def demo():
    """La llave de la familia de ejemplo es pública a propósito: es la demostración."""
    return {"llave": next(ll["llave"] for ll in A.llaves("demo") if ll["rol"] == "admin")}


@app.post("/api/entrar")
def entrar(pedido: Request, datos: dict = Body(...)):
    frenar(pedido)
    cuenta = A.cuenta(limpio(datos.get("correo"), 120).lower())
    clave = str(datos.get("clave") or "")[:200]
    # Se calcula siempre, exista o no la cuenta, para tardar lo mismo.
    probada = cifrar(clave, cuenta["sal"] if cuenta else b"0" * 16)
    if not cuenta or not hmac.compare_digest(probada, cuenta["clave"]):
        raise HTTPException(401, "El correo o la contraseña no coinciden.")
    return {"llave": A.dar_llave(cuenta["familia"], cuenta["rol"], cuenta["quien"])}


@app.post("/api/salir")
def salir(s: dict = Depends(sesion)):
    # La familia de ejemplo comparte una sola llave: no se le quita a los demás.
    if s["familia"] != "demo" and s["rol"] != "persona":
        A.quitar_llave(s["llave"])
    return {"listo": True}


@app.post("/api/registro/familia")
def crear_familia(pedido: Request, datos: dict = Body(...)):
    frenar(pedido)
    persona, nombre, lazo = limpio(datos.get("persona"), 60), limpio(datos.get("nombre"), 60), limpio(datos.get("lazo"), 40).lower()
    if not (persona and nombre and lazo):
        raise HTTPException(422, "Faltan datos: su nombre, tu nombre y qué eres de ella o de él.")
    correo, clave = datos_de_cuenta(datos)
    if A.cuantas() >= TOPE_FAMILIAS:
        raise HTTPException(429, "Por ahora no se pueden crear más familias.")
    fid = nuevo_id("f")
    A.crear(fid, semilla.familia_nueva(persona, nombre, lazo))
    A.crear_cuenta(correo, clave, fid, "yo", "admin")
    asegurar_llaves(fid, A.leer(fid)[0])
    return {"llave": A.dar_llave(fid, "admin", "yo")}


def familia_del_codigo(codigo: str) -> str:
    fid = A.familia_de_codigo(re.sub(r"[^A-Z0-9]", "", str(codigo).upper()))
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
    correo, clave = datos_de_cuenta(datos)
    quien = str(datos.get("quien") or "")
    nombre, lazo = limpio(datos.get("nombre"), 60), limpio(datos.get("lazo"), 40).lower()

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
        doc["familia"].append({"id": nuevo, "nombre": nombre, "lazo": lazo, "tono": "", "datos": [], "vetado": False})
        return nuevo

    yo = A.cambiar(fid, aplicar)
    A.crear_cuenta(correo, clave, fid, yo, "familiar")
    return {"llave": A.dar_llave(fid, "familiar", yo)}


@app.get("/api/estado")
def estado(v: int = 0, s: dict = Depends(sesion)):
    if v and v == A.leer(s["familia"])[1]:
        return Response(status_code=204)
    return vista(s["familia"], s)


# ——— Expediente ———

@app.put("/api/expediente")
async def guardar_expediente(pedido: Request, s: dict = Depends(solo("admin"))):
    crudo = await pedido.body()
    if len(crudo) > TOPE_EXPEDIENTE:
        raise HTTPException(413, "El expediente pesa demasiado. Prueba con fotos más chicas.")
    nuevo = json.loads(crudo)
    if not isinstance(nuevo.get("familia"), list) or not isinstance(nuevo.get("persona"), dict):
        raise HTTPException(422, "El expediente llegó incompleto.")

    def aplicar(doc):
        for parte in PARTES_EXPEDIENTE:
            if parte in nuevo:
                doc[parte] = nuevo[parte]
        return doc

    doc = A.cambiar(s["familia"], aplicar)
    asegurar_llaves(s["familia"], doc)
    return vista(s["familia"], s)


@app.post("/api/restaurar")
def restaurar(s: dict = Depends(solo("admin"))):
    if s["familia"] != "demo":
        raise HTTPException(403, "Sólo la familia de ejemplo se puede restaurar.")
    sembrar_demo()
    return vista("demo", s)


@app.get("/api/invitacion")
def ver_invitacion(pedido: Request, s: dict = Depends(solo("admin"))):
    return invitacion(pedido, s["familia"])


@app.get("/api/qr/{que}")
def qr(que: str, pedido: Request, s: dict = Depends(solo("admin"))):
    inv = invitacion(pedido, s["familia"])
    if que not in ("codigo", "pantalla"):
        raise HTTPException(404, "Ese código no existe.")
    salida = io.BytesIO()
    segno.make(inv["url" if que == "codigo" else "pantalla"], error="m").save(
        salida, kind="svg", scale=6, border=2, dark="#171c2b", xmldecl=False, svgns=True, nl=False)
    return Response(salida.getvalue(), media_type="image/svg+xml")


# ——— Mensajes ———

def correr_agentes(fid: str, mid: str, de: str, escrito: str, audio: bytes | None):
    def paso(agente, tipo, hecho):
        def anotar(doc):
            m = mensaje_de(doc, mid)
            m["pasos"].append({"agente": agente, "tipo": tipo, "hecho": hecho})
        A.cambiar(fid, anotar)

    try:
        r = agentes.preparar(lambda: A.leer(fid)[0], paso, de, escrito, audio)
    except Exception:
        from . import contexto as regla
        doc = A.leer(fid)[0]
        r = {"texto": escrito, "contexto": regla.armar(doc, de, escrito, bool(audio))["contexto"],
             "alerta": False, "motivo_alerta": "", "voz": None}
        paso("Contexto", "aviso", "Algo falló al preparar el mensaje. Se usó la regla fija del expediente.")
    if r["voz"]:
        A.guardar_audio(fid, f"c-{mid}", "audio/wav", r["voz"])

    def cerrar(doc):
        m = mensaje_de(doc, mid)
        m.update(texto=r["texto"], contexto=r["contexto"], alerta=r["alerta"],
                 motivo_alerta=r["motivo_alerta"], voz=bool(r["voz"]), estado="borrador")
    A.cambiar(fid, cerrar)


@app.post("/api/mensajes")
async def preparar_mensaje(texto: str = Form(""), audio: UploadFile | None = File(None),
                           s: dict = Depends(solo("admin", "familiar"))):
    fid = s["familia"]
    doc, _ = A.leer(fid)
    de = s["quien"]  # el mensaje es de quien entró; nadie manda a nombre de otro
    if not any(f["id"] == de and not f.get("vetado") for f in doc["familia"]):
        raise HTTPException(422, "No encontramos quién manda el mensaje.")
    datos = await audio.read() if audio else b""
    if len(datos) > TOPE_AUDIO:
        raise HTTPException(413, "El audio pesa demasiado. Manda uno más corto.")
    texto = texto.strip()[:2000]
    if not datos and not texto:
        raise HTTPException(422, "Sube una nota de voz o escribe el mensaje.")
    mid = nuevo_id("m")
    if datos:
        A.guardar_audio(fid, mid, audio.content_type or "audio/webm", datos)
    nuevo = {"id": mid, "de": de, "tipo": "voz", "seg": 0, "cuando": ahora(), "estado": "preparando", "veces": 0,
             "texto": texto, "contexto": "", "pasos": [], "audio": bool(datos), "voz": False, "alerta": False}
    A.cambiar(fid, lambda d: d["mensajes"].append(nuevo))
    threading.Thread(target=correr_agentes, args=(fid, mid, de, texto, datos or None), daemon=True).start()
    return nuevo


@app.get("/api/mensajes/{mid}")
def ver_mensaje(mid: str, s: dict = Depends(solo("admin", "familiar"))):
    m = mensaje_de(A.leer(s["familia"])[0], mid)
    puede_ver(s, m)
    return m


@app.post("/api/mensajes/{mid}/enviar")
def enviar_mensaje(mid: str, datos: dict = Body(...), s: dict = Depends(solo("admin", "familiar"))):
    fid = s["familia"]
    frase = str(datos.get("contexto", "")).strip()[:400]
    texto = str(datos.get("texto", "")).strip()[:2000]
    if not frase:
        raise HTTPException(422, "El contexto no puede ir vacío.")

    def aplicar(doc):
        m = mensaje_de(doc, mid)
        puede_ver(s, m)
        if m["estado"] != "borrador":
            raise HTTPException(409, "Ese mensaje ya se envió o se sigue preparando.")
        cambio = frase != m["contexto"]
        if cambio:
            m["pasos"].append({"agente": "Familia", "tipo": "hecho", "hecho": "Corrigió el contexto a mano antes de enviar."})
            m["voz"] = False
        if texto:
            m["texto"] = texto
        m.update(contexto=frase, estado="pendiente", cuando=ahora())
        return cambio

    if A.cambiar(fid, aplicar):
        threading.Thread(target=regrabar, args=(fid, mid, frase), daemon=True).start()
    return vista(fid, s)


def regrabar(fid: str, mid: str, frase: str):
    grabado = voz.decir(frase)
    if not grabado:
        return
    A.guardar_audio(fid, f"c-{mid}", "audio/wav", grabado)

    def marcar(doc):
        m = mensaje_de(doc, mid)
        if m["contexto"] == frase:
            m["voz"] = True
    A.cambiar(fid, marcar)


@app.delete("/api/mensajes/{mid}")
def descartar_mensaje(mid: str, s: dict = Depends(solo("admin", "familiar"))):
    def aplicar(doc):
        m = mensaje_de(doc, mid)
        puede_ver(s, m)
        if m["estado"] not in ("borrador", "preparando"):
            raise HTTPException(409, "Un mensaje enviado no se descarta desde aquí.")
        doc["mensajes"].remove(m)
    A.cambiar(s["familia"], aplicar)
    return {"listo": True}


@app.patch("/api/mensajes/{mid}")
def corregir_contexto(mid: str, datos: dict = Body(...), s: dict = Depends(solo("admin"))):
    fid = s["familia"]
    frase = str(datos.get("contexto", "")).strip()[:400]
    if not frase:
        raise HTTPException(422, "El contexto no puede ir vacío.")

    def aplicar(doc):
        m = mensaje_de(doc, mid)
        m["contexto"] = frase
        m["voz"] = False
        m["pasos"].append({"agente": "Familia", "tipo": "hecho", "hecho": "Corrigió el contexto a mano."})
    A.cambiar(fid, aplicar)
    threading.Thread(target=regrabar, args=(fid, mid, frase), daemon=True).start()
    return vista(fid, s)


@app.post("/api/mensajes/{mid}/oido")
def marcar_oido(mid: str, s: dict = Depends(solo("persona"))):
    def aplicar(doc):
        m = mensaje_de(doc, mid)
        m["veces"] = m.get("veces", 0) + 1
        if m["estado"] == "pendiente":
            m["estado"] = "escuchado"
    A.cambiar(s["familia"], aplicar)
    return vista(s["familia"], s)


@app.post("/api/mensajes/{mid}/respuesta")
async def responder(mid: str, seg: int = Form(1), audio: UploadFile = File(...), s: dict = Depends(solo("persona"))):
    datos = await audio.read()
    if not datos or len(datos) > TOPE_AUDIO:
        raise HTTPException(413, "No se pudo guardar la respuesta.")
    fid = s["familia"]
    mensaje_de(A.leer(fid)[0], mid)
    A.guardar_audio(fid, f"r-{mid}", audio.content_type or "audio/webm", datos)

    def aplicar(doc):
        m = mensaje_de(doc, mid)
        m["estado"] = "respondio"
        m["respuesta"] = {"seg": max(1, min(int(seg), 3600)), "cuando": ahora(), "texto": ""}
    A.cambiar(fid, aplicar)
    return vista(fid, s)


@app.get("/api/audios/{aid}")
def audio(aid: str, s: dict = Depends(sesion)):
    fid = s["familia"]
    if s["rol"] == "familiar":
        mid = aid[2:] if aid[:2] in ("r-", "c-") else aid
        puede_ver(s, mensaje_de(A.leer(fid)[0], mid))
    fila = A.audio(fid, aid)
    if not fila:
        raise HTTPException(404, "Ese audio no está guardado.")
    return Response(fila[1], media_type=fila[0], headers={"Cache-Control": "private, max-age=3600"})


# ——— Archivos del sitio (en producción los sirve Caddy) ———

@app.get("/")
def raiz():
    return RedirectResponse("/web/")


for carpeta in ("web", "app", "kit", "comun"):
    app.mount(f"/{carpeta}", StaticFiles(directory=RAIZ / carpeta, html=True), name=carpeta)
