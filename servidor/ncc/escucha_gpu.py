"""Servicio de transcripción con tarjeta gráfica. Corre en el nodo de cómputo
y sólo escucha en la red privada.

    POST /transcribir   cuerpo: el audio tal cual   →   {"texto", "seg", "confianza"}
    GET  /salud

La cabecera X-Pista trae nombres propios (codificados para URL): orientan la
orthografía de lo que se transcribe.

Variables: MC_ESCUCHA_MODELO (por omisión «small»; en el nodo corre «large-v3-turbo»), MC_ESCUCHA_IP, MC_ESCUCHA_PUERTO.
"""
import json
import math
import os
import tempfile
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from faster_whisper import WhisperModel

MODELO = os.environ.get("MC_ESCUCHA_MODELO", "small")
IP = os.environ.get("MC_ESCUCHA_IP", "127.0.0.1")
PUERTO = int(os.environ.get("MC_ESCUCHA_PUERTO", "8791"))
TOPE = 12 * 1024 * 1024

modelo = WhisperModel(MODELO, device="cuda", compute_type="float16")
candado = threading.Lock()


def transcribir(audio: bytes, pista: str = "") -> dict:
    with tempfile.NamedTemporaryFile(suffix=".audio") as f:
        f.write(audio)
        f.flush()
        with candado:
            # Sin arrastrar el texto anterior (evita que repita o invente al final) y
            # quitando silencios largos, que es donde el modelo alucina.
            segs, info = modelo.transcribe(f.name, language="es", beam_size=5, initial_prompt=pista or None,
                                           condition_on_previous_text=False, vad_filter=True,
                                           vad_parameters={"min_silence_duration_ms": 700})
            segs = list(segs)
    pesos = [(s.end - s.start, s.avg_logprob) for s in segs]
    total = sum(p for p, _ in pesos)
    confianza = round(math.exp(sum(p * lp for p, lp in pesos) / total), 3) if total else 0.0
    return {"texto": " ".join(s.text.strip() for s in segs).strip(), "seg": round(info.duration, 1), "confianza": confianza}


class Manejador(BaseHTTPRequestHandler):
    def _responder(self, codigo: int, cuerpo: dict):
        datos = json.dumps(cuerpo, ensure_ascii=False).encode()
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(datos)))
        self.end_headers()
        self.wfile.write(datos)

    def do_GET(self):
        if self.path == "/salud":
            self._responder(200, {"listo": True, "modelo": MODELO})
        else:
            self._responder(404, {})

    def do_POST(self):
        largo = int(self.headers.get("Content-Length", "0"))
        if self.path != "/transcribir" or not 0 < largo <= TOPE:
            return self._responder(400, {"error": "pedido no válido"})
        try:
            pista = urllib.parse.unquote(self.headers.get("X-Pista", ""))[:300]
            self._responder(200, transcribir(self.rfile.read(largo), pista))
        except Exception as e:
            self._responder(500, {"error": str(e)[:200]})

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer((IP, PUERTO), Manejador).serve_forever()
