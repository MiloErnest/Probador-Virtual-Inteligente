"""Endpoints de autenticación.

El registro sigue viviendo en `users.py` (`POST /api/users`), porque crea un
recurso del catálogo de usuarios. Aquí solo está lo relativo a la sesión:
iniciarla, cerrarla y saber a quién pertenece.

LA SESIÓN DEL NAVEGADOR VA EN UNA COOKIE `httpOnly` (Ep5-Hu6)
------------------------------------------------------------
Hasta el 12/11/2026 el frontend guardaba el token en `localStorage`, al
alcance de cualquier script de la página: un fallo de XSS se lo llevaba. Ahora
`login` lo deja en una cookie que ningún script puede leer, y el frontend ya no
lo guarda. El token sigue viniendo también en el cuerpo, para las pruebas y
para quien use la API con la cabecera `Bearer`.

Con la cookie sí tiene sentido un `logout`: el script del frontend no puede
borrar una cookie `httpOnly`, así que la borra el servidor. Lo que NO hace es
revocar el JWT: si alguien lo copió, sigue valiendo hasta que caduca, porque no
hay lista de revocación. Lo que sí garantiza es que el navegador ya no lo
manda.
"""

import secrets

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse

from app.api.deps import (
    COOKIE_DE_SESION,
    AuthServiceDep,
    CorreoDep,
    CurrentUserDep,
    LimiteDeLoginDep,
    UserServiceDep,
)
from app.core.config import settings
from app.schemas.auth import LoginRequest, TokenResponse
from app.schemas.common import MessageResponse
from app.schemas.user import UserRead, VerifyEmailRequest
from app.services import google
from app.services.correo import enviar_verificacion
from app.services.exceptions import AuthenticationError, ValidationError
from app.services.limite_intentos import clave_de_cuenta, clave_de_ip

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Iniciar sesión",
    description=(
        "Deja la sesión en una cookie `httpOnly` para el navegador y devuelve "
        "también el token, para usarlo con `Authorization: Bearer`."
    ),
    responses={
        401: {"description": "Credenciales incorrectas"},
        429: {"description": "Demasiados intentos fallidos; esperar"},
    },
)
def login(
    payload: LoginRequest,
    service: AuthServiceDep,
    limite: LimiteDeLoginDep,
    request: Request,
    response: Response,
) -> TokenResponse:
    ip = request.client.host if request.client else "desconocida"
    cuenta, origen = clave_de_cuenta(ip, payload.email), clave_de_ip(ip)

    # Se mira ANTES de comprobar la contraseña: pasado el límite, ni se prueba.
    espera = max(
        limite.espera(cuenta, settings.LOGIN_MAX_FALLOS),
        limite.espera(origen, settings.LOGIN_MAX_FALLOS_POR_IP),
    )
    if espera:
        minutos = max(1, round(espera / 60))
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Demasiados intentos fallidos. Vuelve a intentarlo dentro de {minutos} min.",
            headers={"Retry-After": str(espera)},
        )

    try:
        user = service.authenticate(payload.email, payload.password)
    except AuthenticationError as exc:
        # Cuenta igual exista o no el correo: el límite no delata cuentas.
        limite.fallo(cuenta)
        limite.fallo(origen)
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    limite.olvidar(cuenta)
    access_token, expires_in = service.issue_token(user)
    response.set_cookie(
        COOKIE_DE_SESION,
        access_token,
        max_age=expires_in,
        httponly=True,
        # Lax: no viaja en las peticiones que otra web dispara contra esta
        # (salvo navegar a ella), que es lo que permite un CSRF.
        samesite="lax",
        # En local la aplicación va por http; en producción, solo por https.
        secure=settings.ENVIRONMENT == "production",
        # Solo la API la necesita; las imágenes de /media son públicas.
        path=settings.API_PREFIX,
    )
    return TokenResponse(access_token=access_token, expires_in=expires_in)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Cerrar sesión en este navegador",
    description=(
        "Borra la cookie de sesión. No revoca el token: un token copiado sigue "
        "valiendo hasta que caduca."
    ),
)
def logout() -> Response:
    # Sin exigir sesión: cerrar una sesión ya caducada tiene que funcionar.
    respuesta = Response(status_code=status.HTTP_204_NO_CONTENT)
    respuesta.delete_cookie(
        COOKIE_DE_SESION,
        path=settings.API_PREFIX,
        httponly=True,
        samesite="lax",
        secure=settings.ENVIRONMENT == "production",
    )
    return respuesta


@router.post(
    "/verify-email",
    response_model=UserRead,
    summary="Confirmar el correo con el enlace recibido",
    description=(
        "Público: quien abre el enlace puede no tener la sesión iniciada en ese "
        "navegador. El token del enlace ya dice qué cuenta es, y abrirlo dos veces "
        "no falla."
    ),
    responses={422: {"description": "Enlace inválido o caducado"}},
)
def verify_email(payload: VerifyEmailRequest, service: UserServiceDep) -> UserRead:
    try:
        return UserRead.model_validate(service.verify_email(payload.token))
    except ValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc


@router.post(
    "/resend-verification",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Pedir otro enlace para confirmar el correo",
)
def resend_verification(
    current_user: CurrentUserDep,
    service: UserServiceDep,
    correo: CorreoDep,
    background: BackgroundTasks,
) -> MessageResponse:
    if current_user.email_verified:
        return MessageResponse(message="Tu correo ya está confirmado.")
    background.add_task(
        enviar_verificacion,
        correo,
        current_user.email,
        current_user.name,
        service.verification_link(current_user),
        service.verification_hours(),
    )
    return MessageResponse(message=f"Te hemos enviado otro enlace a {current_user.email}.")


@router.get(
    "/me",
    response_model=UserRead,
    summary="Datos del usuario autenticado",
    responses={401: {"description": "Falta el token o no es válido"}},
)
def read_current_user(current_user: CurrentUserDep) -> UserRead:
    """Quién soy, según la sesión que acompaña a la petición.

    El frontend lo usa al cargar para restaurar la sesión: si la cookie sigue
    siendo válida, aquí obtiene el usuario; si no, recibe un 401 y empieza sin
    sesión.
    """
    return UserRead.model_validate(current_user)


# --- Entrar con Google (Ep5-Hu5) -------------------------------------------
#
# Flujo de redirección web: el navegador va a Google y vuelve con un código. El
# `state` aleatorio viaja en la dirección Y en una cookie: si al volver no
# coinciden, la vuelta no la empezó este navegador (otra web intentando meter
# al usuario en una cuenta ajena) y se rechaza. Cada error vuelve a /entrar
# con un motivo corto que la página traduce; nunca se ve un JSON.

COOKIE_DE_GOOGLE = "probador_google"
RUTA_DE_GOOGLE = f"{settings.API_PREFIX}/auth/google"


@router.get(
    "/google",
    summary="Si se puede entrar con Google",
    description="Público. Sin el cliente OAuth configurado, el botón no se enseña.",
)
def google_disponible() -> dict[str, bool]:
    return {"disponible": settings.google_configurado}


def _a_entrar(motivo: str) -> RedirectResponse:
    respuesta = RedirectResponse(f"/entrar?google={motivo}", status.HTTP_303_SEE_OTHER)
    respuesta.delete_cookie(COOKIE_DE_GOOGLE, path=RUTA_DE_GOOGLE)
    return respuesta


@router.get(
    "/google/start",
    summary="Empezar a entrar con Google",
    response_class=RedirectResponse,
    responses={303: {"description": "A Google"}, 404: {"description": "Sin configurar"}},
)
def google_empezar() -> RedirectResponse:
    if not settings.google_configurado:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Entrar con Google no está configurado.")
    estado = secrets.token_urlsafe(32)
    respuesta = RedirectResponse(
        google.url_de_autorizacion(
            client_id=settings.GOOGLE_CLIENT_ID,
            redirect_uri=settings.GOOGLE_REDIRECT_URI,
            estado=estado,
        ),
        status.HTTP_303_SEE_OTHER,
    )
    respuesta.set_cookie(
        COOKIE_DE_GOOGLE,
        estado,
        max_age=600,
        httponly=True,
        # Lax sí viaja en la vuelta desde Google: es una navegación de nivel
        # superior con GET. Strict no viajaría y el login fallaría siempre.
        samesite="lax",
        secure=settings.ENVIRONMENT == "production",
        path=RUTA_DE_GOOGLE,
    )
    return respuesta


@router.get(
    "/google/callback",
    summary="Vuelta de Google",
    response_class=RedirectResponse,
    responses={303: {"description": "Al taller con la sesión iniciada, o a /entrar con el motivo"}},
)
def google_volver(
    service: UserServiceDep,
    auth: AuthServiceDep,
    request: Request,
    code: str = "",
    state: str = "",
    error: str = "",
) -> RedirectResponse:
    if not settings.google_configurado:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Entrar con Google no está configurado.")
    if error:
        # access_denied: el usuario pulsó «Cancelar» en Google.
        return _a_entrar("cancelado" if error == "access_denied" else "fallo")
    guardado = request.cookies.get(COOKIE_DE_GOOGLE, "")
    if not code or not state or not guardado or not secrets.compare_digest(state, guardado):
        return _a_entrar("estado")
    try:
        cuenta = google.canjear_codigo(
            code,
            client_id=settings.GOOGLE_CLIENT_ID,
            client_secret=settings.GOOGLE_CLIENT_SECRET,
            redirect_uri=settings.GOOGLE_REDIRECT_URI,
        )
        user = service.entrar_con_google(cuenta.email, cuenta.nombre)
    except google.ErrorDeGoogle as exc:
        return _a_entrar(exc.motivo)
    except AuthenticationError:
        return _a_entrar("desactivada")

    access_token, expires_in = auth.issue_token(user)
    respuesta = RedirectResponse("/taller", status.HTTP_303_SEE_OTHER)
    respuesta.delete_cookie(COOKIE_DE_GOOGLE, path=RUTA_DE_GOOGLE)
    respuesta.set_cookie(
        COOKIE_DE_SESION,
        access_token,
        max_age=expires_in,
        httponly=True,
        samesite="lax",
        secure=settings.ENVIRONMENT == "production",
        path=settings.API_PREFIX,
    )
    return respuesta
