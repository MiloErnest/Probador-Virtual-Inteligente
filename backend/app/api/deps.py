"""Dependencias inyectables de FastAPI.

Aquí se construye el grafo de objetos (sesión -> repositorio -> servicio).
Las rutas solo declaran qué servicio necesitan; no saben cómo se arma.
Esto también permite sustituir cualquier pieza en los tests.
"""

from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_session
from app.models.user import User
from app.repositories.fabric import FabricRepository
from app.repositories.fabric_order import FabricOrderRepository
from app.repositories.fabric_trial import FabricTrialRepository
from app.repositories.garment_upload import GarmentUploadRepository
from app.repositories.person_photo import PersonPhotoRepository
from app.repositories.try_on import TryOnRepository
from app.repositories.user import UserRepository
from app.services.auth import AuthService
from app.services.correo import Correo, correo_configurado
from app.services.exceptions import AuthenticationError
from app.services.fabric import FabricService
from app.services.fabric_order import FabricOrderService
from app.services.fabric_trial import FabricTrialService
from app.services.garment_upload import GarmentUploadService
from app.services.limite_intentos import LimiteDeIntentos
from app.services.storage import Storage, get_storage
from app.services.trial_jobs import run_sketch_job, run_trial_job, run_try_on_job
from app.services.try_on import PersonPhotoService, TryOnService
from app.services.user import UserService

SessionDep = Annotated[Session, Depends(get_session)]
StorageDep = Annotated[Storage, Depends(get_storage)]

# `auto_error=False`: sin esto, FastAPI devuelve un 403 cuando falta la
# cabecera Authorization, que es el código equivocado. "No te has
# identificado" es 401; 403 significa "sé quién eres y aun así no puedes".
# Al desactivarlo, la ausencia de cabecera llega aquí como None y la
# tratamos nosotros.
bearer_scheme = HTTPBearer(auto_error=False, description="Token devuelto por /api/auth/login")

CredentialsDep = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)]


def get_user_service(session: SessionDep, storage: StorageDep) -> UserService:
    return UserService(UserRepository(session), storage)


def get_correo() -> Correo:
    """Cómo sale un correo. Inyectable: los tests lo sustituyen para leer el enlace."""
    return correo_configurado()


def get_auth_service(session: SessionDep) -> AuthService:
    return AuthService(UserRepository(session))


def get_fabric_service(session: SessionDep, storage: StorageDep) -> FabricService:
    return FabricService(FabricRepository(session), storage)


def get_garment_upload_service(session: SessionDep, storage: StorageDep) -> GarmentUploadService:
    return GarmentUploadService(
        GarmentUploadRepository(session), FabricTrialRepository(session), storage
    )


def get_sketch_runner() -> Callable[[int], None]:
    """Igual que `get_trial_runner`: inyectable para que los tests no abran
    la sesión de PostgreSQL."""
    return run_sketch_job


def get_trial_service(session: SessionDep, storage: StorageDep) -> FabricTrialService:
    return FabricTrialService(
        FabricTrialRepository(session),
        GarmentUploadRepository(session),
        FabricRepository(session),
        storage,
    )


def get_trial_runner() -> Callable[[int], None]:
    """Función que procesa una prueba en segundo plano.

    Se inyecta en lugar de llamar a `run_trial_job` directamente desde la ruta
    por una razón concreta: esa función abre su PROPIA sesión de base de datos
    con `SessionLocal`, que en los tests apunta a PostgreSQL y no a la base
    SQLite de prueba. Pasando por una dependencia, `conftest.py` puede
    sustituirla por una que use la sesión del test.
    """
    return run_trial_job


def get_person_photo_service(session: SessionDep, storage: StorageDep) -> PersonPhotoService:
    return PersonPhotoService(PersonPhotoRepository(session), TryOnRepository(session), storage)


def get_try_on_service(session: SessionDep, storage: StorageDep) -> TryOnService:
    return TryOnService(
        TryOnRepository(session),
        PersonPhotoRepository(session),
        FabricTrialRepository(session),
        GarmentUploadRepository(session),
        storage,
    )


def get_try_on_runner() -> Callable[[int], None]:
    """Igual que `get_trial_runner`: inyectable para que los tests no abran
    la sesión de PostgreSQL."""
    return run_try_on_job


#: Uno para todo el proceso: los fallos se cuentan entre peticiones.
_LIMITE_DE_LOGIN: LimiteDeIntentos | None = None


def get_limite_de_login() -> LimiteDeIntentos:
    global _LIMITE_DE_LOGIN  # noqa: PLW0603
    if _LIMITE_DE_LOGIN is None:
        from app.core.config import settings

        _LIMITE_DE_LOGIN = LimiteDeIntentos(settings.LOGIN_VENTANA_SEGUNDOS)
    return _LIMITE_DE_LOGIN


UserServiceDep = Annotated[UserService, Depends(get_user_service)]
LimiteDeLoginDep = Annotated[LimiteDeIntentos, Depends(get_limite_de_login)]
CorreoDep = Annotated[Correo, Depends(get_correo)]
AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]
FabricServiceDep = Annotated[FabricService, Depends(get_fabric_service)]
GarmentUploadServiceDep = Annotated[GarmentUploadService, Depends(get_garment_upload_service)]
SketchRunnerDep = Annotated[Callable[[int], None], Depends(get_sketch_runner)]
TrialServiceDep = Annotated[FabricTrialService, Depends(get_trial_service)]


def get_order_service(session: SessionDep) -> FabricOrderService:
    return FabricOrderService(
        FabricOrderRepository(session), FabricTrialRepository(session), FabricRepository(session)
    )


OrderServiceDep = Annotated[FabricOrderService, Depends(get_order_service)]
TrialRunnerDep = Annotated[Callable[[int], None], Depends(get_trial_runner)]
PersonPhotoServiceDep = Annotated[PersonPhotoService, Depends(get_person_photo_service)]
TryOnServiceDep = Annotated[TryOnService, Depends(get_try_on_service)]
TryOnRunnerDep = Annotated[Callable[[int], None], Depends(get_try_on_runner)]


#: Cookie de la sesión del navegador (Ep5-Hu6). `httpOnly`: ningún script de
#: la página la puede leer, que era el riesgo del token en `localStorage`.
COOKIE_DE_SESION = "probador_sesion"

#: Cabecera que el frontend pone en TODAS sus peticiones. Con la sesión en una
#: cookie, el navegador la manda sola, también si la petición la dispara otra
#: página (CSRF). Una cabecera propia no la puede añadir otra página sin pasar
#: por el CORS, que solo admite los orígenes de `CORS_ORIGINS`. Se exige en las
#: peticiones que cambian algo y llegan con la cookie.
CABECERA_ANTI_CSRF = "X-Probador"

METODOS_SEGUROS = frozenset({"GET", "HEAD", "OPTIONS"})


def get_current_user(
    request: Request, credentials: CredentialsDep, auth_service: AuthServiceDep
) -> User:
    """Usuario autenticado, por la cabecera `Authorization: Bearer` o por la cookie.

    Es el único punto del proyecto que convierte un token en un usuario.
    Declararla en una ruta es lo que la convierte en protegida.

    DOS CAMINOS, UN SOLO TOKEN
    --------------------------
    El navegador lleva la sesión en la cookie `httpOnly` (Ep5-Hu6). La cabecera
    `Bearer` sigue sirviendo a las pruebas, a los scripts y a quien use la API
    directamente. Si vienen las dos, manda la cabecera.

    Responde 401 —nunca 403— tanto si falta el token como si es inválido, ha
    caducado o falta la cabecera anti-CSRF, siempre con el mismo mensaje:
    decir *por qué* falló solo le sirve a quien está intentando colarse.
    """
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="No autenticado. Inicia sesión para continuar.",
        # Exigida por el estándar HTTP en toda respuesta 401. Es lo que
        # indica al cliente qué tipo de credencial se espera.
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is not None:
        token = credentials.credentials
    else:
        token = request.cookies.get(COOKIE_DE_SESION)
        if (
            token
            and request.method not in METODOS_SEGUROS
            and not request.headers.get(CABECERA_ANTI_CSRF)
        ):
            raise unauthorized

    if not token:
        raise unauthorized

    try:
        return auth_service.resolve_token(token)
    except AuthenticationError as exc:
        raise unauthorized from exc


CurrentUserDep = Annotated[User, Depends(get_current_user)]


def get_current_admin(current_user: CurrentUserDep) -> User:
    """La tienda (Ep12-Hu3): el único que da de alta y edita telas del catálogo.

    Aquí SÍ es un 403 y no un 404: el catálogo es público, la tela existe y
    cualquiera la ve. Lo que falta no es saber si existe, es el permiso.
    """
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo la tienda puede dar de alta o editar las telas del catálogo.",
        )
    return current_user


AdminUserDep = Annotated[User, Depends(get_current_admin)]
