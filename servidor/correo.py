"""Correo de «olvidé mi contraseña». Opcional.

Sin estas variables no se manda nada y la interfaz lo dice: quien creó la
familia puede dar un enlace para cambiar la contraseña.

MC_CORREO_HOST, MC_CORREO_PUERTO (465 por omisión), MC_CORREO_USUARIO,
MC_CORREO_CLAVE y MC_CORREO_REMITENTE.
"""
import os
import smtplib
import ssl
from email.message import EmailMessage

HOST = os.environ.get("MC_CORREO_HOST", "")
PUERTO = int(os.environ.get("MC_CORREO_PUERTO", "465"))
USUARIO = os.environ.get("MC_CORREO_USUARIO", "")
CLAVE = os.environ.get("MC_CORREO_CLAVE", "")
REMITENTE = os.environ.get("MC_CORREO_REMITENTE", USUARIO)


def disponible() -> bool:
    return bool(HOST and USUARIO and CLAVE)


def mandar_enlace(para: str, enlace: str) -> bool:
    if not disponible():
        return False
    m = EmailMessage()
    m["Subject"] = "Mi Contexto: cambia tu contraseña"
    m["From"] = REMITENTE
    m["To"] = para
    m.set_content(
        "Hola.\n\nPediste cambiar tu contraseña de Mi Contexto. Abre este enlace; sirve 30 minutos y una sola vez:\n\n"
        f"{enlace}\n\nSi no fuiste tú, no hagas nada: tu contraseña sigue igual.\n")
    try:
        with smtplib.SMTP_SSL(HOST, PUERTO, context=ssl.create_default_context(), timeout=20) as s:
            s.login(USUARIO, CLAVE)
            s.send_message(m)
        return True
    except Exception:
        return False
