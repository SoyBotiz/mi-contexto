"""El expediente como memoria abierta: un hecho por entrada, en un formato que
cualquier IA puede leer (JSON, o Markdown con encabezado, un archivo por hecho).

Reglas:
- sólo sale lo que la familia escribió; aquí no se redacta nada nuevo;
- de lo que «no se menciona» sale sólo el nombre o el tema, para que otra IA
  sepa qué callar, nunca el detalle;
- un hecho que nombra algo vetado no sale.
"""
import io
import json
import os
import re
import zipfile
from collections import Counter
from datetime import datetime, timedelta, timezone

from . import agentes, contexto

TIPOS = {"p": "persona", "f": "familiar", "a": "anecdota", "c": "contexto_corregido"}
INSTRUCCIONES = (
    "Usa sólo estos hechos; si algo no está aquí, di que no está. "
    "No menciones nada de la lista «no se menciona» ni preguntes por ello. "
    "No le preguntes a la persona si se acuerda de algo."
)


def hechos(doc: dict) -> list[dict]:
    marcas = doc.get("origenes", {})
    salida = []
    for hid, h in agentes.hechos_del_expediente(doc).items():
        marca = marcas.get(hid, {})
        salida.append({"id": hid, "tipo": TIPOS[hid[0]], "titulo": h["rotulo"], "texto": h["texto"],
                       "escribio": marca.get("quien", "familia"), "cuando": marca.get("cuando", "")})
    # Lo que la familia corrigió a mano en un contexto también es memoria.
    for c in doc.get("aprendido", []):
        salida.append({"id": f"c.{c['id']}", "tipo": "contexto_corregido", "titulo": "Contexto corregido por la familia",
                       "texto": c["texto"], "escribio": c.get("quien", "familia"), "cuando": c.get("cuando", "")})
    return [h for h in salida if not agentes.revision_fija(doc, f"{h['titulo']} {h['texto']}")]


def no_se_menciona(doc: dict) -> list[dict]:
    gente = [{"id": f"v.f.{f['id']}", "tipo": "persona", "texto": f["nombre"]}
             for f in doc["familia"] if f.get("vetado") and f.get("nombre")]
    temas = [{"id": f"v.t.{n}", "tipo": "tema", "texto": t} for n, t in enumerate(doc.get("vetos", []), 1)]
    return gente + temas


def pendientes(doc: dict) -> list[str]:
    """Preguntas de quien cuida que el expediente no pudo contestar."""
    vistas = []
    for q in doc.get("consultas", []):
        if q.get("estado") == "no_sabe" and q["pregunta"] not in vistas:
            vistas.append(q["pregunta"])
    return vistas[-20:]


ENVIADOS = ("pendiente", "escuchado", "respondio")
HUSO = timezone(timedelta(hours=float(os.environ.get("MC_HUSO", "-6"))))


def _local(iso: str) -> datetime | None:
    try:
        return datetime.fromisoformat(str(iso).replace("Z", "+00:00")).astimezone(HUSO)
    except ValueError:
        return None


def bitacora(doc: dict, ahora: datetime | None = None) -> dict:
    """Los últimos siete días en hechos contados: qué recibió, qué escuchó, qué
    respondió, quién no le ha escrito y de qué pregunta. Sin texto de mensajes,
    sin puntajes y sin nadie ni nada de lo que no se menciona."""
    ahora = (ahora or datetime.now(timezone.utc)).astimezone(HUSO)
    hoy = ahora.date()
    gente = {f["id"]: f for f in doc["familia"] if not f.get("vetado")}
    mensajes = [(m, _local(m.get("cuando"))) for m in doc.get("mensajes", [])
                if m.get("estado") in ENVIADOS and m.get("de") in gente]
    mensajes = [(m, t) for m, t in mensajes if t]
    dias = []
    for atras in range(6, -1, -1):
        dia = hoy - timedelta(days=atras)
        del_dia = [m for m, t in mensajes if t.date() == dia]
        dias.append({"dia": dia.isoformat(), "recibidos": len(del_dia),
                     "escuchados": sum(m["estado"] != "pendiente" for m in del_dia),
                     "respondidos": sum(m["estado"] == "respondio" for m in del_dia)})
    semana = [m for m, t in mensajes if (hoy - t.date()).days < 7]
    horas = [t.hour for t in (_local((m.get("respuesta") or {}).get("cuando")) for m in semana) if t]
    franja = "" if not horas else "por la mañana" if sum(h < 12 for h in horas) * 2 >= len(horas) else "por la tarde"
    ultimo = {}
    for m, t in mensajes:
        ultimo[m["de"]] = max(ultimo.get(m["de"], t), t)
    callados = [{"nombre": f["nombre"], "lazo": f.get("lazo", ""),
                 "dias": (hoy - ultimo[fid].date()).days if fid in ultimo else None} for fid, f in gente.items()]
    callados = sorted((x for x in callados if x["dias"] is None or x["dias"] >= 2),
                      key=lambda x: -(x["dias"] if x["dias"] is not None else 10 ** 6))
    consultas = [q for q in doc.get("consultas", []) if (t := _local(q.get("cuando"))) and (hoy - t.date()).days < 7]
    temas = Counter(fuente for q in consultas if q.get("estado") == "sabe" for fuente in q.get("fuentes", []))
    suma = lambda k: sum(d[k] for d in dias)  # noqa: E731
    return {"desde": dias[0]["dia"], "hasta": dias[-1]["dia"], "dias": dias,
            "recibidos": suma("recibidos"), "escuchados": suma("escuchados"), "respondidos": suma("respondidos"),
            "oyo_otra_vez": sum(int(m.get("veces") or 0) >= 2 for m in semana), "responde_mas": franja,
            "sin_escribir": callados[:8],
            "preguntas": {"total": len(consultas), "temas": [{"tema": t, "veces": n} for t, n in temas.most_common(5)],
                          "sin_respuesta": sum(q.get("estado") == "no_sabe" for q in consultas),
                          "no_se_menciona": sum(q.get("estado") == "vetado" for q in consultas)},
            "nota": "Sólo hechos contados. No es una evaluación ni un diagnóstico."}


def todo(doc: dict) -> dict:
    return {"formato": "mi-contexto/memoria/1", "persona": doc["persona"].get("nombre", ""),
            "instrucciones": INSTRUCCIONES, "hechos": hechos(doc),
            "no_se_menciona": no_se_menciona(doc), "sin_respuesta": pendientes(doc), "bitacora": bitacora(doc)}


def _archivo(h: dict) -> str:
    cabeza = "\n".join(f"{k}: {json.dumps(h[k], ensure_ascii=False)}" for k in ("id", "tipo", "titulo", "escribio", "cuando"))
    return f"---\n{cabeza}\n---\n\n{h['texto']}\n"


def _vetos_md(m: dict) -> str:
    lineas = [f"- {v['tipo']}: {v['texto']}" for v in m["no_se_menciona"]] or ["- (nada por ahora)"]
    return "\n".join(lineas)


def markdown(doc: dict) -> str:
    """Todo en un solo documento, para pegarlo o leerlo de una vez."""
    m = todo(doc)
    partes = [f"# Memoria de {m['persona']}", m["instrucciones"], "## No se menciona", _vetos_md(m), "## Hechos"]
    partes += [f"### {h['titulo']}\n`{h['id']}` · {h['tipo']} · escribió: {h['escribio']}\n\n{h['texto']}" for h in m["hechos"]]
    if m["sin_respuesta"]:
        partes += ["## Preguntas sin respuesta en el expediente", "\n".join(f"- {p}" for p in m["sin_respuesta"])]
    return "\n\n".join(partes) + "\n"


def paquete(doc: dict) -> bytes:
    """Un archivo por hecho más un índice, como guardan su memoria los agentes."""
    m = todo(doc)
    salida = io.BytesIO()
    with zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED) as z:
        indice = [f"# Memoria de {m['persona']}", "", m["instrucciones"], ""]
        indice += [f"- [{h['titulo']}](hechos/{h['id']}.md) — {h['tipo']}" for h in m["hechos"]]
        indice += ["", "Antes de hablar, lee [NO_SE_MENCIONA.md](NO_SE_MENCIONA.md).", ""]
        z.writestr("MEMORIA.md", "\n".join(indice))
        z.writestr("NO_SE_MENCIONA.md", f"# No se menciona\n\n{_vetos_md(m)}\n")
        for h in m["hechos"]:
            z.writestr(f"hechos/{h['id']}.md", _archivo(h))
    return salida.getvalue()


def _palabras(texto: str) -> set[str]:
    return {p[:6] for p in re.findall(r"[a-zñ]{4,}", contexto.llano(texto)) if p not in agentes.PALABRAS_VACIAS}


def _veto_cuidadoso(doc: dict, texto: str) -> str:
    """Para otras IA no hay un agente Cuidado que entienda rodeos, así que aquí la
    regla peca de cuidadosa: además de la regla fija, un tema se da por tocado si
    aparecen dos tercios de sus palabras de peso (por su raíz). Es la misma regla
    del panel de Deska."""
    motivo = agentes.revision_fija(doc, texto)
    if motivo:
        return motivo
    raices = lambda t: {p[:5] for p in re.findall(r"[a-zñ0-9]{4,}", contexto.llano(t))}
    dichas = raices(texto)
    for tema in doc.get("vetos", []):
        peso = raices(tema)
        if peso and len(peso & dichas) >= -(-len(peso) * 2 // 3):
            return f"Toca un tema que la familia pidió no mencionar: {tema[:1].lower() + tema[1:]}."
    return ""


def buscar(doc: dict, consulta: str) -> dict:
    """Búsqueda por palabras, sin modelo: no interpreta, sólo encuentra."""
    motivo = _veto_cuidadoso(doc, consulta)
    if motivo:
        return {"estado": "no_se_menciona", "hechos": [], "nota": "La familia pidió no hablar de eso."}
    persona = _palabras(doc["persona"].get("nombre", ""))
    pedido = _palabras(consulta) - persona
    puntos = [(len(pedido & _palabras(f"{h['titulo']} {h['texto']}")), h) for h in hechos(doc)]
    hallados = [h for n, h in sorted(puntos, key=lambda x: -x[0]) if n][:5]
    return {"estado": "hay" if hallados else "no_esta", "hechos": hallados,
            "nota": "" if hallados else "Eso no está en el expediente. No lo inventes."}


def contexto_para(doc: dict, de: str, texto: str) -> dict:
    """La frase que iría antes de un mensaje, con la regla fija (sin modelo)."""
    clave = contexto.llano(de).strip()
    quien = next((f for f in doc["familia"] if not f.get("vetado") and clave in (f["id"], contexto.llano(f["nombre"]))), None)
    if not quien:
        return {"enviar": False, "motivo": "Quien manda el mensaje no está en el expediente."}
    motivo = _veto_cuidadoso(doc, texto)
    if motivo:
        return {"enviar": False, "motivo": motivo}
    return {"enviar": True, "contexto": contexto.armar(doc, quien["id"], texto, False)["contexto"],
            "nota": "Frase armada por plantilla con datos del expediente."}


# ——— MCP: cuatro acciones de sólo lectura, para cualquier agente que hable el protocolo ———

def _accion(nombre: str, descripcion: str, **campos) -> dict:
    return {"name": nombre, "description": descripcion, "inputSchema": {
        "type": "object", "properties": {k: {"type": "string", "description": v} for k, v in campos.items()},
        "required": list(campos)}}


ACCIONES = [
    _accion("buscar_hecho", "Busca en el expediente de la persona. Devuelve sólo hechos escritos por su familia, o dice que no está.",
            consulta="Qué se quiere saber, en pocas palabras."),
    _accion("que_no_se_menciona", "Personas y temas que la familia pidió no mencionar. Léelo antes de hablar con la persona."),
    _accion("resumen_de_la_semana", "Los últimos siete días en hechos contados: mensajes recibidos, escuchados y respondidos, quién no le ha escrito y de qué pregunta. No es una evaluación."),
    _accion("contexto_para", "Dice la frase de contexto que iría antes de un mensaje, o por qué ese mensaje no debe enviarse.",
            de="Nombre de quien manda el mensaje.", mensaje="Texto del mensaje."),
]


def llamar(doc: dict, nombre: str, datos: dict) -> dict:
    if nombre == "buscar_hecho":
        return buscar(doc, str(datos.get("consulta", ""))[:400])
    if nombre == "que_no_se_menciona":
        return {"no_se_menciona": no_se_menciona(doc)}
    if nombre == "resumen_de_la_semana":
        return bitacora(doc)
    if nombre == "contexto_para":
        return contexto_para(doc, str(datos.get("de", ""))[:60], str(datos.get("mensaje", ""))[:2000])
    raise KeyError(nombre)


def mcp(doc: dict, pedido: dict) -> dict | None:
    """Atiende un mensaje JSON-RPC. Devuelve None si era un aviso sin respuesta."""
    metodo, pid = pedido.get("method", ""), pedido.get("id")
    if pid is None:
        return None

    def bien(resultado):
        return {"jsonrpc": "2.0", "id": pid, "result": resultado}

    if metodo == "initialize":
        version = (pedido.get("params") or {}).get("protocolVersion") or "2025-03-26"
        return bien({"protocolVersion": version, "capabilities": {"tools": {}},
                     "serverInfo": {"name": "mi-contexto", "version": "1"}, "instructions": INSTRUCCIONES})
    if metodo == "ping":
        return bien({})
    if metodo == "tools/list":
        return bien({"tools": ACCIONES})
    if metodo == "tools/call":
        p = pedido.get("params") or {}
        try:
            r = llamar(doc, str(p.get("name", "")), p.get("arguments") or {})
        except KeyError:
            return {"jsonrpc": "2.0", "id": pid, "error": {"code": -32602, "message": "Esa acción no existe."}}
        return bien({"content": [{"type": "text", "text": json.dumps(r, ensure_ascii=False)}]})
    return {"jsonrpc": "2.0", "id": pid, "error": {"code": -32601, "message": "Método no disponible."}}
