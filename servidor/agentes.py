"""Los agentes que preparan un mensaje antes de que llegue a la persona.

    Escucha  → transcribe la nota de voz y juzga su propio resultado
    Contexto → decide qué dato del expediente hace falta (elige, no redacta)
    Cuidado  → revisa y puede devolver el trabajo o avisar a la familia
    Voz      → graba el contexto

Cada agente deja un paso escrito en el mensaje, en cuanto termina, para que la
familia vea en vivo quién hizo qué. Si el modelo no responde, Contexto cae a
la regla fija de contexto.py y lo dice en su paso.
"""
import re

from . import contexto as regla
from . import escucha, modelo, voz

CONFIANZA_MINIMA = 0.55
VUELTAS_MAXIMAS = 2

SIS_CONTEXTO = """Eres el agente Contexto de Mi Contexto. Una persona con memoria deteriorada va a recibir un mensaje de voz de alguien cercano. Antes de oírlo se le dice quién se lo manda. Tu trabajo es decidir si necesita UN dato más para entender el mensaje, y cuál.

Reglas:
- No escribes frases. Sólo eliges, por su id, entre lo que hay en el expediente.
- Elige a lo mucho una cosa: una persona que el mensaje menciona (para decirle quién es) o un dato de quien manda el mensaje.
- Prefiere a la persona mencionada cuando el mensaje no se entiende sin saber quién es.
- Si el mensaje menciona a alguien por apodo o por su lazo («mi hermano», «el niño»), identifícalo sólo si en el expediente hay una única opción razonable.
- Si en el audio también habla o saluda otra persona del expediente (se nota porque se presenta, la presentan o cambia quién habla: «aquí está Leo, salúdala», «hola abue, soy Leo»), elígela como mencion_id y marca tambien_habla. Sólo si el texto lo deja claro: las voces no se distinguen por su sonido.
- Si eliges un dato de quien manda el mensaje, que sea el que más tenga que ver con lo que dice.
- Si nada ayuda, no elijas nada.
- Usa sólo ids que aparezcan en el expediente. Nunca inventes.
Llama a la herramienta elegir_contexto exactamente una vez. El motivo es una frase corta en español, para la familia."""

SIS_CUIDADO = """Eres el agente Cuidado de Mi Contexto. Revisas, antes de que llegue a una persona con memoria deteriorada, el contexto que se le va a decir y el mensaje de su familiar.

La familia marcó personas y temas que NO se mencionan. Decide una de tres cosas:
- aprobar: el contexto es corto, sólo usa datos del expediente y no toca nada vetado; el mensaje tampoco.
- devolver: el contexto toca a una persona o tema vetado, o afirma algo que no está en el expediente. Di qué hay que quitar.
- avisar: el contexto está bien, pero el MENSAJE del familiar toca a una persona o tema vetado. Tú no puedes cambiar el audio; la familia debe revisarlo antes de enviarlo.

Sé estricto con lo vetado y no inventes problemas: un saludo normal se aprueba.
Llama a la herramienta dictamen exactamente una vez. El motivo es una frase corta en español, dirigida a la familia."""

ELEGIR = modelo.herramienta(
    "elegir_contexto", "Registra qué dato del expediente se le dirá a la persona, además de quién manda el mensaje.",
    {"mencion_id": {"type": "string", "description": "id de la persona mencionada en el mensaje que conviene presentar, o cadena vacía"},
     "tambien_habla": {"type": "boolean", "description": "verdadero si la persona de mencion_id también habla o saluda en el audio"},
     "dato_id": {"type": "string", "description": "id del dato de quien manda el mensaje, o cadena vacía"},
     "motivo": {"type": "string", "description": "por qué, en una frase corta"}},
    ["mencion_id", "dato_id", "motivo"])

DICTAMEN = modelo.herramienta(
    "dictamen", "Registra la decisión de Cuidado sobre este mensaje.",
    {"decision": {"type": "string", "enum": ["aprobar", "devolver", "avisar"]},
     "motivo": {"type": "string", "description": "una frase corta para la familia"}},
    ["decision", "motivo"])


def _expediente_para_contexto(doc: dict, de: str) -> dict:
    """Sólo lo permitido: las personas vetadas ni siquiera se le muestran al agente."""
    personas = []
    for f in doc["familia"]:
        if f.get("vetado"):
            continue
        personas.append({
            "id": f["id"], "nombre": f["nombre"], "lazo": f["lazo"],
            "datos": [{"id": f"{f['id']}.{i}", "texto": d} for i, d in enumerate(f.get("datos", []))],
        })
    return {"persona": doc["persona"].get("nombre"), "manda_el_mensaje": de, "personas": personas}


def _armar(doc: dict, de: str, mencion_id: str, dato_id: str, habla: bool = False) -> tuple[str, str]:
    """Convierte la elección en la frase. La plantilla es fija: el modelo no redacta."""
    quien = next(f for f in doc["familia"] if f["id"] == de)
    frase = f"Este mensaje te lo manda {quien['nombre']}, tu {quien['lazo']}."
    permitidos = {f["id"]: f for f in doc["familia"] if not f.get("vetado")}
    if mencion_id and mencion_id != de and mencion_id in permitidos:
        m = permitidos[mencion_id]
        if habla:
            # Varias voces en un mismo audio: se le dice quién más le habla.
            return f"{frase} También te habla {m['nombre']}, tu {m['lazo']}.", f"también habla {m['nombre']}, {m['lazo']}"
        return f"{frase} {m['nombre']} es tu {m['lazo']}.", f"{m['nombre']} es {m['lazo']}"
    coincide = re.fullmatch(rf"{re.escape(de)}\.(\d+)", dato_id or "")
    if coincide and int(coincide.group(1)) < len(quien.get("datos", [])):
        dato = quien["datos"][int(coincide.group(1))]
        return f"{frase} {quien['nombre']} {dato}.", dato
    return frase, "sólo quién lo manda"


def _nombra_vetado(doc: dict, frase: str) -> list[str]:
    llana = f" {regla.llano(frase)} "
    return [f["nombre"] for f in doc["familia"] if f.get("vetado") and f.get("nombre")
            and re.search(rf"[^a-z]{re.escape(regla.llano(f['nombre']))}[^a-z]", llana)]


def agente_escucha(audio: bytes | None, escrito: str, paso) -> tuple[str, bool]:
    """Devuelve (texto, hay_duda)."""
    if not audio:
        paso("Escucha", "hecho", "No hubo audio. Leyó el mensaje escrito.")
        return escrito, False
    primero = escucha.remota(audio) or escucha.local(audio)
    if not primero:
        if escrito:
            paso("Escucha", "aviso", "No pudo transcribir el audio. Usó el texto que escribiste.")
        else:
            paso("Escucha", "aviso", "No pudo transcribir el audio. El contexto se eligió sin saber qué dice.")
        return escrito, not escrito
    mejor = primero
    detalle = f"Transcribió {primero['seg']} s de audio en {primero['tardo']} s con {primero['motor']}."
    if primero["confianza"] < CONFIANZA_MINIMA or not primero["texto"]:
        # Duda de sí mismo: vuelve a oír con el otro motor y se queda con el mejor.
        segundo = escucha.local(audio) if primero["motor"] != "procesador" else escucha.remota(audio)
        if segundo and segundo["confianza"] > mejor["confianza"]:
            mejor = segundo
        detalle += f" Dudó del resultado (confianza {primero['confianza']}) y volvió a oírlo."
    duda = mejor["confianza"] < CONFIANZA_MINIMA or not mejor["texto"]
    if duda:
        paso("Escucha", "aviso", f"{detalle} Sigue sin estar seguro: revisa el texto antes de enviar.")
    else:
        paso("Escucha", "hecho", detalle)
    return mejor["texto"] or escrito, duda


def agente_contexto(doc: dict, de: str, texto: str, paso, correccion: str = "") -> str:
    if modelo.disponible() and texto.strip():
        try:
            pedido = (f"Expediente:\n{_expediente_para_contexto(doc, de)}\n\n"
                      f"Mensaje de {de}:\n«{texto}»")
            if correccion:
                pedido += f"\n\nCuidado devolvió tu elección anterior: {correccion}\nElige de nuevo."
            respuesta = modelo.pedir(
                [{"role": "system", "content": SIS_CONTEXTO}, {"role": "user", "content": pedido}],
                herramientas=[ELEGIR], obligar="elegir_contexto")
            eleccion = modelo.llamada(respuesta, "elegir_contexto")
            if eleccion is not None:
                frase, elegido = _armar(doc, de, eleccion.get("mencion_id", ""), eleccion.get("dato_id", ""),
                                        bool(eleccion.get("tambien_habla")))
                motivo = str(eleccion.get("motivo", "")).strip().rstrip(".")
                paso("Contexto", "hecho", f"Eligió del expediente: {elegido}." + (f" {motivo}." if motivo else ""))
                return frase
        except Exception:
            pass
        armado = regla.armar(doc, de, texto, False)
        paso("Contexto", "aviso", "El modelo no respondió. Eligió con la regla fija del expediente.")
        return armado["contexto"]
    armado = regla.armar(doc, de, texto, False)
    paso("Contexto", "hecho", armado["pasos"][1]["hecho"].replace("Eligió", "Eligió con la regla fija"))
    return armado["contexto"]


def agente_cuidado(doc: dict, texto: str, frase: str) -> tuple[str, str]:
    """Devuelve (decisión, motivo). Lo vetado por nombre se revisa siempre con
    regla fija, diga lo que diga el modelo."""
    en_contexto = _nombra_vetado(doc, frase)
    if en_contexto:
        return "devolver", f"El contexto nombra a {' y '.join(en_contexto)}, que no se menciona."
    en_mensaje = _nombra_vetado(doc, texto)
    if modelo.disponible() and texto.strip():
        try:
            vetados = [f"{f['nombre']} ({f['lazo']})" for f in doc["familia"] if f.get("vetado")]
            pedido = (f"Personas que no se mencionan: {vetados or 'ninguna'}\n"
                      f"Temas que no se mencionan: {doc.get('vetos') or 'ninguno'}\n\n"
                      f"Contexto que se le dirá: «{frase}»\n\nMensaje del familiar: «{texto}»")
            respuesta = modelo.pedir(
                [{"role": "system", "content": SIS_CUIDADO}, {"role": "user", "content": pedido}],
                herramientas=[DICTAMEN], obligar="dictamen")
            d = modelo.llamada(respuesta, "dictamen")
            if d and d.get("decision") in ("aprobar", "devolver", "avisar"):
                if d["decision"] == "aprobar" and en_mensaje:
                    return "avisar", f"El mensaje nombra a {' y '.join(en_mensaje)}, que la familia pidió no mencionar."
                return d["decision"], str(d.get("motivo", "")).strip()
        except Exception:
            pass
    if en_mensaje:
        return "avisar", f"El mensaje nombra a {' y '.join(en_mensaje)}, que la familia pidió no mencionar."
    return "aprobar", "No encontró personas ni temas que la familia pidió no mencionar."


def preparar(leer_doc, paso, de: str, escrito: str, audio: bytes | None) -> dict:
    """Corre a los cuatro agentes. `leer_doc()` da el expediente actual y
    `paso(agente, tipo, hecho)` guarda cada avance. Devuelve lo que falta
    guardar en el mensaje."""
    doc = leer_doc()
    texto, duda = agente_escucha(audio, escrito, paso)

    frase = agente_contexto(doc, de, texto, paso)
    alerta, motivo_alerta = False, ""
    for vuelta in range(VUELTAS_MAXIMAS + 1):
        decision, motivo = agente_cuidado(doc, texto, frase)
        if decision == "devolver" and vuelta < VUELTAS_MAXIMAS:
            paso("Cuidado", "veto", f"Devolvió el contexto: {motivo}")
            frase = agente_contexto(doc, de, texto, paso, correccion=motivo)
            continue
        if decision == "devolver":
            # No hubo acuerdo: se entrega lo mínimo seguro, sólo quién lo manda.
            frase, _ = _armar(doc, de, "", "")
            paso("Cuidado", "veto", "No aprobó ningún dato extra. El contexto dice sólo quién manda el mensaje.")
        elif decision == "avisar":
            alerta, motivo_alerta = True, motivo
            paso("Cuidado", "veto", f"{motivo} Revísalo antes de enviar.")
        else:
            paso("Cuidado", "hecho", motivo or "Aprobó el contexto.")
        break

    grabado = voz.decir(frase)
    if grabado:
        paso("Voz", "hecho", "Grabó el contexto en voz.")
    else:
        paso("Voz", "aviso", "No pudo grabar la voz. La pantalla usará la voz del aparato; el texto va escrito.")

    return {"texto": texto, "contexto": frase, "alerta": alerta or duda,
            "motivo_alerta": motivo_alerta or ("Revisa el texto: la transcripción no es segura." if duda else ""),
            "voz": grabado}
