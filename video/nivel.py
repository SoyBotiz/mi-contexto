"""Nivela una voz por dentro: baja los tramos que pasan de TOPE veces el nivel medio de la frase.
Mira 25 ms hacia adelante, así el golpe se baja antes de sonar (un compresor llega tarde)."""
import sys, numpy as np, soundfile as sf
from scipy.ndimage import uniform_filter1d, minimum_filter1d
def nivelar(y, sr, tope=1.5):
    env = np.sqrt(uniform_filter1d(y**2, int(sr*0.05)))
    med = np.median(env[env > env.max()*0.08])
    g = np.minimum(1.0, tope*med/np.maximum(env, 1e-9))
    g = uniform_filter1d(minimum_filter1d(g, int(sr*0.05)), int(sr*0.04))
    return y*g
if __name__ == '__main__':
    partes, sal = sys.argv[1:-1], sys.argv[-1]; trozos = []
    for p in partes:
        y, sr = sf.read(p); y = y if y.ndim == 1 else y.mean(1)
        trozos += [y, np.zeros(int(sr*0.32))]
    y = nivelar(np.concatenate(trozos[:-1]), sr); sf.write(sal, y, sr)
    env = np.sqrt(uniform_filter1d(y**2, int(sr*0.05))); voz = env[env > env.max()*0.08]
    print(sal, 'dur %.2f' % (len(y)/sr), 'pico %.2f' % np.abs(y).max(), 'max/med x%.2f' % (env.max()/np.median(voz)))
