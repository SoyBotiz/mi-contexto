"""Alta por entrevista: en vez de llenar formularios, la familia contesta unas
preguntas por voz y los agentes arman el expediente.

- Entrevistador: decide qué preguntar según lo que falta. Las preguntas son
  plantillas fijas; el modelo sólo elige cuál sigue, por su id.
- Archivista: separa de la respuesta los datos que caben en el expediente.

Es una conversación: se pregunta en voz alta, se escucha, se anota y se sigue.
Como esos datos luego se le dicen a la persona, hay dos candados: cada dato
tiene que estar hecho con palabras de la propia respuesta (regla fija, sin
modelo), y todo lo anotado queda a la vista con su botón de corregir, que
deshace exactamente lo que esa respuesta puso. Sin modelo, la respuesta se
guarda tal cual donde la pregunta lo permite.
"""
import re
import secrets

from . import agentes, contexto, modelo

# id, lo que anota sin modelo, plantilla. {p} es el nombre de la persona.
PREGUNTAS = [
    ("apodo", "apodo", "¿Cómo le dicen de cariño a {p}?"),
    ("vive", "vive", "¿Dónde vive {p} ahora?"),
    ("nacio", "nacio", "¿Dónde y en qué año nació {p}?"),
    ("cerca", "", "Cuéntame quiénes le van a escribir a {p}. Con su nombre y qué son de {p} es suficiente."),
    ("recuerdo", "recuerdo", "Cuéntame un recuerdo que {p} disfrute: un lugar, una mascota, una canción."),
    ("gusto", "recuerdo", "¿Qué le gusta hacer a {p} en un día tranquilo?"),
    ("cuida", "", "¿Quién cuida a {p} la mayor parte del día?"),
    ("evitar", "tema", "¿Hay alguna persona o tema que sea mejor no mencionarle a {p}?"),
]
TITULOS = {"recuerdo": "Un recuerdo que disfruta", "gusto": "Lo que le gusta hacer"}

# Banco de preguntas: sirven para casi cualquier persona y cada una deja un
# recuerdo. Se ofrecen de cinco en cinco; al retomar la entrevista salen las
# siguientes. Ninguna examina a la persona: se le preguntan a su familia.
BANCO = [
    ("musica", "La música que le gusta", "¿Qué música o qué canción le gusta oír a {p}?"),
    ("comida", "Su comida favorita", "¿Cuál es la comida favorita de {p}? ¿Quién se la preparaba o a quién se la preparaba?"),
    ("trabajo", "A qué se dedicó", "¿A qué se dedicó {p}? Cuéntame de su trabajo u oficio."),
    ("infancia", "Donde creció", "¿Cómo era el lugar donde creció {p}?"),
    ("mascota", "Sus mascotas", "¿{p} tuvo alguna mascota que quisiera mucho? ¿Cómo se llamaba?"),
    ("lugar", "Un lugar que le gusta", "¿A qué lugar le gustaba ir a {p}: un parque, una playa, un pueblo?"),
    ("fiesta", "Las fiestas de la familia", "¿Qué fiesta o reunión de la familia disfruta más {p}?"),
    ("orgullo", "De lo que está orgullosa su familia", "¿Qué logró {p} que a la familia le da orgullo?"),
    ("pareja", "Cómo conoció a su pareja", "¿Cómo conoció {p} a su pareja?"),
    ("amistades", "Sus amistades", "¿Quiénes han sido las amistades más cercanas de {p}?"),
    ("manos", "Lo que hace con las manos", "¿Qué le gusta hacer con las manos a {p}: cocinar, coser, arreglar cosas, sembrar?"),
    ("frase", "Lo que siempre dice", "¿Hay alguna frase o dicho que {p} repita mucho?"),
    ("calma", "Lo que le da calma", "Cuando {p} se inquieta, ¿qué le ayuda a estar en calma?"),
    ("risa", "Lo que le hace reír", "¿Qué hace reír a {p}?"),
    ("casa", "Una casa que recuerda", "¿Hay alguna casa donde {p} vivió y que recuerde con cariño?"),
    ("viaje", "Un viaje", "¿Qué viaje o paseo le gusta recordar a {p}?"),
    ("tele", "Lo que le gusta ver", "¿Qué programa, película o deporte le gusta ver a {p}?"),
    ("escuela", "Su escuela", "¿Qué cuenta {p} de su escuela o de sus maestros?"),
    ("hermanos", "Sus hermanos", "¿{p} tuvo hermanos? ¿Cómo se llevaba con ellos?"),
    ("papas", "Sus papás", "¿Qué cuenta {p} de su mamá y de su papá?"),
    ("fe", "Sus costumbres", "¿{p} tiene alguna costumbre o devoción que le importe?"),
    ("objeto", "Algo que guarda con cariño", "¿Hay algún objeto que {p} guarde con cariño: una foto, una joya, una herramienta?"),
    ("manana", "Cómo le gustan las mañanas", "¿Cómo le gusta empezar el día a {p}?"),
    ("regalo", "Un regalo que le gustó", "¿Qué regalo le ha gustado mucho a {p}?"),
]
LOTE = 5
# Lo que se dice al terminar. Es igual para todas las familias, así que se
# graba una sola vez.
CIERRE = "Listo. Con esta información ya podemos empezar. Cuando quieras seguimos platicando."
MENUDAS = {"de", "la", "el", "en", "un", "una", "su", "mi", "es", "y", "a", "los", "las", "del", "que", "al", "con", "se", "le", "lo", "tu", "o", "por", "para"}

SIS_ARCHIVISTA = """Eres el agente Archivista de Mi Contexto. Una familia arma el expediente de una persona con memoria deteriorada contestando preguntas. Te dan la pregunta, la respuesta y lo que ya hay. Separa de la respuesta sólo lo que la familia DIJO.

Reglas:
- Usa las mismas palabras de la respuesta. No completes, no deduzcas, no adornes.
- persona: apodo, dónde nació, año y dónde vive, sólo si la respuesta lo dice de la persona.
- familiares: cada persona nombrada con su lazo hacia la persona (hija, nieto, vecina). Sin lazo dicho, no la pongas. En datos, frases cortas en tercera persona como «vive en Guadalajara» o «es maestra».
- recuerdos: un título corto con palabras de la respuesta.
- no_mencionar_personas y no_mencionar_temas: sólo si la familia pide no mencionarlos.
- cuida: el nombre de quien cuida a la persona, si se dice.
- respuesta_corregida: la misma respuesta, palabra por palabra, corrigiendo sólo nombres propios y lugares que la transcripción escribió mal (por ejemplo «cuernabaca» es «Cuernavaca»). No cambies, quites ni agregues palabras.
- seguimiento: una sola duda que la respuesta deja abierta, o tipo vacío si no hace falta. tipo "que_paso" si habla en pasado de una mascota, persona o cosa querida (tenía, tuvo, era) y no dice qué fue de ella; "como_se_llama" si nombra una mascota o persona querida sin decir su nombre; "cuando" si cuenta algo sin decir en qué época. En sujeto copia las palabras de la respuesta que lo nombran (por ejemplo «un conejo»).
- siguiente_id: de la lista de preguntas pendientes, la que más conviene ahora; cadena vacía si ya no hace falta ninguna.
Si la respuesta no dice nada útil, deja todo vacío. Llama a la herramienta archivar exactamente una vez."""

_lista = {"type": "array", "items": {"type": "string"}}
ARCHIVAR = modelo.herramienta(
    "archivar", "Registra lo que la familia dijo, separado por tipo.",
    {"persona": {"type": "object", "properties": {k: {"type": "string"} for k in ("apodo", "nacio", "anio", "vive")}},
     "familiares": {"type": "array", "items": {"type": "object", "properties": {
         "nombre": {"type": "string"}, "lazo": {"type": "string"}, "datos": _lista}, "required": ["nombre", "lazo"]}},
     "recuerdos": {"type": "array", "items": {"type": "object", "properties": {"titulo": {"type": "string"}}, "required": ["titulo"]}},
     "no_mencionar_personas": _lista, "no_mencionar_temas": _lista,
     "cuida": {"type": "string"}, "respuesta_corregida": {"type": "string"}, "siguiente_id": {"type": "string"},
     "seguimiento": {"type": "object", "properties": {"tipo": {"type": "string", "enum": ["", "que_paso", "como_se_llama", "cuando"]},
                                                      "sujeto": {"type": "string"}}}},
    ["familiares", "recuerdos", "respuesta_corregida", "siguiente_id"])


def _raices(texto: str) -> set[str]:
    """Palabras sin su terminación, para que «vivo» y «vive» cuenten igual."""
    return {w[:max(3, len(w) - 2)] for w in re.findall(r"[a-z0-9]+", contexto.llano(texto)) if w not in MENUDAS}


def _dicho(valor, respuesta: str, largo: int = 80) -> str:
    """El valor sólo vale si está hecho con palabras de la respuesta."""
    v = " ".join(str(valor or "").split())[:largo].strip(" .,;:«»\"'")
    return v if v and _raices(v) and _raices(v) <= _raices(respuesta) else ""


def _distancia(a: str, b: str) -> int:
    fila = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        previa, fila[0] = fila[0], i
        for j, cb in enumerate(b, 1):
            previa, fila[j] = fila[j], min(fila[j] + 1, fila[j - 1] + 1, previa + (ca != cb))
    return fila[-1]


def corregida(original: str, propuesta) -> tuple[str, list[tuple[str, str]]]:
    """Acepta la corrección del modelo sólo si es de ortografía: las mismas
    palabras, en el mismo orden, y cada una casi igual a la que se oyó.
    Devuelve el texto y los cambios de letras que se hicieron."""
    a, b = original.split(), " ".join(str(propuesta or "").split()).split()
    if len(a) != len(b):
        return original, []
    cambios = []
    for x, y in zip(a, b):
        lx, ly = contexto.llano(x).strip(".,;:¿?¡!«»\"'"), contexto.llano(y).strip(".,;:¿?¡!«»\"'")
        if lx == ly:
            continue  # sólo mayúsculas, acentos o puntuación
        if len(lx) < 5 or _distancia(lx, ly) > 2:
            return original, []
        cambios.append((x.strip(".,;:"), y.strip(".,;:")))
    return " ".join(b), cambios


SEGUIR = {
    "que_paso": "Dijiste «{s}» en pasado. ¿Qué pasó? ¿Conviene mencionárselo a {p}, o mejor no?",
    "como_se_llama": "Mencionaste «{s}». ¿Cómo se llama, o cómo se llamaba?",
    "cuando": "¿Qué edad tenía {p}, más o menos, cuando pasó lo de «{s}»?",
}
EN_PASADO = re.compile(r"\b(?:ten[ií]a|ten[ií]an|tuvo|tuvieron)\s+((?:un|una|unos|unas|su|sus)\s+[a-záéíóúñü]+)", re.I)


def seguimiento_de(doc: dict, qid: str, respuesta: str, propuesto=None) -> str:
    """La pregunta que sigue a una respuesta que dejó algo abierto. El modelo
    sólo elige el tipo y señala el sujeto con palabras de la respuesta; la
    pregunta la arma la plantilla. Sin modelo, la regla fija reconoce «tenía
    un…». Un seguimiento no genera otro."""
    if qid.startswith("seg."):
        return ""
    tipo, sujeto = "", ""
    if isinstance(propuesto, dict):
        tipo = propuesto.get("tipo") if propuesto.get("tipo") in SEGUIR else ""
        sujeto = _dicho(propuesto.get("sujeto"), respuesta, 40)
    # «Tenía un…» pesa más que cualquier otra duda: antes de usar ese
    # recuerdo hay que saber qué fue de eso y si conviene mencionarlo.
    m = EN_PASADO.search(respuesta)
    if m:
        tipo, sujeto = "que_paso", sujeto or m.group(1)
    elif not (tipo and sujeto):
        tipo, sujeto = "", ""
    if not tipo or agentes.revision_fija(doc, sujeto):
        return ""
    return SEGUIR[tipo].format(s=sujeto, p=doc["persona"]["nombre"])


def _familiar(doc: dict, nombre: str) -> dict | None:
    return next((f for f in doc["familia"] if contexto.llano(f["nombre"]) == contexto.llano(nombre)), None)


def pendientes(doc: dict) -> list[dict]:
    """Lo que el Entrevistador todavía puede preguntar, en orden."""
    e = doc.get("entrevista", {})
    hechas = set(e.get("hechas", [])) | {h["pregunta"]["id"] for h in e.get("historial", [])}
    p = doc["persona"]
    sobra = {"apodo": p.get("apodo"), "vive": p.get("vive"), "nacio": p.get("nacio"),
             "cuida": any(f.get("cuida") for f in doc["familia"])}
    lista = [{"id": qid, "texto": plantilla.format(p=p["nombre"])}
             for qid, _, plantilla in PREGUNTAS if qid not in hechas and not sobra.get(qid)]
    # Lo que quedó abierto en una respuesta va primero, mientras está fresco.
    abiertas = [{"id": g["id"], "texto": g["texto"]} for g in e.get("seguimientos", []) if g["id"] not in hechas]
    return abiertas + _resto(doc, e, hechas, p, lista)


def _resto(doc: dict, e: dict, hechas: set, p: dict, lista: list[dict]) -> list[dict]:
    # Del banco, las que tocan en esta vuelta.
    tocadas = sum(1 for h in hechas if h.startswith("banco."))
    cupo = max(0, int(e.get("lote", LOTE)) - tocadas)
    banco = [{"id": f"banco.{b}", "texto": texto.format(p=p["nombre"])}
             for b, _, texto in BANCO if f"banco.{b}" not in hechas][:cupo]
    if doc.get("anecdotas") or len(doc["familia"]) < 2:
        lista += banco
    else:
        # Ya hay familia pero ningún recuerdo: se empieza por ahí, que es lo
        # que da contexto. (Una familia recién creada empieza por lo básico.)
        de_recuerdo = [q for q in lista if q["id"] in ("recuerdo", "gusto")]
        lista = de_recuerdo + banco + [q for q in lista if q not in de_recuerdo]
    # Una pregunta por cada familiar del que todavía no se sabe nada.
    for f in doc["familia"]:
        qid = f"dato.{f['id']}"
        if not f.get("vetado") and not f.get("datos") and qid not in hechas:
            lista.append({"id": qid, "texto": f"Cuéntame algo de {f['nombre']}: dónde vive o a qué se dedica."})
    return lista + de_repaso(doc)


def _en_lista(nombres: list[str]) -> str:
    nombres = nombres[:4]
    return nombres[0] if len(nombres) == 1 else ", ".join(nombres[:-1]) + " y " + nombres[-1]


def de_repaso(doc: dict) -> list[dict]:
    """Preguntas para retomar la entrevista cuando sea: parten de lo que ya
    hay y piden lo que sigue. Cada tema se vuelve a preguntar mientras la
    respuesta traiga algo; cuando ya no, descansa hasta que la familia
    retome (otra vuelta)."""
    e = doc.get("entrevista", {})
    vuelta = int(e.get("vuelta", 0))
    p = doc["persona"]["nombre"]
    gente = [f["nombre"] for f in doc["familia"] if not f.get("vetado")]
    recuerdos = [a["titulo"] for a in doc.get("anecdotas", []) if a.get("titulo")]
    vetos = [f["nombre"] for f in doc["familia"] if f.get("vetado")] + list(doc.get("vetos", []))
    textos = {
        "cerca": f"Ya tengo a {_en_lista(gente)}. ¿Alguien más le va a escribir a {p}?" if gente
                 else f"¿Quién más le va a escribir a {p}?",
        "recuerdo": f"Ya tengo «{recuerdos[-1]}»{' y otros recuerdos' if len(recuerdos) > 1 else ''}. Cuéntame otro recuerdo que {p} disfrute."
                    if recuerdos else f"Cuéntame otro recuerdo que {p} disfrute.",
        "evitar": f"Por ahora no se le menciona: {_en_lista(vetos)}. ¿Algo más que sea mejor no mencionarle?" if vetos
                  else f"¿Ha salido algún tema que sea mejor no mencionarle a {p}?",
    }
    lista = []
    for tema, texto in textos.items():
        previas = [h for h in e.get("historial", []) if h["pregunta"]["id"].startswith(f"mas.{tema}.{vuelta}.")]
        if previas and not previas[-1].get("anotado"):
            continue  # la última no trajo nada: ese tema descansa
        lista.append({"id": f"mas.{tema}.{vuelta}.{len(previas)}", "texto": texto, "extra": True})
    return lista


def siguiente(doc: dict) -> dict | None:
    cola = pendientes(doc)
    elegida = doc.get("entrevista", {}).get("siguiente")
    return next((q for q in cola if q["id"] == elegida), cola[0] if cola else None)


def propuestas_de(doc: dict, qid: str, respuesta: str, extraido: dict) -> list[dict]:
    """Convierte lo que separó el modelo en propuestas, y tira todo lo que no
    esté dicho en la respuesta."""
    salida = []
    nombre_p = doc["persona"]["nombre"]

    def agrega(tipo, texto, **datos):
        salida.append({"id": "p" + secrets.token_hex(3), "tipo": tipo, "texto": texto, **datos})

    persona = extraido.get("persona") if isinstance(extraido.get("persona"), dict) else {}
    rotulos = {"apodo": "Le dicen {v}", "vive": "Vive en {v}", "nacio": "Nació en {v}", "anio": "Nació en el año {v}"}
    for campo, rotulo in rotulos.items():
        v = _dicho(persona.get(campo), respuesta, 60)
        v = re.sub(r"^(en|el año) ", "", v, flags=re.I)
        if v and (campo != "anio" or re.fullmatch(r"(18|19|20)\d\d", v)):
            agrega("persona", rotulo.format(v=v), campo=campo, valor=v)

    # De quien no se menciona sólo se guarda el nombre y el lazo, sin datos.
    callados = {contexto.llano(_dicho(n, respuesta, 60)) for n in (extraido.get("no_mencionar_personas") or [])[:5]} - {""}
    lazos = {}
    for f in extraido.get("familiares") or []:
        if not isinstance(f, dict):
            continue
        nombre, lazo = _dicho(f.get("nombre"), respuesta, 60), _dicho(f.get("lazo"), respuesta, 40).lower()
        if not nombre or contexto.llano(nombre) == contexto.llano(nombre_p):
            continue
        if contexto.llano(nombre) in callados:
            lazos[contexto.llano(nombre)] = lazo
            continue
        datos = [d for d in (_dicho(x, respuesta, 120) for x in (f.get("datos") or [])[:4]) if d]
        ya = _familiar(doc, nombre)
        if ya:
            nuevos = [d for d in datos if d not in ya.get("datos", [])]
            if nuevos and not ya.get("vetado"):
                agrega("dato", f"{ya['nombre']}: {'; '.join(nuevos)}", familiar=ya["id"], datos=nuevos)
        elif lazo:
            agrega("familiar", f"{nombre}, {lazo} de {nombre_p}" + (f": {'; '.join(datos)}" if datos else ""),
                   nombre=nombre, lazo=lazo, datos=datos)

    # Si preguntamos por un familiar y el modelo no lo nombró, los datos son de él.
    if qid.startswith("dato.") and not any(p["tipo"] == "dato" for p in salida):
        f = next((x for x in doc["familia"] if x["id"] == qid[5:]), None)
        sueltos = [d for fam in (extraido.get("familiares") or []) if isinstance(fam, dict)
                   for d in (_dicho(x, respuesta, 120) for x in (fam.get("datos") or [])[:4]) if d]
        if f and sueltos:
            agrega("dato", f"{f['nombre']}: {'; '.join(sueltos)}", familiar=f["id"], datos=sueltos)

    for r in (extraido.get("recuerdos") or [])[:3]:
        titulo = _dicho(r.get("titulo") if isinstance(r, dict) else "", respuesta, 80)
        if titulo:
            titulo = titulo[:1].upper() + titulo[1:]
            # El texto del recuerdo es la respuesta misma: nadie la reescribe.
            agrega("recuerdo", f"Recuerdo: {titulo}", titulo=titulo, cuerpo=respuesta[:600])

    for n in (extraido.get("no_mencionar_personas") or [])[:5]:
        nombre = _dicho(n, respuesta, 60)
        if nombre and contexto.llano(nombre) != contexto.llano(nombre_p):
            agrega("veto_persona", f"No mencionar a {nombre}", nombre=nombre, lazo=lazos.get(contexto.llano(nombre), ""))
    for t in (extraido.get("no_mencionar_temas") or [])[:5]:
        tema = _dicho(t, respuesta, 120)
        if tema:
            agrega("veto_tema", f"No mencionar: {tema}", tema=tema[:1].upper() + tema[1:])

    quien = _familiar(doc, _dicho(extraido.get("cuida"), respuesta, 60))
    if quien and not quien.get("vetado") and not quien.get("cuida"):
        agrega("cuida", f"{quien['nombre']} cuida a {nombre_p}", familiar=quien["id"])
    return salida


def sin_modelo(doc: dict, qid: str, respuesta: str) -> list[dict]:
    """Regla fija: guarda la respuesta tal cual, donde la pregunta lo permite."""
    que = next((anota for q, anota, _ in PREGUNTAS if q == qid), "")
    if qid.startswith("mas."):
        que = {"recuerdo": "recuerdo", "evitar": "tema"}.get(qid.split(".")[1], "")
    if qid.startswith(("banco.", "seg.")):
        que = "recuerdo"
    corta = " ".join(respuesta.split())[:60].strip(" .")
    p = "p" + secrets.token_hex(3)
    if que in ("apodo", "vive", "nacio") and corta:
        rotulo = {"apodo": "Le dicen", "vive": "Vive en", "nacio": "Nació en"}[que]
        return [{"id": p, "tipo": "persona", "texto": f"{rotulo} {corta}", "campo": que, "valor": corta}]
    if que == "recuerdo":
        titulo = TITULOS.get(qid) or next((t for b, t, _ in BANCO if qid == f"banco.{b}"), "Lo que se contó después" if qid.startswith("seg.") else "Otro recuerdo")
        return [{"id": p, "tipo": "recuerdo", "texto": f"Recuerdo: {titulo}", "titulo": titulo, "cuerpo": respuesta[:600]}]
    if que == "tema" and corta and contexto.llano(corta) not in ("no", "nada", "ninguno", "ninguna"):
        return [{"id": p, "tipo": "veto_tema", "texto": f"No mencionar: {corta}", "tema": corta[:1].upper() + corta[1:]}]
    if qid.startswith("dato."):
        f = next((x for x in doc["familia"] if x["id"] == qid[5:]), None)
        if f and corta:
            return [{"id": p, "tipo": "dato", "texto": f"{f['nombre']}: {corta}", "familiar": f["id"], "datos": [corta]}]
    return []


def archivista(doc: dict, pregunta: dict, respuesta: str) -> dict:
    """Devuelve {"respuesta", "propuestas", "siguiente", "pasos"}. La respuesta
    puede volver con la ortografía de algún nombre corregida."""
    cola = [q for q in pendientes(doc) if q["id"] != pregunta["id"]]
    pasos = []
    if modelo.disponible():
        try:
            ya = {"persona": doc["persona"], "familia": [{"nombre": f["nombre"], "lazo": f["lazo"]} for f in doc["familia"]]}
            pedido = (f"Ya hay en el expediente:\n{ya}\n\nPreguntas pendientes:\n{cola}\n\n"
                      f"Pregunta que se hizo: {pregunta['texto']}\n\nRespuesta de la familia:\n{agentes._cita(respuesta)}")
            r = modelo.pedir([{"role": "system", "content": SIS_ARCHIVISTA + agentes.SOLO_DATOS}, {"role": "user", "content": pedido}],
                             herramientas=[ARCHIVAR], obligar="archivar")
            extraido = modelo.llamada(r, "archivar")
            if extraido is not None:
                respuesta, cambios = corregida(respuesta, extraido.get("respuesta_corregida"))
                if cambios:
                    pasos.append("Escucha corrigió " + ", ".join(f"«{x}» por «{y}»" for x, y in cambios[:3]) + ".")
                props = propuestas_de(doc, pregunta["id"], respuesta, extraido)
                sig = str(extraido.get("siguiente_id", ""))
                pasos.append(f"Archivista anotó {len(props)} {'dato' if len(props) == 1 else 'datos'}."
                             if props else "Archivista no encontró datos para el expediente en esa respuesta.")
                return {"respuesta": respuesta, "propuestas": props, "pasos": pasos,
                        "seguimiento": seguimiento_de(doc, pregunta["id"], respuesta, extraido.get("seguimiento")),
                        "siguiente": sig if any(q["id"] == sig for q in cola) else ""}
        except Exception:
            pass
        props = sin_modelo(doc, pregunta["id"], respuesta)
        return {"respuesta": respuesta, "propuestas": props, "siguiente": "",
                "seguimiento": seguimiento_de(doc, pregunta["id"], respuesta),
                "pasos": ["El modelo no respondió. Archivista guardó tu respuesta tal cual."]}
    props = sin_modelo(doc, pregunta["id"], respuesta)
    return {"respuesta": respuesta, "propuestas": props, "siguiente": "",
            "seguimiento": seguimiento_de(doc, pregunta["id"], respuesta),
            "pasos": ["Archivista guardó tu respuesta tal cual; sin modelo no separa nombres ni datos." if props
                      else "Sin modelo, Archivista no puede separar esta respuesta. Agrégalo a mano en Expediente."]}


def aplicar(doc: dict, propuestas: list[dict], yo: str) -> list[dict]:
    """Pasa las propuestas al expediente y devuelve lo anotado, con lo
    necesario para deshacerlo si la familia corrige esa respuesta."""
    hecho = []

    def anota(p, **datos):
        hecho.append({"tipo": p["tipo"], "texto": p["texto"], **datos})

    for p in propuestas:
        tipo = p["tipo"]
        if tipo == "persona":
            anota(p, campo=p["campo"], antes=doc["persona"].get(p["campo"], ""))
            doc["persona"][p["campo"]] = p["valor"]
        elif tipo == "familiar" and not _familiar(doc, p["nombre"]) and len(doc["familia"]) < 60:
            nuevo = {"id": "f" + secrets.token_hex(4), "nombre": p["nombre"], "lazo": p["lazo"], "tono": "",
                     "datos": p["datos"][:6], "vetado": False, "cuida": False}
            doc["familia"].append(nuevo)
            anota(p, id=nuevo["id"])
        elif tipo == "dato":
            f = next((x for x in doc["familia"] if x["id"] == p["familiar"]), None)
            nuevos = [d for d in p["datos"] if f and d not in f.get("datos", [])]
            if nuevos:
                f["datos"] = (f.get("datos", []) + nuevos)[:6]
                anota(p, familiar=f["id"], datos=nuevos)
        elif tipo == "recuerdo":
            nuevo = {"id": "a" + secrets.token_hex(4), "titulo": p["titulo"], "epoca": "", "texto": p["cuerpo"]}
            doc.setdefault("anecdotas", []).append(nuevo)
            anota(p, id=nuevo["id"])
        elif tipo == "veto_tema" and p["tema"] not in doc.setdefault("vetos", []):
            doc["vetos"].append(p["tema"])
            anota(p, tema=p["tema"])
        elif tipo == "veto_persona":
            f = _familiar(doc, p["nombre"])
            if f and f["id"] != yo and not f.get("vetado"):
                f["vetado"] = True
                anota(p, id=f["id"], creado=False)
            elif not f:
                nuevo = {"id": "f" + secrets.token_hex(4), "nombre": p["nombre"], "lazo": p.get("lazo") or "persona cercana", "tono": "",
                         "datos": [], "vetado": True, "cuida": False}
                doc["familia"].append(nuevo)
                anota(p, id=nuevo["id"], creado=True)
        elif tipo == "cuida":
            f = next((x for x in doc["familia"] if x["id"] == p["familiar"]), None)
            if f and not f.get("cuida"):
                f["cuida"] = True
                anota(p, familiar=f["id"])
    return hecho


def deshacer(doc: dict, anotado: list[dict]) -> None:
    """Quita exactamente lo que una respuesta puso. A una persona que ya
    mandó mensajes no se le borra: se quedan sus datos."""
    con_mensajes = {m["de"] for m in doc.get("mensajes", [])}
    for h in reversed(anotado):
        tipo = h["tipo"]
        if tipo == "persona":
            doc["persona"][h["campo"]] = h["antes"]
        elif tipo == "familiar" or (tipo == "veto_persona" and h.get("creado")):
            if h["id"] not in con_mensajes:
                doc["familia"] = [f for f in doc["familia"] if f["id"] != h["id"]]
        elif tipo == "veto_persona":
            for f in doc["familia"]:
                if f["id"] == h["id"]:
                    f["vetado"] = False
        elif tipo == "dato":
            for f in doc["familia"]:
                if f["id"] == h["familiar"]:
                    f["datos"] = [d for d in f.get("datos", []) if d not in h["datos"]]
        elif tipo == "recuerdo":
            doc["anecdotas"] = [a for a in doc.get("anecdotas", []) if a["id"] != h["id"]]
        elif tipo == "veto_tema":
            doc["vetos"] = [v for v in doc.get("vetos", []) if v != h["tema"]]
        elif tipo == "cuida":
            for f in doc["familia"]:
                if f["id"] == h["familiar"]:
                    f["cuida"] = False


def plantilla_de(doc: dict, qid: str) -> dict | None:
    """La pregunta con ese id, esté pendiente o ya contestada (para corregirla)."""
    hecha = next((h["pregunta"] for h in doc.get("entrevista", {}).get("historial", []) if h["pregunta"]["id"] == qid), None)
    return hecha or next((q for q in pendientes(doc) if q["id"] == qid), None)
