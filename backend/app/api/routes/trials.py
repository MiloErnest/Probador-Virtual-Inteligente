"""Endpoints de las pruebas de tela.

Es el corazón del producto: aquí es donde una prenda y una tela se convierten
en una imagen que ayuda a decidir una compra.
"""

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, Response, status

from app.api.deps import CurrentUserDep, TrialRunnerDep, TrialServiceDep
from app.schemas.common import MessageResponse
from app.schemas.fabric_trial import TrialCreate, TrialRead, TrialUpdate
from app.services.exceptions import EmailNotVerifiedError, NotFoundError, ValidationError
from app.utils.descarga import cabecera_de_descarga, nombre_de_archivo

router = APIRouter(prefix="/trials", tags=["pruebas de tela"])


@router.get("", response_model=list[TrialRead], summary="Mis pruebas")
def list_trials(
    service: TrialServiceDep,
    current_user: CurrentUserDep,
    garment_upload_id: int | None = Query(
        None, description="Solo las de una prenda: es la comparación lado a lado"
    ),
    favorites: bool = Query(False, description="Solo las elegidas (Ep9-Hu7)"),
    limit: int = Query(60, ge=1, le=120),
    offset: int = Query(0, ge=0),
) -> list[TrialRead]:
    return service.list(
        current_user.id,
        garment_upload_id=garment_upload_id,
        only_favorites=favorites,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/sheet",
    summary="Lámina de comparación (PNG) para enviar",
    response_class=Response,
    responses={200: {"content": {"image/png": {}}}},
    description=(
        "Hasta 6 pruebas propias y terminadas en una sola imagen, lado a lado y "
        "con el nombre de su tela (Ep9-Hu9). `ids` separados por comas."
    ),
)
def trials_sheet(
    service: TrialServiceDep,
    current_user: CurrentUserDep,
    ids: str = Query(..., description="Pruebas, separadas por comas: 12,15,18"),
) -> Response:
    try:
        numeros = [int(v) for v in ids.split(",") if v.strip()]
    except ValueError as exc:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY, "`ids` son números separados por comas."
        ) from exc
    try:
        png = service.lamina(numeros, current_user.id)
    except NotFoundError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    except ValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc
    nombre = nombre_de_archivo("comparacion", fecha=None, extension=".png")
    return Response(
        png, media_type="image/png", headers={"Content-Disposition": cabecera_de_descarga(nombre)}
    )


@router.get("/{trial_id}", response_model=TrialRead, summary="Una prueba")
def get_trial(trial_id: int, service: TrialServiceDep, current_user: CurrentUserDep) -> TrialRead:
    try:
        return service.get(trial_id, current_user.id)
    except NotFoundError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc


@router.post(
    "",
    response_model=TrialRead,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Probar una tela sobre una prenda",
    description=(
        "Responde 202 con la prueba en estado `pending`: **el resultado no viene "
        "aquí**. Hay que sondear `GET /trials/{id}` hasta que el estado sea "
        "`completed` o `failed`.\n\n"
        "202 y no 201 porque el recurso existe pero todavía no tiene resultado, "
        "que es exactamente lo que ese código comunica."
    ),
)
def create_trial(
    payload: TrialCreate,
    service: TrialServiceDep,
    runner: TrialRunnerDep,
    background: BackgroundTasks,
    current_user: CurrentUserDep,
) -> TrialRead:
    try:
        prueba = service.create(
            current_user.id, payload, correo_verificado=current_user.email_verified
        )
    except EmailNotVerifiedError as exc:
        raise HTTPException(status.HTTP_403_FORBIDDEN, str(exc)) from exc
    except NotFoundError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    except ValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc

    background.add_task(runner, prueba.id)
    return prueba


@router.post(
    "/{trial_id}/repeat",
    response_model=TrialRead,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Repetir una prueba antigua con el motor de hoy",
    description=(
        "Crea una prueba NUEVA con la misma prenda, la misma tela y la misma "
        "repetición, siempre con el motor que no cuesta dinero. La antigua no se "
        "toca. Como `POST /trials`, responde 202 y hay que sondear la nueva."
    ),
)
def repeat_trial(
    trial_id: int,
    service: TrialServiceDep,
    runner: TrialRunnerDep,
    background: BackgroundTasks,
    current_user: CurrentUserDep,
) -> TrialRead:
    try:
        prueba = service.repeat(trial_id, current_user.id)
    except NotFoundError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    except ValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc

    background.add_task(runner, prueba.id)
    return prueba


@router.patch("/{trial_id}", response_model=TrialRead, summary="Elegir o anotar una prueba")
def update_trial(
    trial_id: int, data: TrialUpdate, service: TrialServiceDep, current_user: CurrentUserDep
) -> TrialRead:
    try:
        return service.update(trial_id, current_user.id, data)
    except NotFoundError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc


@router.get(
    "/{trial_id}/download",
    summary="Descargar la imagen de una prueba",
    response_class=Response,
    responses={200: {"content": {"image/jpeg": {}}}},
)
def download_trial(
    trial_id: int, service: TrialServiceDep, current_user: CurrentUserDep
) -> Response:
    try:
        datos, nombre = service.descarga(trial_id, current_user.id)
    except NotFoundError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    except ValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc)) from exc
    return Response(
        datos,
        media_type="image/jpeg",
        headers={"Content-Disposition": cabecera_de_descarga(nombre)},
    )


@router.delete("/{trial_id}", response_model=MessageResponse, summary="Borrar una prueba")
def delete_trial(
    trial_id: int, service: TrialServiceDep, current_user: CurrentUserDep
) -> MessageResponse:
    try:
        service.delete(trial_id, current_user.id)
    except NotFoundError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
    return MessageResponse(message="Prueba borrada.")
