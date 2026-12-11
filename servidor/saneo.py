"""Todo lo que llega de afuera se revisa aquí antes de guardarse.

El servidor no confía en el navegador: recorta largos, exige tipos, deja
pasar sólo las claves conocidas y descarta lo demás. Así nada que alguien
mande a mano puede meter campos raros al expediente ni una «foto» que en
realidad sea otra cosa.
"""
import re

from fastapi import HTTPException

TONOS = {"", "mar", "hoja", "sol", "lila"}
ID = re.compile(r"[a-z0-9]{1,24}")
FOTO = re.compile(r"data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+")
AUDIO = re.compile(r"(audio|video)/[\w.+-]{1,40}(;\s?codecs=[\w.,\- ]{1,40})?")


def texto(valor, largo: int) -> str:
    """Una línea, sin espacios dobles ni caracteres de control."""
    limpio = "".join(c for c in str(valor if valor is not None else "") if c.isprintable() or c == " ")
    return re.sub(r"\s+", " ", limpio).strip()[:largo]


def identificador(valor) -> str:
    v = str(valor or "")
    if not ID.fullmatch(v):
        raise HTTPException(422, "No se pudo guardar. Recarga la página e intenta otra vez.")
    return v


def lista(valor, tope: int) -> list:
    if not isinstance(valor, list) or len(valor) > tope:
        raise HTTPException(422, "No se pudo guardar. Recarga la página e intenta otra vez.")
    return valor


def tipo_de_audio(declarado: str | None) -> str:
    """El tipo lo declara quien sube el archivo. Sólo se acepta audio o video;
    cualquier otra cosa se sirve como bytes sin significado."""
    d = (declarado or "").strip().lower()
    return d if AUDIO.fullmatch(d) else "application/octet-stream"


def persona(p) -> dict:
    if not isinstance(p, dict) or not texto(p.get("nombre"), 60):
        raise HTTPException(422, "Falta el nombre de la persona.")
    return {k: texto(p.get(k), 80) for k in ("nombre", "apodo", "nacio", "anio", "vive")}


def foto(valor) -> str:
    """Sólo imágenes jpeg, png o webp, incrustadas y chicas."""
    if not isinstance(valor, str) or len(valor) > 200_000 or not FOTO.fullmatch(valor):
        raise HTTPException(422, "Esa foto no se pudo guardar. Prueba con otra.")
    return valor


def familiar(f) -> dict:
    if not isinstance(f, dict):
        raise HTTPException(422, "No se pudo guardar a esa persona. Recarga la página e intenta otra vez.")
    limpio = {
        "id": identificador(f.get("id")),
        "nombre": texto(f.get("nombre"), 60),
        "lazo": texto(f.get("lazo"), 40).lower(),
        "tono": f.get("tono") if f.get("tono") in TONOS else "",
        "datos": [d for d in (texto(x, 120).rstrip(".") for x in lista(f.get("datos", []), 6)) if d],
        "vetado": f.get("vetado") is True,
        "cuida": f.get("cuida") is True,
    }
    if not limpio["nombre"] or not limpio["lazo"]:
        raise HTTPException(422, "A cada persona le hacen falta su nombre y su lazo.")
    if f.get("falta") is True:
        limpio["falta"] = True
    if f.get("foto"):
        limpio["foto"] = foto(f["foto"])
    return limpio


def recuerdo(a: dict) -> dict:
    limpio = {"id": identificador(a.get("id")), "titulo": texto(a.get("titulo"), 80),
              "epoca": texto(a.get("epoca"), 30), "texto": texto(a.get("texto"), 600)}
    if a.get("foto"):
        limpio["foto"] = foto(a["foto"])
    return limpio


def expediente(nuevo: dict, actual: dict) -> dict:
    """Devuelve sólo las partes del expediente que la familia puede cambiar."""
    if not isinstance(nuevo, dict):
        raise HTTPException(422, "El expediente llegó incompleto.")
    familia = [familiar(f) for f in lista(nuevo.get("familia"), 60)]
    if len({f["id"] for f in familia}) != len(familia):
        raise HTTPException(422, "Hay una persona repetida. Recarga la página e intenta otra vez.")
    quedan = {d.get("id") for d in lista(nuevo.get("dudas", []), 50) if isinstance(d, dict)}
    return {
        "persona": persona(nuevo.get("persona")),
        "familia": familia,
        "anecdotas": [recuerdo(a) for a in lista(nuevo.get("anecdotas", []), 100) if isinstance(a, dict)],
        "vetos": [v for v in (texto(x, 120) for x in lista(nuevo.get("vetos", []), 40)) if v],
        "notas": [{"id": identificador(n.get("id")), "cuando": texto(n.get("cuando"), 30), "texto": texto(n.get("texto"), 400)}
                  for n in lista(nuevo.get("notas", []), 300) if isinstance(n, dict)],
        "ajustes": ajustes(nuevo.get("ajustes")),
        # Las dudas sólo se pueden contestar (quitar), no inventar desde afuera.
        "dudas": [d for d in actual.get("dudas", []) if d.get("id") in quedan],
    }


def ajustes(valor) -> dict:
    """Cómo se porta la pantalla de la persona. Lo que falte toma su valor
    por omisión: todo apagado, menos las fotos de recuerdos."""
    a = valor if isinstance(valor, dict) else {}
    return {"autoOir": a.get("autoOir") is True, "letraGrande": a.get("letraGrande") is True,
            "vozLenta": a.get("vozLenta") is True, "fotos": a.get("fotos") is not False,
            "silencioNoche": a.get("silencioNoche") is True}


def medicamentos(valor) -> list:
    return [{"id": identificador(m.get("id")), "nombre": texto(m.get("nombre"), 80), "dosis": texto(m.get("dosis"), 60),
             "cuando": texto(m.get("cuando"), 80), "nota": texto(m.get("nota"), 200)}
            for m in lista(valor, 40) if isinstance(m, dict) and texto(m.get("nombre"), 80)]
