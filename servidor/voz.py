"""Voz del contexto. Genera el audio de la frase que la persona oye antes del
mensaje. Primero pide la voz elegida al servicio con tarjeta gráfica
(MC_VOZ_URL, ver ncc/voz_gpu.py); si no contesta, usa el modelo que corre en
el procesador del servidor.

Si el modelo de voz no está instalado, `decir` devuelve None y la pantalla de
la persona usa la voz del navegador. El texto siempre va escrito de todos modos.
"""
import hashlib
import io
import json
import os
import re
import tempfile
import threading
import urllib.request
import wave

VOZ = os.environ.get("MC_VOZ", "F1")
VELOCIDAD = float(os.environ.get("MC_VOZ_VELOCIDAD", "0.95"))
URL_REMOTA = os.environ.get("MC_VOZ_URL", "")
_motor = None
_candado = threading.Lock()


def disponible() -> bool:
    if URL_REMOTA:
        return True
    try:
        import supertonic  # noqa: F401
        return True
    except ImportError:
        return False


def calentar():
    """Carga el modelo al arrancar (tarda unos 15 s) para que el primer
    mensaje del día no espere."""
    global _motor
    try:
        from supertonic import TTS
        with _candado:
            if _motor is None:
                _motor = TTS()
    except Exception:
        pass


def remota(texto: str, espera: float = 30.0) -> bytes | None:
    if not URL_REMOTA:
        return None
    try:
        pedido = urllib.request.Request(URL_REMOTA, json.dumps({"texto": texto}).encode(), {"Content-Type": "application/json"})
        with urllib.request.urlopen(pedido, timeout=espera) as r:
            audio = r.read()
        return audio if audio[:4] == b"RIFF" and len(audio) > 2000 else None
    except Exception:
        return None


def llave_de(frase: str) -> str:
    return "v-" + hashlib.sha256(("v1 " + frase).encode()).hexdigest()[:20]


def frases(texto: str) -> list[str]:
    return [f for f in re.split(r"(?<=[.!?])\s+", " ".join(texto.split())) if f]


def unir(partes: list[bytes], pausa: float = 0.3) -> bytes:
    """Pega varios WAV del mismo motor con una pausa corta entre frases."""
    salida, forma = io.BytesIO(), None
    cuadros = []
    for parte in partes:
        with wave.open(io.BytesIO(parte)) as w:
            forma = forma or w.getparams()
            cuadros.append(w.readframes(w.getnframes()))
    silencio = b"\0" * (int(forma.framerate * pausa) * forma.sampwidth * forma.nchannels)
    with wave.open(salida, "wb") as w:
        w.setparams(forma)
        w.writeframes(silencio.join(cuadros))
    return salida.getvalue()


def decir_con(texto: str, leer=None, guardar=None) -> tuple[bytes | None, str]:
    """Devuelve el audio y con qué se hizo: «elegida» o «respaldo».

    Con la voz elegida se graba por frases y cada frase se guarda (`leer` y
    `guardar` son de quien llama): «Este mensaje te lo manda Rosa, tu hija.»
    se graba una vez y después sólo se genera lo nuevo."""
    if URL_REMOTA:
        partes = []
        for frase in frases(texto):
            llave = llave_de(frase)
            audio = leer(llave) if leer else None
            if not audio:
                audio = remota(frase, 90)
                if audio and guardar:
                    guardar(llave, audio)
            if not audio:
                break
            partes.append(audio)
        else:
            if partes:
                return unir(partes), "elegida"
    return local(texto), "respaldo"


def decir(texto: str) -> bytes | None:
    return decir_con(texto)[0]


def local(texto: str) -> bytes | None:
    global _motor
    try:
        from supertonic import TTS
    except ImportError:
        return None
    try:
        with _candado:
            if _motor is None:
                _motor = TTS()
            estilo = _motor.get_voice_style(voice_name=VOZ)
            onda, _ = _motor.synthesize(texto, voice_style=estilo, lang="es", total_steps=10, speed=VELOCIDAD)
            with tempfile.NamedTemporaryFile(suffix=".wav") as f:
                _motor.save_audio(onda, f.name)
                return open(f.name, "rb").read()
    except Exception:
        return None
