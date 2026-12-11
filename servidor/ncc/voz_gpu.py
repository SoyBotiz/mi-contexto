"""Servicio de voz con tarjeta gráfica. Corre en el nodo de cómputo y sólo
escucha en la red privada. Dice el contexto con una voz clonada de una muestra
que su dueño autorizó; la muestra no vive en el repositorio.

    POST /decir   cuerpo: {"texto": "..."}   →   audio WAV
    GET  /salud

Variables: MC_VOZ_MUESTRA (carpeta con ref.wav y ref.txt), MC_VOZ_MODELO,
MC_VOZ_IP, MC_VOZ_PUERTO.
"""
import copy
import io
import json
import os
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
import torch
from qwen_tts import Qwen3TTSModel



def _en_disco(nombre: str) -> str:
    """Si el modelo ya está bajado, se usa su carpeta: el servicio no sale a internet."""
    base = Path.home() / ".cache/huggingface/hub" / ("models--" + nombre.replace("/", "--")) / "snapshots"
    copias = sorted(base.iterdir()) if base.is_dir() else []
    return str(copias[-1]) if copias else nombre


MODELO = _en_disco(os.environ.get("MC_VOZ_MODELO", "Qwen/Qwen3-TTS-12Hz-1.7B-Base"))
MUESTRA = Path(os.environ.get("MC_VOZ_MUESTRA", Path(__file__).parent / "voz"))
IP = os.environ.get("MC_VOZ_IP", "127.0.0.1")
PUERTO = int(os.environ.get("MC_VOZ_PUERTO", "8792"))
TOPE_TEXTO = 400

torch.backends.cuda.matmul.allow_tf32 = True
torch.backends.cudnn.allow_tf32 = True
modelo = Qwen3TTSModel.from_pretrained(MODELO, device_map="cuda:0", dtype=torch.float16, attn_implementation="sdpa")
# Codificar la muestra es lo caro: se hace una vez.
_base = modelo.create_voice_clone_prompt(ref_audio=str(MUESTRA / "ref.wav"),
                                         ref_text=(MUESTRA / "ref.txt").read_text(encoding="utf-8").strip())
candado = threading.Lock()


def _prompt():
    """Copia nueva por llamada: el motor gasta los tensores del prompt y, si
    se reutilizan, la voz se va a su timbre genérico."""
    copia = []
    for parte in _base:
        nueva = copy.copy(parte)
        for campo in ("ref_code", "ref_spk_embedding"):
            t = getattr(nueva, campo, None)
            if hasattr(t, "clone"):
                setattr(nueva, campo, t.clone())
        copia.append(nueva)
    return copia


def decir(texto: str) -> bytes:
    # El códec va a 12 por segundo: el tope evita que el modelo «no pare».
    tope = int(12 * (len(texto.split()) + 4))
    with candado, torch.inference_mode():
        wavs, sr = modelo.generate_voice_clone(text=texto + " ", language="Spanish", voice_clone_prompt=_prompt(),
                                               max_new_tokens=tope)
    muestras = np.clip(np.asarray(wavs[0], dtype=np.float32), -1, 1)
    salida = io.BytesIO()
    with wave.open(salida, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((muestras * 32767).astype(np.int16).tobytes())
    return salida.getvalue()


class Manejador(BaseHTTPRequestHandler):
    def _responder(self, codigo: int, cuerpo: bytes, tipo: str = "application/json; charset=utf-8"):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        self.wfile.write(cuerpo)

    def do_GET(self):
        if self.path == "/salud":
            self._responder(200, json.dumps({"listo": True, "modelo": MODELO}).encode())
        else:
            self._responder(404, b"{}")

    def do_POST(self):
        largo = int(self.headers.get("Content-Length", "0"))
        if self.path != "/decir" or not 0 < largo <= 8000:
            return self._responder(400, b'{"error": "pedido no valido"}')
        try:
            texto = " ".join(str(json.loads(self.rfile.read(largo)).get("texto", "")).split())[:TOPE_TEXTO]
            if not texto:
                return self._responder(400, b'{"error": "falta el texto"}')
            self._responder(200, decir(texto), "audio/wav")
        except Exception as e:  # el servidor principal tiene su respaldo
            self._responder(500, json.dumps({"error": str(e)[:200]}).encode())

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    decir("Este mensaje te lo manda tu familia.")  # primera pasada, la más lenta
    print(f"voz lista en {IP}:{PUERTO}", flush=True)
    ThreadingHTTPServer((IP, PUERTO), Manejador).serve_forever()
