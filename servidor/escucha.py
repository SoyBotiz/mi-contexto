"""Transcripción de notas de voz.

Primero se pide al servicio con tarjeta gráfica (MC_ESCUCHA_URL), que tarda
décimas de segundo. Si no contesta a tiempo, se transcribe aquí mismo con
Whisper en el procesador, que tarda unos segundos pero no depende de nadie.

Cada resultado trae `confianza` (0 a 1, a partir de la probabilidad media que
Whisper da a lo que escribió). El agente Escucha la usa para decidir si vuelve
a intentar con el otro motor o si le pide a la familia que revise el texto.
"""
import json
import math
import os
import tempfile
import threading
import time
import urllib.request

URL_REMOTA = os.environ.get("MC_ESCUCHA_URL", "")
MODELO_LOCAL = os.environ.get("MC_ESCUCHA_LOCAL", "small")
_local = None
_candado = threading.Lock()


def confianza_de(segmentos) -> float:
    pesos = [(s.end - s.start, s.avg_logprob) for s in segmentos]
    total = sum(p for p, _ in pesos)
    if not total:
        return 0.0
    return round(math.exp(sum(p * lp for p, lp in pesos) / total), 3)


def remota(audio: bytes, espera: float = 8.0) -> dict | None:
    if not URL_REMOTA:
        return None
    try:
        inicio = time.time()
        pedido = urllib.request.Request(URL_REMOTA, audio, {"Content-Type": "application/octet-stream"})
        with urllib.request.urlopen(pedido, timeout=espera) as r:
            dato = json.load(r)
        dato["motor"] = "tarjeta gráfica"
        dato["tardo"] = round(time.time() - inicio, 2)
        return dato
    except Exception:
        return None


def local(audio: bytes) -> dict | None:
    global _local
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        return None
    try:
        with _candado:
            if _local is None:
                _local = WhisperModel(MODELO_LOCAL, device="cpu", compute_type="int8")
            inicio = time.time()
            with tempfile.NamedTemporaryFile(suffix=".audio") as f:
                f.write(audio)
                f.flush()
                segs, info = _local.transcribe(f.name, language="es", beam_size=5)
                segs = list(segs)
        return {"texto": " ".join(s.text.strip() for s in segs).strip(), "seg": round(info.duration, 1),
                "confianza": confianza_de(segs), "motor": "procesador", "tardo": round(time.time() - inicio, 2)}
    except Exception:
        return None


def disponible() -> bool:
    if URL_REMOTA:
        return True
    try:
        import faster_whisper  # noqa: F401
        return True
    except ImportError:
        return False
