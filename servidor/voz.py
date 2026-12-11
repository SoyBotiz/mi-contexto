"""Voz del contexto. Genera el audio de la frase que la persona oye antes del
mensaje, con un modelo que corre en el procesador del servidor.

Si el modelo de voz no está instalado, `decir` devuelve None y la pantalla de
la persona usa la voz del navegador. El texto siempre va escrito de todos modos.
"""
import os
import tempfile
import threading

VOZ = os.environ.get("MC_VOZ", "F1")
VELOCIDAD = float(os.environ.get("MC_VOZ_VELOCIDAD", "0.95"))
_motor = None
_candado = threading.Lock()


def disponible() -> bool:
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


def decir(texto: str) -> bytes | None:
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
