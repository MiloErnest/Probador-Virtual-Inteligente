from fastapi import APIRouter, HTTPException, Request

from app.api.deps import (
    COOKIE_DE_SESION,
    AuthServiceDep,
    CredentialsDep,
    SessionDep,
    get_current_user,
)
from app.repositories.fabric import FabricRepository
from app.schemas.tresd import CaidaRead
from app.services.exceptions import NotFoundError, ValidationError
from app.services.tresd import estimar_caida

router = APIRouter(prefix="/fabrics", tags=["3d"])


@router.get("/{fabric_id}/drape", response_model=CaidaRead)
def caida(
    fabric_id: int,
    request: Request,
    credentials: CredentialsDep,
    auth_service: AuthServiceDep,
    session: SessionDep,
) -> dict:
    usuario = None
    if credentials or request.cookies.get(COOKIE_DE_SESION):
        usuario = get_current_user(request, credentials, auth_service).id
    try:
        return estimar_caida(FabricRepository(session), fabric_id, usuario)
    except NotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc
    except ValidationError as exc:
        raise HTTPException(422, str(exc)) from exc
