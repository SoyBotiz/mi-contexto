"""Arma el demo del video con los clips reales del sitio y la narración."""
import subprocess, os, sys
D = os.path.dirname(os.path.abspath(__file__))
F = "/usr/share/fonts/noto/NotoSans-Bold.ttf"
F2 = "/usr/share/fonts/noto/NotoSans-Regular.ttf"  # Nunito es variable y ffmpeg la dibuja delgada
NOCHE, CORAL, FONDO = "0x171c2b", "0xd6363b", "0xf6f6f8"
W, H, FPS = 1920, 1080, 30

def ff(*a):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *a], check=True)

def txt(t, x, y, size, color="white", t0=None, t1=None, alpha=1.0):
    t = t.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace(",", "\\,").replace("%", "\\%")
    en = f":enable='between(t,{t0},{t1})'" if t0 is not None else ""
    return f"drawtext=fontfile={F if size >= 44 else F2}:text='{t}':x={x}:y={y}:fontsize={size}:fontcolor={color}@{alpha}{en}"

def escena(n, dur, clip=None, segs=(), rotulo=None, textos=(), fondo=NOCHE, x_tel=1130):
    """segs: (inicio, fin, velocidad). El teléfono va a la derecha; el texto a la izquierda."""
    sal = f"{D}/e{n:02d}.mp4"
    filtros, entradas = [], ["-f", "lavfi", "-t", str(dur), "-i", f"color=c={fondo}:s={W}x{H}:r={FPS}"]
    capa = "[0:v]"
    if clip:
        entradas += ["-i", f"{D}/{clip}.mp4"]
        partes = []
        for i, (a, b, v) in enumerate(segs):
            filtros.append(f"[1:v]trim={a}:{b},setpts=(PTS-STARTPTS)/{v},fps={FPS},scale=-2:940,pad=iw+20:ih+20:10:10:color=0x0b0e17[s{i}]")
            partes.append(f"[s{i}]")
        filtros.append(f"{''.join(partes)}concat=n={len(partes)}:v=1:a=0,tpad=stop_mode=clone:stop_duration=8[tel]")
        filtros.append(f"[0:v][tel]overlay=x={x_tel}-w/2+240:y=(H-h)/2:shortest=0:eof_action=repeat[v1]")
        capa = "[v1]"
    dibujo = []
    if rotulo:
        dibujo += [f"drawbox=x=140:y=806:w=64:h=6:color={CORAL}:t=fill", txt(rotulo[0], 140, 830, 50), txt(rotulo[1], 140, 900, 32, alpha=0.75)]
    for t in textos:
        dibujo.append(txt(*t[:4], **(t[4] if len(t) > 4 else {})))
    filtros.append(f"{capa}{','.join(dibujo) if dibujo else 'null'},trim=0:{dur},setpts=PTS-STARTPTS,format=yuv420p[v]")
    ff(*entradas, "-filter_complex", ";".join(filtros), "-map", "[v]", "-r", str(FPS), "-c:v", "libx264", "-crf", "18", "-preset", "fast", "-t", str(dur), sal)
    return sal, dur

E, voces, t = [], [], 0.0
def pon(sal_dur, *audios):
    global t
    sal, dur = sal_dur
    for nombre, cuando in audios:
        voces.append((nombre, t + cuando))
    E.append(sal); t += dur

T = "0x171c2b"
pon(escena(1, 7.5, "persona", [(25.3, 26.0, 0.09)], x_tel=1130, textos=[
    ("Tu mamá recibió un mensaje.", 140, 430, 60, dict(t0=0, t1=3.9)),
    ("Tu mamá recibió un mensaje.", 140, 430, 60, dict(t0=3.9, t1=99, alpha=0.3)),
    ("Tu mamá entendió un mensaje.", 140, 530, 60, dict(t0=3.9, t1=99, color=CORAL))]), ("n01", 0.5))
pon(escena(2, 10.0, "persona", [(25.6, 37.0, 1.14)], rotulo=("Su pantalla", "Antes del mensaje, oye quién le habla")), ("n02", 0.3), ("app-m8", 4.2))
pon(escena(3, 3.2, fondo=FONDO, textos=[("Mi Contexto", "(w-text_w)/2", 440, 110, dict(color=T)),
    ("Cada mensaje llega con su contexto.", "(w-text_w)/2", 600, 40, dict(color=T, alpha=0.7))]))
pon(escena(4, 13.0, "entrevista", [(111.2, 123.0, 1.3), (126.4, 131.0, 1.05)], rotulo=("Entrevistador y Archivista", "Arman el expediente platicando")), ("n03", 0.3), ("n04", 9.0))
pon(escena(5, 14.0, "enviar", [(3.6, 10.4, 2.1), (10.4, 23.4, 1.6), (23.4, 28.0, 1.6)], rotulo=("Escucha, Contexto, Cuidado y Voz", "Cuatro agentes preparan cada mensaje")), ("n05", 0.3))
pon(escena(6, 9.0, "detenido", [(1.5, 5.7, 1.7), (5.7, 10.0, 2.1), (10.0, 15.0, 1.0)], rotulo=("Cuidado", "Detiene lo que no se menciona")), ("n06", 0.3))
pon(escena(7, 9.0, "persona-foto", [(18.0, 34.8, 1.87)], rotulo=("Su pantalla", "Dos botones, sin contraseña")), ("n07", 0.3))
pon(escena(8, 9.0, "cuidado", [(3.4, 16.4, 1.45)], rotulo=("Memoria", "Contesta sólo lo que la familia escribió")), ("n08", 0.3))
pon(escena(9, 8.0, "ia", [(2.3, 8.4, 0.77)], rotulo=("Memoria abierta", "Otras IA pueden leerla, con permiso")), ("n09", 0.3))
pon(escena(10, 6.0, textos=[
    ("Siete agentes.", "(w-text_w)/2", 380, 84), ("Ninguno inventa.", "(w-text_w)/2", 500, 84, dict(t0=1.2, t1=99, color=CORAL)),
    ("Lo que ella oye, lo escribió su familia.", "(w-text_w)/2", 650, 46, dict(t0=2.3, t1=99, alpha=0.85))]), ("n10", 0.3))
pon(escena(11, 5.0, fondo=FONDO, textos=[("Mi Contexto", "(w-text_w)/2", 400, 110, dict(color=T)),
    ("micontexto.frontera42.com", "(w-text_w)/2", 570, 44, dict(color=CORAL)),
    ("Hecho para el Deskathon 2026", "(w-text_w)/2", 660, 30, dict(color=T, alpha=0.6))]))

open(f"{D}/lista.txt", "w").write("".join(f"file '{e}'\n" for e in E))
ff("-f", "concat", "-safe", "0", "-i", f"{D}/lista.txt", "-c", "copy", f"{D}/mudo.mp4")
ent, fil = [], []
for i, (nombre, cuando) in enumerate(voces):
    ent += ["-i", f"{D}/voz/{nombre}.wav"]
    vol = 0.8 if nombre.startswith("app") else 1.0
    fil.append(f"[{i+1}:a]aresample=48000,volume={vol},adelay={int(cuando*1000)}:all=1[a{i}]")
fil.append("".join(f"[a{i}]" for i in range(len(voces))) + f"amix=inputs={len(voces)}:normalize=0,apad[a]")
ff("-i", f"{D}/mudo.mp4", *ent, "-filter_complex", ";".join(fil), "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", str(t), f"{D}/mi-contexto-demo.mp4")
print("total", t, [(n, round(c, 1)) for n, c in voces])
