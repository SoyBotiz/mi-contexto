"""Cliente mínimo del modelo de lenguaje. Habla el protocolo de «chat
completions» con herramientas, así que el proveedor se cambia con variables
de entorno sin tocar a los agentes.

MC_MODELO_URL, MC_MODELO y MC_MODELO_LLAVE (o DEEPSEEK_API_KEY).
Sin llave, `disponible()` es falso y los agentes usan sus reglas fijas.
"""
import json
import os
import urllib.request

URL = os.environ.get("MC_MODELO_URL", "https://api.deepseek.com/chat/completions")
MODELO = os.environ.get("MC_MODELO", "deepseek-chat")
LLAVE = os.environ.get("MC_MODELO_LLAVE") or os.environ.get("DEEPSEEK_API_KEY", "")


def disponible() -> bool:
    return bool(LLAVE)


def pedir(mensajes: list, herramientas: list | None = None, obligar: str | None = None,
          temperatura: float = 0.2, espera: int = 45) -> dict:
    """Devuelve el mensaje del asistente (con `tool_calls` si usó herramientas)."""
    cuerpo = {"model": MODELO, "messages": mensajes, "temperature": temperatura}
    if herramientas:
        cuerpo["tools"] = herramientas
        cuerpo["tool_choice"] = {"type": "function", "function": {"name": obligar}} if obligar else "auto"
    pedido = urllib.request.Request(
        URL, json.dumps(cuerpo).encode(),
        {"Content-Type": "application/json", "Authorization": f"Bearer {LLAVE}"})
    with urllib.request.urlopen(pedido, timeout=espera) as r:
        return json.load(r)["choices"][0]["message"]


def llamada(mensaje: dict, nombre: str) -> dict | None:
    """Argumentos de la primera llamada a la herramienta `nombre`, o None."""
    for ll in mensaje.get("tool_calls") or []:
        if ll.get("function", {}).get("name") == nombre:
            try:
                return json.loads(ll["function"].get("arguments") or "{}")
            except json.JSONDecodeError:
                return None
    return None


def herramienta(nombre: str, descripcion: str, propiedades: dict, requeridas: list) -> dict:
    return {"type": "function", "function": {
        "name": nombre, "description": descripcion,
        "parameters": {"type": "object", "properties": propiedades, "required": requeridas}}}
