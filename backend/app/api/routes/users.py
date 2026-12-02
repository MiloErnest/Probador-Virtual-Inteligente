"""Endpoints de usuarios.

El registro es público, por necesidad: no se puede exigir un token para crear
la cuenta con la que se obtiene el token.

`GET /api/users`, que devolvía la lista completa de usuarios con sus correos
sin pedir nada, se eliminó en la Etapa 2. No tenía ningún consumidor (el
frontend nunca lo llamó) y no existe la figura de administrador que lo
justificara. Volverá el día que haya un panel que realmente lo necesite, y
entonces con el control de acceso que corresponda.
"""

from fastapi import APIRouter, BackgroundTasks, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.api.deps import COOKIE_DE_SESION, CorreoDep, CurrentUserDep, UserServiceDep
from app.core.config import settings
from app.schemas.user import UserCreate, UserRead
from app.services.correo import enviar_verificacion
from app.services.exceptions import ConflictError, ValidationError

router = APIRouter(prefix="/users", tags=["users"])


@router.post(
    "",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Registrar un usuario",
)
def create_user(
    payload: UserCreate, service: UserServiceDep, correo: CorreoDep, background: BackgroundTasks
) -> UserRead:
    try:
        user = service.register(payload)
    except ConflictError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    # El enlace de verificación sale en segundo plano (Ep5-Hu7): un servidor de
    # correo lento no retrasa el registro, y si falla se pide otro después.
    background.add_task(
        enviar_verificacion,
        correo,
        user.email,
        user.name,
        service.verification_link(user),
        service.verification_hours(),
    )
    return UserRead.model_validate(user)


@router.get(
    "/{user_id}",
    response_model=UserRead,
    summary="Obtener un usuario",
    responses={
        401: {"description": "Falta el token o no es válido"},
        404: {"description": "El usuario no existe o no es el tuyo"},
    },
)
def get_user(user_id: int, current_user: CurrentUserDep) -> UserRead:
    """Solo puedes consultar tu propia cuenta.

    Pedir la cuenta de otro devuelve 404, no 403. Un 403 confirmaría que ese
    usuario existe, y recorrer los identificadores bastaría para contar
    cuántas cuentas hay registradas. Con 404, "no existe" y "no es tuyo" son
    indistinguibles desde fuera.

    Ya no hace falta consultar la base: el usuario autenticado viene resuelto
    en la dependencia, y es el único que esta ruta puede devolver.
    """
    if user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"No existe el usuario {user_id}.")
    return UserRead.model_validate(current_user)


class AccountDelete(BaseModel):
    #: La contraseña; o, en una cuenta de Google sin contraseña, el correo.
    password: str = Field(default="", max_length=128)
    email: str = Field(default="", max_length=255)


@router.post(
    "/me/delete",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Borrar mi cuenta y todo lo que subí",
    description=(
        "Pide la contraseña (o el correo, en una cuenta de Google). Borra fotos, prendas, bocetos, telas propias y "
        "pruebas, con sus archivos, y la cuenta. No se puede deshacer (Ep4-Hu4)."
    ),
)
def delete_me(
    data: AccountDelete, current_user: CurrentUserDep, service: UserServiceDep
) -> Response:
    # POST y no DELETE con cuerpo: algunos proxies descartan el cuerpo de un DELETE.
    try:
        service.delete_account(current_user, data.password, data.email)
    except ValidationError as exc:
        raise HTTPException(status.HTTP_403_FORBIDDEN, str(exc)) from exc
    respuesta = Response(status_code=status.HTTP_204_NO_CONTENT)
    respuesta.delete_cookie(
        COOKIE_DE_SESION,
        path=settings.API_PREFIX,
        httponly=True,
        samesite="lax",
        secure=settings.ENVIRONMENT == "production",
    )
    return respuesta
