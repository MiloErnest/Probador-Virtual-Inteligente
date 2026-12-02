"""Entrar con Google: el flujo de redirección web de OpenID Connect (Ep5-Hu5).

1. `url_de_autorizacion` lleva al navegador a Google con un `state` aleatorio,
   que la ruta guarda también en una cookie.
2. Google devuelve al navegador a GOOGLE_REDIRECT_URI con un `code`.
3. `canjear_codigo` cambia ese código por el `id_token` en el endpoint de
   tokens de Google, de servidor a servidor y con el secreto del cliente.

Las direcciones son las del documento de descubrimiento de Google
(https://accounts.google.com/.well-known/openid-configuration, comprobado el
02/12/2026).

POR QUÉ NO SE VERIFICA LA FIRMA DEL `id_token`
----------------------------------------------
Llega en la respuesta del endpoint de tokens, por https directo a Google y
autenticándose con el secreto: nadie en medio pudo fabricarlo. Es lo que dice
la propia documentación de OpenID Connect de Google para este caso. Sí se
comprueban emisor, destinatario y caducidad, y que el correo esté verificado:
eso no lo garantiza el canal.

Con la biblioteca estándar (`urllib`) y PyJWT, que ya estaba: dos peticiones
no justifican una dependencia nueva.
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass

import jwt

AUTORIZACION = "https://accounts.google.com/o/oauth2/v2/auth"
TOKENS = "https://oauth2.googleapis.com/token"
EMISORES = {"https://accounts.google.com", "accounts.google.com"}
ESPERA_MAXIMA_S = 15


class ErrorDeGoogle(Exception):
    """Algo falló al hablar con Google. `motivo` es corto y estable: lo lee el frontend."""

    def __init__(self, motivo: str, detalle: str = "") -> None:
        super().__init__(detalle or motivo)
        self.motivo = motivo


@dataclass(frozen=True)
class CuentaDeGoogle:
    sub: str
    email: str
    nombre: str


def url_de_autorizacion(*, client_id: str, redirect_uri: str, estado: str) -> str:
    consulta = urllib.parse.urlencode(
        {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": estado,
            # Que elija cuenta: en un computador compartido del taller, entrar
            # en silencio con la cuenta de Google que hubiera abierta sorprende.
            "prompt": "select_account",
        }
    )
    return f"{AUTORIZACION}?{consulta}"


def _pedir_tokens(datos: dict[str, str]) -> dict:
    peticion = urllib.request.Request(
        TOKENS,
        data=urllib.parse.urlencode(datos).encode(),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(peticion, timeout=ESPERA_MAXIMA_S) as respuesta:
            return json.loads(respuesta.read())
    except urllib.error.HTTPError as exc:
        # 400 invalid_grant: el código ya se usó o caducó (recargar la página
        # de vuelta lo provoca). No es culpa del usuario: que vuelva a empezar.
        raise ErrorDeGoogle("fallo", f"Google respondió {exc.code} al canjear el código.") from exc
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise ErrorDeGoogle("fallo", "No se pudo hablar con Google.") from exc


def canjear_codigo(
    code: str,
    *,
    client_id: str,
    client_secret: str,
    redirect_uri: str,
    pedir: Callable[[dict[str, str]], dict] = _pedir_tokens,
) -> CuentaDeGoogle:
    respuesta = pedir(
        {
            "code": code,
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        }
    )
    id_token = respuesta.get("id_token")
    if not id_token:
        raise ErrorDeGoogle("fallo", "Google no devolvió la identidad.")
    try:
        datos = jwt.decode(id_token, options={"verify_signature": False})
    except jwt.InvalidTokenError as exc:
        raise ErrorDeGoogle("fallo", "La identidad de Google no se pudo leer.") from exc

    if datos.get("iss") not in EMISORES or datos.get("aud") != client_id:
        raise ErrorDeGoogle("fallo", "La identidad no es para esta aplicación.")
    if not isinstance(datos.get("exp"), int | float) or datos["exp"] < time.time():
        raise ErrorDeGoogle("fallo", "La identidad de Google ha caducado.")
    email = str(datos.get("email") or "").strip().lower()
    if not email or datos.get("email_verified") is not True:
        # Sin correo verificado por Google no hay nada que lo pruebe: sería
        # dejar entrar en la cuenta de ese correo a quien no es su dueño.
        raise ErrorDeGoogle("sin-verificar", "Google no tiene verificado ese correo.")
    return CuentaDeGoogle(
        sub=str(datos.get("sub", "")),
        email=email,
        nombre=str(datos.get("name") or email.split("@")[0])[:120],
    )
