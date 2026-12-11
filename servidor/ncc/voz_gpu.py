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
import subprocess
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
NIVEL = 0.17  # volumen (RMS) al que se lleva toda frase
# Entonación de la voz principal cuando el pedido no la dice (0 = la del modelo).
TEMPERATURA = float(os.environ.get("MC_VOZ_TEMPERATURA", "0") or 0)
# Ritmo de la voz principal: 0.92 la deja un poco más pausada sin cambiarle el tono.
RITMO = float(os.environ.get("MC_VOZ_RITMO", "1") or 1)

torch.backends.cuda.matmul.allow_tf32 = True
torch.backends.cudnn.allow_tf32 = True
modelo = Qwen3TTSModel.from_pretrained(MODELO, device_map="cuda:0", dtype=torch.float16, attn_implementation="sdpa")
# Codificar la muestra es lo caro: se hace una vez.
_base = modelo.create_voice_clone_prompt(ref_audio=str(MUESTRA / "ref.wav"),
                                         ref_text=(MUESTRA / "ref.txt").read_text(encoding="utf-8").strip())
candado = threading.Lock()
# Otras voces autorizadas, por nombre: MC_VOZ_OTRAS="nombre=/carpeta,otra=/carpeta".
# Cada carpeta trae su ref.wav y ref.txt. Se cargan la primera vez que se piden.
OTRAS = dict(par.split("=", 1) for par in os.environ.get("MC_VOZ_OTRAS", "").split(",") if "=" in par)
_bases = {"": _base}


def _base_de(voz: str):
    if voz not in _bases:
        carpeta = Path(OTRAS[voz])  # KeyError si no está declarada
        with candado:
            _bases[voz] = modelo.create_voice_clone_prompt(ref_audio=str(carpeta / "ref.wav"),
                                                           ref_text=(carpeta / "ref.txt").read_text(encoding="utf-8").strip())
    return _bases[voz]


def _prompt(voz: str = ""):
    """Copia nueva por llamada: el motor gasta los tensores del prompt y, si
    se reutilizan, la voz se va a su timbre genérico."""
    copia = []
    for parte in _base_de(voz):
        nueva = copy.copy(parte)
        for campo in ("ref_code", "ref_spk_embedding"):
            t = getattr(nueva, campo, None)
            if hasattr(t, "clone"):
                setattr(nueva, campo, t.clone())
        copia.append(nueva)
    return copia


def decir(texto: str, voz: str = "", temperatura: float | None = None) -> bytes:
    # El códec va a 12 por segundo: el tope evita que el modelo «no pare».
    tope = int(12 * (len(texto.split()) + 4))
    base = _prompt(voz)
    with candado, torch.inference_mode():
        wavs, sr = modelo.generate_voice_clone(text=texto + " ", language="Spanish", voice_clone_prompt=base,
                                               max_new_tokens=tope,
                                               # más alta = más entonación (y más riesgo de tropiezos)
                                               **({"temperature": temperatura} if temperatura else {}))
    muestras = np.asarray(wavs[0], dtype=np.float32)
    # Mismo volumen en toda frase: el modelo a veces habla bajito y a veces fuerte.
    # Se mide sólo donde hay voz y se lleva a un nivel fijo, sin pasar del tope.
    con_voz = muestras[np.abs(muestras) > 0.02]
    if con_voz.size > sr // 10:
        ganancia = NIVEL / (float(np.sqrt(np.mean(con_voz ** 2))) + 1e-9)
        muestras = muestras * min(ganancia, 0.97 / (float(np.max(np.abs(muestras))) + 1e-9), 8.0)
    muestras = np.clip(muestras, -1, 1)
    salida = io.BytesIO()
    with wave.open(salida, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((muestras * 32767).astype(np.int16).tobytes())
    if not voz and 0.6 <= RITMO < 0.99:
        try:  # si falla, se entrega a ritmo normal
            # Sale en crudo y se le pone el encabezado aquí: por tubería ffmpeg
            # no sabe el tamaño y deja un WAV que no se puede unir con otros.
            lento = subprocess.run(["ffmpeg", "-v", "error", "-f", "wav", "-i", "pipe:0", "-af", f"atempo={RITMO}",
                                    "-f", "s16le", "-ac", "1", "-ar", str(sr), "pipe:1"],
                                   input=salida.getvalue(), capture_output=True, timeout=30)
            if lento.returncode == 0 and len(lento.stdout) > 1000:
                salida = io.BytesIO()
                with wave.open(salida, "wb") as w:
                    w.setnchannels(1)
                    w.setsampwidth(2)
                    w.setframerate(sr)
                    w.writeframes(lento.stdout)
        except Exception:
            pass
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
            pedido = json.loads(self.rfile.read(largo))
            texto = " ".join(str(pedido.get("texto", "")).split())[:TOPE_TEXTO]
            voz = str(pedido.get("voz", ""))
            if voz and voz not in OTRAS:
                return self._responder(400, b'{"error": "voz no declarada"}')
            if not texto:
                return self._responder(400, b'{"error": "falta el texto"}')
            temp = pedido.get("temperatura")
            temp = min(1.25, max(0.4, float(temp))) if isinstance(temp, (int, float)) else None
            self._responder(200, decir(texto, voz, temp or (not voz and TEMPERATURA) or None), "audio/wav")
        except Exception as e:  # el servidor principal tiene su respaldo
            self._responder(500, json.dumps({"error": str(e)[:200]}).encode())

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    decir("Este mensaje te lo manda tu familia.")  # primera pasada, la más lenta
    print(f"voz lista en {IP}:{PUERTO}", flush=True)
    ThreadingHTTPServer((IP, PUERTO), Manejador).serve_forever()
