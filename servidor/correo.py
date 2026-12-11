"""Correo de «olvidé mi contraseña». Opcional.

Sin estas variables no se manda nada y la interfaz lo dice: quien creó la
familia puede dar un enlace para cambiar la contraseña.

MC_CORREO_HOST, MC_CORREO_PUERTO (465 por omisión), MC_CORREO_USUARIO,
MC_CORREO_CLAVE y MC_CORREO_REMITENTE.
"""
import html
import os
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr

HOST = os.environ.get("MC_CORREO_HOST", "")
PUERTO = int(os.environ.get("MC_CORREO_PUERTO", "465"))
USUARIO = os.environ.get("MC_CORREO_USUARIO", "")
CLAVE = os.environ.get("MC_CORREO_CLAVE", "")
REMITENTE = os.environ.get("MC_CORREO_REMITENTE", USUARIO)


def disponible() -> bool:
    return bool(HOST and USUARIO and CLAVE)


# Colores del kit, fijos aquí porque un correo no carga hojas de estilo.
CORAL, TINTA, TINTA2, FONDO, LINEA = "#d6363b", "#171c2b", "#4f566b", "#f6f6f8", "#e6e7ec"


def con_formato(titulo: str, parrafo: str, boton: str, enlace: str, pie: str) -> str:
    """Correo en HTML con tablas y estilos en línea, que es lo que respetan
    los programas de correo. Sin imágenes ni nada que se cargue de fuera."""
    t, p, b, e, f = (html.escape(x, quote=True) for x in (titulo, parrafo, boton, enlace, pie))
    return f"""<!doctype html>
<html lang="es"><body style="margin:0;padding:0;background:{FONDO}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{FONDO};padding:32px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid {LINEA};border-radius:18px;font-family:Nunito,'Segoe UI',Helvetica,Arial,sans-serif;color:{TINTA}">
<tr><td style="padding:24px 28px 0;font-size:16px;font-weight:800;color:{CORAL}">Mi Contexto</td></tr>
<tr><td style="padding:12px 28px 0;font-size:24px;line-height:1.25;font-weight:800">{t}</td></tr>
<tr><td style="padding:12px 28px 0;font-size:17px;line-height:1.5">{p}</td></tr>
<tr><td style="padding:24px 28px 0"><a href="{e}" style="display:inline-block;padding:16px 28px;border-radius:999px;background:{CORAL};color:#ffffff;font-size:18px;font-weight:800;text-decoration:none">{b}</a></td></tr>
<tr><td style="padding:20px 28px 0;font-size:14px;line-height:1.5;color:{TINTA2}">Si el botón no abre, copia este enlace:<br><a href="{e}" style="color:{CORAL};word-break:break-all">{e}</a></td></tr>
<tr><td style="padding:20px 28px 28px;font-size:14px;line-height:1.5;color:{TINTA2};border-top:0">{f}</td></tr>
</table>
<p style="margin:16px 0 0;font-family:Nunito,'Segoe UI',Helvetica,Arial,sans-serif;font-size:13px;color:{TINTA2}">Cada mensaje llega con su contexto.</p>
</td></tr></table>
</body></html>"""


def mandar_enlace(para: str, enlace: str) -> bool:
    if not disponible():
        return False
    m = EmailMessage()
    m["Subject"] = "Mi Contexto: cambia tu contraseña"
    m["From"] = formataddr(("Mi Contexto", REMITENTE))
    m["To"] = para
    pie = "Si no fuiste tú, no hagas nada: tu contraseña sigue igual."
    # El texto plano va siempre: es lo que se lee donde el HTML no se muestra.
    m.set_content(
        "Hola.\n\nPediste cambiar tu contraseña de Mi Contexto. Abre este enlace; sirve 30 minutos y una sola vez:\n\n"
        f"{enlace}\n\n{pie}\n")
    m.add_alternative(con_formato("Cambia tu contraseña", "Pediste cambiar tu contraseña. El botón sirve 30 minutos y una sola vez.",
                                  "Cambiar mi contraseña", enlace, pie), subtype="html")
    try:
        with smtplib.SMTP_SSL(HOST, PUERTO, context=ssl.create_default_context(), timeout=20) as s:
            s.login(USUARIO, CLAVE)
            s.send_message(m)
        return True
    except Exception:
        return False
