"""Cifrado de lo que se guarda en disco.

Todo lo personal (expedientes, audios, correos) se guarda sellado con
AES-256-GCM. Quien se lleve el archivo de la base sin la llave no puede leer
nada. Lo que sólo se compara (correos para entrar, llaves de sesión, códigos)
se guarda como huella: un HMAC que no se puede deshacer.

La llave viene de MC_LLAVE_DATOS (32 bytes en base64). Si no está, se crea
una en la carpeta de datos, con permisos sólo para el dueño: sirve para
desarrollo, pero en producción la llave debe vivir fuera de esa carpeta.
"""
import base64
import hashlib
import hmac
import os
import secrets
from pathlib import Path

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

_sello: AESGCM | None = None
_llave_huella = b""


def preparar(carpeta: Path):
    global _sello, _llave_huella
    dada = os.environ.get("MC_LLAVE_DATOS", "")
    if dada:
        llave = base64.b64decode(dada)
    else:
        archivo = carpeta / "llave.key"
        if not archivo.exists():
            archivo.touch(mode=0o600)
            archivo.write_bytes(secrets.token_bytes(32))
        llave = archivo.read_bytes()
    if len(llave) != 32:
        raise RuntimeError("La llave de datos debe medir 32 bytes.")
    _sello = AESGCM(llave)
    # Llave aparte para las huellas, derivada de la principal.
    _llave_huella = hashlib.sha256(b"mi-contexto/huellas/" + llave).digest()


def sellar(datos: bytes) -> bytes:
    marca = secrets.token_bytes(12)
    return marca + _sello.encrypt(marca, datos, None)


def abrir(sellado: bytes) -> bytes:
    return _sello.decrypt(sellado[:12], sellado[12:], None)


def huella(texto: str) -> str:
    return hmac.new(_llave_huella, texto.encode(), hashlib.sha256).hexdigest()


def clave(texto: str, sal: bytes) -> bytes:
    """Las contraseñas no se sellan: se pasan por scrypt, que no tiene regreso."""
    return hashlib.scrypt(texto.encode(), salt=sal, n=2 ** 14, r=8, p=1, dklen=32)
