"""Arma la frase que la persona oye antes de cada mensaje.

Reglas (kit/LENGUAJE.md y docs/memoria-deteriorada.md):
- primero quién manda el mensaje y su lazo;
- a lo mucho dos datos, y sólo del expediente: aquí no se redacta nada libre;
- nunca se da contexto sobre alguien que la familia marcó «no se menciona».

Los pasos que devuelve son el registro de lo que hizo cada agente. Lo que aún
no está conectado se dice tal cual, sin simular resultados.
"""
import re
import unicodedata


def llano(texto: str) -> str:
    sin = unicodedata.normalize("NFD", texto or "")
    return "".join(c for c in sin if unicodedata.category(c) != "Mn").lower()


def armar(doc: dict, de: str, texto: str, con_audio: bool) -> dict:
    quien = next(f for f in doc["familia"] if f["id"] == de)
    dicho = f" {llano(texto)} "

    def nombra(f):
        return re.search(rf"[^a-z]{re.escape(llano(f['nombre']))}[^a-z]", dicho) is not None

    otros = [f for f in doc["familia"] if f["id"] != de and f.get("nombre") and nombra(f)]
    vetados = [f for f in otros if f.get("vetado")]
    mencion = next((f for f in otros if not f.get("vetado")), None)

    contexto = f"Este mensaje te lo manda {quien['nombre']}, tu {quien['lazo']}."
    if mencion:
        contexto += f" {mencion['nombre']} es tu {mencion['lazo']}."
        elegido = f"{quien['lazo']}; {mencion['nombre']} es {mencion['lazo']}"
    elif quien.get("datos"):
        contexto += f" {quien['nombre']} {quien['datos'][0]}."
        elegido = f"{quien['lazo']}, {quien['datos'][0]}"
    else:
        elegido = quien["lazo"]

    if texto.strip():
        escucha = "Leyó lo que escribiste. La transcripción del audio aún no está conectada."
    else:
        escucha = "Recibió el audio. La transcripción aún no está conectada."

    if vetados:
        nombres = " y ".join(f["nombre"] for f in vetados)
        cuidado = {
            "agente": "Cuidado",
            "tipo": "veto",
            "hecho": f"El mensaje nombra a {nombres}, que la familia pidió no mencionar. "
                     "No agregó contexto sobre eso. Revísalo antes de enviar.",
        }
    else:
        cuidado = {"agente": "Cuidado", "tipo": "hecho",
                   "hecho": "No encontró a nadie que la familia pidió no mencionar."}

    return {
        "contexto": contexto,
        # A quién presenta el contexto, para enseñar su foto junto al mensaje.
        "mencion": mencion["id"] if mencion else "",
        "alerta": bool(vetados),
        "pasos": [
            {"agente": "Escucha", "tipo": "hecho", "hecho": escucha},
            {"agente": "Contexto", "tipo": "hecho", "hecho": f"Eligió del expediente: {elegido}."},
            cuidado,
            {"agente": "Voz", "tipo": "hecho",
             "hecho": "Dejó el contexto listo. La grabación en voz aún no está conectada."},
        ],
    }
