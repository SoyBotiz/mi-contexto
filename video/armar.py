"""Calcula los tiempos del video a partir de la narración y de las marcas de cada clip.

Escribe remotion/mcTiempos.ts (lo que pinta Remotion) y audio.json (qué suena y cuándo).
Cada toma dura lo que dura lo que se dice en ella: si cambia una voz, todo se reacomoda."""
import json, subprocess, pathlib, sys
D = pathlib.Path(__file__).parent
TOPE = 120.0


def dur(nombre):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(D / "voz" / f"{nombre}.wav")], capture_output=True, text=True).stdout)


M = {c: dict((q, t) for t, q in json.loads((D / f"{c}.json").read_text())["marcas"]) for c in ["persona", "entrevista", "enviar", "detenido", "persona-foto", "cuidado", "deska"]}
N = {k: json.loads((D / "voz" / "textos.json").read_text())[k] for k in json.loads((D / "voz" / "textos.json").read_text())}
escenas, audio, t = [], [], 0.0


def fit(a, b, d):
    """El tramo [a, b] del clip, a la velocidad que haga falta para durar d."""
    return [round(a, 2), round(b, 2), round(max(0.2, (b - a) / d), 3)]


def toma(id_, partes, **mas):
    """partes: lista de (segundos, voz o None, tramo del clip o None, es_de_la_app)."""
    global t
    total, tramos, subs = 0.0, [], []
    for seg, voz, tramo, app in partes:
        if voz:
            audio.append({"voz": voz, "t": round(t + total + (0.25 if not app else 0.1), 2), "app": bool(app)})
            subs.append([round(total + 0.1, 2), round(total + seg - 0.05, 2), N[voz], 1 if app else 0])
        if tramo:
            tramos.append(fit(tramo[0], tramo[1], seg) if len(tramo) == 2 else tramo)
        total += seg
    e = {"id": id_, "dur": round(total, 2), **mas}
    if tramos: e["tramos"] = tramos
    if subs: e["subs"] = subs
    escenas.append(e); t += e["dur"]
    return e


d = {k: dur(k) for k in N}
p, en, ev, de, pf, cu, dk = (M[c] for c in ["persona", "entrevista", "enviar", "detenido", "persona-foto", "cuidado", "deska"])
zoom = lambda fy, D_, z=1.3: [[0, 1, 0.5], [0.9, 1, 0.5], [2.0, z, fy], [max(2.1, D_ - 0.7), z, fy]]

toma("intro", [(2.5, None, None, 0)], tipo="video", clip="intro")
toma("problema", [(d["n00a"] + 0.7, "n00a", None, 0)], tipo="titulo", grande="Cuando la memoria falla", sub="un mensaje puede confundir más que acompañar.")
toma("paraquien", [(d["n00b"] + 0.6, "n00b", None, 0)], tipo="titulo", sub="Para esa persona y para su familia.")
toma("gancho", [(d["n01"] + 0.9, "n01", (p["llega"] - 2.4, p["llega"] - 0.1), 0)], tipo="gancho", clip="persona", ancho=600, cambio=round(d["n01"] * 0.5 + 0.3, 2))
a = p["oir"] - 0.3
toma("oir", [(d["app-rosa"] + 0.5, "app-rosa", [a, a + d["app-rosa"] + 0.5, 1], 1), (d["n02"] + 0.7, "n02", [a + d["app-rosa"] + 0.5, a + d["app-rosa"] + d["n02"] + 1.2, 1], 0)],
     clip="persona", ancho=600, cap=["LA VOZ REAL DE LA APP", "Quién le habla y de quién", "Su hija y su nieto, cada uno con su foto."], cam=[[0, 1, 0.5], [0.6, 1.25, 0.42], [99, 1.25, 0.42]])
toma("titulo", [(d["n00c"] + 0.8, "n00c", None, 0)], tipo="titulo", grande="No es una maqueta", sub="Ya funciona: una app para ella, un sitio para la familia.")
x = toma("entrevista", [
    (d["n03"] + 0.5, "n03", (en["toca"] - 3.0, en["toca"] + 0.5), 0),
    # La app dice sólo la pregunta; queda un segundo más para leerla completa en pantalla.
    (d["app-pregunta"] + 1.3, "app-pregunta", [en["toca"] + 0.5, en["toca"] + 1.8 + d["app-pregunta"], 1], 1),
    (d["mic-entrevista"] + 0.4, "mic-entrevista", [en["escucha"] + 1.3, en["escucha"] + 1.7 + d["mic-entrevista"], 1], 1),
    # La app pide la foto de quien se acaba de nombrar: es la prueba de que anotó, y se deja leer.
    (3.3, None, (en["anotado"] - 0.3, en["anotado"] + 3.0), 0),
    (d["n04"] + 1.0, "n04", (en["corregir"] - 0.5, en["corregir"] + 2.8), 0)],
    clip="entrevista", cap=["01 · ENTREVISTADOR Y ARCHIVISTA", "Arma el expediente platicando", "Pregunta en voz alta, escucha y anota."], lado="der")
x["cam"] = [[0, 1, 0.5], [1.2, 1, 0.5], [2.4, 1.22, 0.42], [x["dur"] - 4.5, 1.22, 0.42], [x["dur"] - 3.4, 1.3, 0.62], [99, 1.3, 0.62]]
n5 = d["n05"]
x = toma("enviar", [
    (d["mic-nota"] + 0.6, "mic-nota", [ev["graba"] + 0.75, ev["graba"] + 1.35 + d["mic-nota"], 1], 1),
    (n5 + 0.3, "n05", (ev["prepara"] - 0.4, ev["asi-lo-oira"] - 0.3), 0),
    # Con el contexto ya en pantalla se explica de dónde sale.
    (d["n05b"] + 0.9, "n05b", (ev["asi-lo-oira"] - 0.3, ev["enviado"] + 2.0), 0)],
    clip="enviar", lado="izq", cap=["02 · CUATRO AGENTES", "Preparan cada mensaje", ""])
t5 = d["mic-nota"] + 0.6 + 0.25
x["chips"] = [[round(t5 + n5 * 0.30, 2), 0, "transcribe"], [round(t5 + n5 * 0.47, 2), 0, "elige el dato"], [round(t5 + n5 * 0.66, 2), 0, "revisa"], [round(t5 + n5 * 0.84, 2), round(t5 + n5 + 0.4, 2), "lo dice"]]
x["cam"] = [[0, 1, 0.5], [t5, 1, 0.5], [t5 + 1.2, 1.25, 0.38], [99, 1.25, 0.38]]
D6 = d["n06"] + 3.2
toma("detenido", [(D6 * 0.3, "n06", (de["escrito"] - 2.6, de["prepara"]), 0), (D6 * 0.7, None, (de["prepara"], de["fin"] - 1.0), 0)],
     clip="detenido", lado="der", cap=["03 · CUIDADO", "Detiene lo que no se menciona", "Y le explica el motivo a quien lo mandó."], cam=zoom(0.32, D6))
escenas[-1]["subs"][0][1] = round(d["n06"] + 0.3, 2)
toma("foto", [(d["n07"] + 0.6, "n07", (pf["llega"] - 2.0, pf["oir"] + 2.0), 0), (d["app-ana"] + 0.8, "app-ana", (pf["oir"] + 2.0, pf["fin"] - 1.0), 1)],
     clip="persona-foto", ancho=600, lado="izq", cap=["04 · SU PANTALLA", "Un botón. Su recuerdo, con foto.", "Sin contraseña y sin menús."], cam=[[0, 1, 0.5], [d["n07"], 1, 0.5], [d["n07"] + 1.1, 1.22, 0.45], [99, 1.22, 0.45]])
D8 = d["n08"] + 1.7
# La pregunta de quien cuida se ve en pantalla pero no se oye: en esta toma sólo habla el narrador.
C8 = 1.4
toma("cuidado", [(C8, None, [cu["graba"] + 0.75, cu["graba"] + 0.75 + C8, 1], 0), (D8, "n08", (cu["respuesta"] - 0.8, cu["respuesta"] + 5.0), 0)],
     clip="cuidado", lado="der", cap=["05 · MEMORIA", "Contesta a quien la cuida", "Sólo con lo que la familia escribió."], cam=[[0, 1, 0.3], [C8, 1, 0.3], [C8 + 1.3, 1.25, 0.5], [99, 1.25, 0.5]])
# Deska: primero la tarea donde el agente dice qué vio en cada foto, luego el panel
# donde la familia contesta. Es Deska de verdad, con un agente de verdad.
E9, D9 = 1.2, d["n09"] + 1.9
toma("deska", [(E9, None, [0.2, 0.2 + E9, 1], 0), (D9, "n09", (1.6, dk["listas"] + 2.3), 0)],
     clip="deska", ancho=595, lado="izq", cap=["06 · DENTRO DE DESKA", "Un agente clasifica las fotos", "La familia confirma. Nada entra solo."], cam=[[0, 1, 0.5], [E9, 1, 0.5], [E9 + 1.2, 1.12, 0.5], [99, 1.12, 0.5]])
toma("agentes", [(d["n10"] + 2.2, "n10", None, 0)], tipo="agentes", cambio=0.3)
# Sin rótulo final propio: del cierre de los agentes se pasa directo al de Frontera42, para que no parezca que el video ya acabó.
toma("cierre", [(3.0, None, None, 0)], tipo="video", clip="cierre")

# La cámara se acerca más de lo que pide cada toma: la pantalla tiene que leerse,
# para que se vea que es el producto funcionando y no un dibujo.
ACERCA = 1.8
for e in escenas:
    if e.get("cam"):
        e["cam"] = [[c0, round(1 + (z - 1) * ACERCA, 3), fy] for c0, z, fy in e["cam"]]

ts = "// generado por armar.py: no se edita a mano\nexport type Escena = { id: string; dur: number; tipo?: string; clip?: string; ancho?: number; lado?: string; cap?: string[]; cam?: number[][]; chips?: (number | string)[][]; tramos?: number[][]; subs?: (number | string)[][]; cambio?: number; sub?: string; grande?: string; pie?: string };\nexport const ESCENAS: Escena[] = " + json.dumps(escenas, ensure_ascii=False, indent=1) + ";\n"
(D / "remotion" / "mcTiempos.ts").write_text(ts)
(D / "audio.json").write_text(json.dumps({"total": round(t, 2), "voces": audio, "cierre": round(t - 3.0, 2)}, indent=1))
print(f"total {t:.1f} s", "· PASA de 2 minutos" if t > TOPE else "", "\n" + "\n".join(f"  {e['id']:11s} {e['dur']:5.1f}" for e in escenas))
sys.exit(1 if t > TOPE else 0)
