"""Califica audios de voz generada para apartar los que suenan a máquina.

No es un detector de IA: mide lo mismo que se oye cuando una voz clonada
«suena a robot», para no depender sólo del oído y regrabar lo que falle.

  tono    cuánto sube y baja la voz (semitonos entre el 5 % y el 95 %).
          Una voz plana se queda corta.
  cierre  hacia dónde va el tono en la última media sílaba hablada. Una
          afirmación que termina plana o hacia arriba suena a lectura.
  ritmo   sílabas por segundo (si hay texto). Una nota de voz va más lenta
          que una locución.
  pausas  parte del audio en silencio. Sin pausas suena de corrido.
  cortes  saltos bruscos de volumen dentro de una palabra (brincos, clics).
  bordes  si el audio empieza o termina con la voz a medio sonar: la primera
          o la última palabra salió mochada.

Uso (en la máquina que tiene librosa):
  python calificar.py audio1.wav audio2.mp3 ...
  python calificar.py --textos voz/textos.json voz/*.wav
"""
import json
import re
import sys
from pathlib import Path

import librosa
import numpy as np

# Umbrales calibrados con los demos que se calificaron de oído el 11 de diciembre.
TONO_MIN = 6.0      # semitonos; menos es voz plana
CIERRE_MAX = 1.0    # semitonos; más es terminar hacia arriba en una afirmación
RITMO_MAX = 8.0     # sílabas por segundo; tope amplio: el ritmo se compara entre tomas, no decide solo
PAUSAS_MIN = 0.06   # menos es hablar de corrido


def silabas(texto: str) -> int:
    return len(re.findall(r"[aeiouáéíóúü]+", texto.lower()))


def medir(ruta: Path, texto: str = "") -> dict:
    y, sr = librosa.load(ruta, sr=16000, mono=True)
    # Bordes, antes de recortar: voz fuerte pegada al principio o al final del archivo.
    nivel = lambda a: 20 * np.log10(np.sqrt((a ** 2).mean()) + 1e-6)
    fuerte = np.where(np.abs(y) > 0.03)[0]
    cabeza, cola = (fuerte[0] / sr, (len(y) - fuerte[-1]) / sr) if len(fuerte) else (1, 1)
    empieza_cortada = cabeza < 0.02 and nivel(y[:int(sr * 0.03)]) > -30
    termina_cortada = cola < 0.02 and nivel(y[-int(sr * 0.03):]) > -45
    y, _ = librosa.effects.trim(y, top_db=35)
    dur = len(y) / sr
    f0, voz, _ = librosa.pyin(y, fmin=65, fmax=500, sr=sr, frame_length=1024, hop_length=160)
    st = 12 * np.log2(f0[voz & ~np.isnan(f0)] / 100.0)
    tono = float(np.percentile(st, 95) - np.percentile(st, 5)) if len(st) > 20 else 0.0
    # Cierre: pendiente del tono en los últimos 0.35 s con voz, frente a la mediana.
    cola = st[-35:]
    cierre = float(np.polyfit(np.arange(len(cola)) / 100.0, cola, 1)[0] * 0.35) if len(cola) > 12 else 0.0
    altura_final = float(np.median(cola[-10:]) - np.median(st)) if len(cola) > 12 else 0.0
    rms = librosa.feature.rms(y=y, frame_length=400, hop_length=160)[0]
    db = 20 * np.log10(rms + 1e-6)
    callado = db < (np.percentile(db, 95) - 35)
    pausas = float(callado.mean())
    # Cortes: caída y regreso de más de 18 dB en menos de 40 ms, lejos de una pausa.
    cortes = int(sum(1 for i in range(2, len(db) - 4)
                     if db[i] < db[i - 2] - 18 and db[i + 3] > db[i] + 18 and not callado[i - 2] and not callado[i + 3]))
    n = silabas(texto)
    ritmo = n / (dur * (1 - pausas)) if n and dur else 0.0
    es_pregunta = texto.strip(" »\"").endswith("?")
    fallas = []
    if tono < TONO_MIN:
        fallas.append("plana")
    if not es_pregunta and (cierre > CIERRE_MAX or altura_final > 1.0):
        fallas.append("cierra hacia arriba")
    if ritmo > RITMO_MAX:
        fallas.append("acelerada")
    if pausas < PAUSAS_MIN and dur > 4:
        fallas.append("sin pausas")
    if cortes:
        fallas.append(f"{cortes} cortes")
    if empieza_cortada:
        fallas.append("empieza cortada")
    if termina_cortada:
        fallas.append("termina cortada")
    return {"audio": ruta.name, "seg": round(dur, 1), "tono": round(tono, 1), "cierre": round(cierre, 1),
            "final": round(altura_final, 1), "ritmo": round(ritmo, 1), "pausas": round(pausas, 2), "cortes": cortes,
            "veredicto": "regrabar: " + ", ".join(fallas) if fallas else "pasa"}


def main(args: list[str]) -> None:
    textos = {}
    if args[:1] == ["--textos"]:
        textos, args = json.loads(Path(args[1]).read_text()), args[2:]
    filas = [medir(Path(a), textos.get(Path(a).stem, "")) for a in args]
    columnas = list(filas[0])
    print("\t".join(columnas))
    for f in filas:
        print("\t".join(str(f[c]) for c in columnas))


if __name__ == "__main__":
    main(sys.argv[1:])
