"""Familia de ejemplo, ficticia. Las fechas se calculan al sembrar para que
«hoy» y «ayer» siempre tengan mensajes."""
import base64
from datetime import datetime, timedelta, timezone
from pathlib import Path


def _hace(dias: int, hora: int, minuto: int) -> str:
    # Hora del centro de México (UTC−6), que es donde se presenta la demostración.
    local = datetime.now(timezone(timedelta(hours=-6))) - timedelta(days=dias)
    return local.replace(hour=hora, minute=minuto, second=0, microsecond=0).astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def _preparado(lazo: str, dato: str) -> list:
    return [
        {"agente": "Escucha", "tipo": "hecho", "hecho": "Transcribió la nota de voz."},
        {"agente": "Contexto", "tipo": "hecho", "hecho": f"Eligió 2 datos del expediente: {lazo}, {dato}."},
        {"agente": "Cuidado", "tipo": "hecho", "hecho": "Revisó que no hubiera temas que la familia pidió no mencionar."},
        {"agente": "Voz", "tipo": "hecho", "hecho": "Grabó el contexto."},
    ]


def _mensaje(id_, de, seg, cuando, estado, veces, texto, nombre, lazo, dato, respuesta=None):
    m = {
        "id": id_, "de": de, "tipo": "voz", "seg": seg, "cuando": cuando, "estado": estado, "veces": veces,
        "oido": cuando if veces else "",
        "texto": texto, "contexto": f"Este mensaje te lo manda {nombre}, tu {lazo}. {nombre} {dato}.",
        "pasos": _preparado(lazo, dato), "audio": False,
    }
    if respuesta:
        m["respuesta"] = respuesta
    return m


def _imagen(nombre: str) -> str:
    """Fotos de la familia de ejemplo (servidor/ejemplo). Son de banco libre:
    la familia es ficticia y nadie de las fotos tiene que ver con ella.
    El origen de cada una está en CREDITOS.md."""
    crudo = (Path(__file__).parent / "ejemplo" / f"{nombre}.jpg").read_bytes()
    return "data:image/jpeg;base64," + base64.b64encode(crudo).decode()


def familia_ejemplo() -> dict:
    return {
        "demo": True,
        "persona": {"nombre": "Carmen", "apodo": "Carmelita", "nacio": "Tonalá, Jalisco", "anio": "1944", "vive": "Zapopan"},
        "ajustes": {"autoOir": False},
        "familia": [
            {"id": "rosa", "foto": _imagen("rosa"), "nombre": "Rosa", "lazo": "hija", "tono": "", "datos": ["vive en Francia", "es maestra"], "vetado": False},
            {"id": "ana", "foto": _imagen("ana"), "nombre": "Ana", "lazo": "hija", "tono": "sol", "datos": ["vive en Guadalajara", "trabaja en un hospital"], "vetado": False, "cuida": True},
            {"id": "leo", "foto": _imagen("leo"), "nombre": "Leo", "lazo": "nieto", "tono": "hoja", "datos": ["juega futbol"], "vetado": False, "falta": True},
            {"id": "lupita", "foto": _imagen("lupita"), "nombre": "Lupita", "lazo": "vecina", "tono": "lila", "datos": ["vive en la casa de al lado"], "vetado": False},
            {"id": "pedro", "nombre": "Pedro", "lazo": "hermano", "tono": "mar", "datos": ["vivía en Tonalá"], "vetado": True},
        ],
        "dudas": [{"id": "d1", "fam": "leo", "pregunta": "Leo es nieto de Carmen. ¿Es hijo de Rosa?", "dato": "es hijo de Rosa"}],
        "anecdotas": [
            {"id": "a1", "titulo": "El taller de barro", "epoca": "Infancia", "texto": "Su papá tenía un taller de barro en Tonalá. Ella pintaba los jarritos los sábados."},
            {"id": "a2", "titulo": "La rondalla", "epoca": "Juventud", "texto": "Cantaba en la rondalla de la parroquia. Su canción favorita es «Sabor a mí»."},
            {"id": "a3", "titulo": "El gato Clementino", "epoca": "Infancia", "texto": "Carmen tuvo un gato llamado Clementino cuando tenía 10 años. Dormía en el taller, entre los jarritos.", "foto": _imagen("clementino")},
            {"id": "a4", "titulo": "El Datsun rojo", "epoca": "Juventud", "texto": "Su primer carro fue un Datsun rojo. Los domingos llevaba a sus hijas a Chapala."},
        ],
        "vetos": ["El fallecimiento de Pedro", "La venta de la casa de Tonalá"],
        # Ejemplos inventados para la demostración; no son indicación médica.
        "medicamentos": [
            {"id": "x1", "nombre": "Pastilla de la presión", "dosis": "1 tableta", "cuando": "Después del desayuno", "nota": ""},
            {"id": "x2", "nombre": "Gotas para los ojos", "dosis": "1 gota en cada ojo", "cuando": "Antes de dormir", "nota": "Están en el buró."},
        ],
        "consultas": [],
        "notas": [{"id": "n1", "cuando": _hace(2, 19, 0), "texto": "Durmió bien. Por la tarde estuvo inquieta una hora."}],
        "mensajes": [
            _mensaje("m1", "rosa", 14, _hace(0, 9, 40), "respondio", 2, "Hola, mami, ¿cómo estás? ¿Ya viste qué bonito está el día hoy? ¿Ya desayunaste?", "Rosa", "hija", "vive en Francia",
                     {"seg": 9, "cuando": _hace(0, 9, 52), "texto": "Sí, mija, ya desayuné. Aquí está bonito el día."}),
            _mensaje("m2", "leo", 22, _hace(0, 8, 15), "escuchado", 1, "Abue, hoy tengo partido. Te voy a dedicar un gol.", "Leo", "nieto", "juega futbol"),
            _mensaje("m3", "ana", 11, _hace(1, 18, 30), "pendiente", 0, "Mamá, mañana paso a verte. Encontré una foto de tu gato Clementino.", "Ana", "hija", "vive en Guadalajara") | {"recuerdo": "a3"},
            _mensaje("m4", "lupita", 8, _hace(1, 11, 5), "escuchado", 3, "Doña Carmen, le dejé unas flores en la puerta.", "Lupita", "vecina", "vive en la casa de al lado"),
            _mensaje("m5", "rosa", 19, _hace(2, 10, 20), "respondio", 1, "Mami, aquí ya hace frío. Hoy los niños de mi salón te mandan saludos.", "Rosa", "hija", "es maestra",
                     {"seg": 6, "cuando": _hace(2, 10, 41), "texto": "Salúdamelos mucho."}),
            _mensaje("m6", "ana", 16, _hace(3, 17, 45), "escuchado", 2, "Mamá, ya salí del hospital. El domingo comemos juntas.", "Ana", "hija", "trabaja en un hospital"),
            _mensaje("m7", "leo", 12, _hace(4, 16, 10), "respondio", 2, "Abue, saqué diez en matemáticas.", "Leo", "nieto", "juega futbol",
                     {"seg": 5, "cuando": _hace(4, 16, 30), "texto": "Qué bueno, mijo."}),
            _mensaje("m8", "rosa", 21, _hace(5, 9, 5), "pendiente", 0, "Mami, te marco el sábado por video.", "Rosa", "hija", "vive en Francia"),
            _mensaje("m9", "lupita", 10, _hace(6, 12, 30), "escuchado", 1, "Doña Carmen, ya floreció su bugambilia.", "Lupita", "vecina", "vive en la casa de al lado"),
        ],
    }


def familia_nueva(persona: str, tu_nombre: str, tu_lazo: str) -> dict:
    return {
        "demo": False,
        "persona": {"nombre": persona, "apodo": "", "nacio": "", "anio": "", "vive": ""},
        "ajustes": {"autoOir": False},
        "familia": [{"id": "yo", "nombre": tu_nombre, "lazo": tu_lazo, "tono": "", "datos": [], "vetado": False}],
        "dudas": [], "anecdotas": [], "vetos": [], "notas": [], "mensajes": [], "medicamentos": [], "consultas": [],
    }
