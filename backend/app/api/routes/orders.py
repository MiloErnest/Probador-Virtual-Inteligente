"""Endpoints de los pedidos de tela (Ep9-Hu5)."""

from fastapi import APIRouter, HTTPException, status

from app.api.deps import CurrentUserDep, OrderServiceDep
from app.schemas.fabric_order import OrderCreate, OrderRead
from app.services.exceptions import NotFoundError

router = APIRouter(prefix="/orders", tags=["pedidos de tela"])


@router.get("", response_model=list[OrderRead], summary="Mis pedidos de tela")
def list_orders(service: OrderServiceDep, current_user: CurrentUserDep) -> list[OrderRead]:
    return service.list(current_user.id)


@router.post(
    "",
    response_model=OrderRead,
    status_code=status.HTTP_201_CREATED,
    summary="Pedir la tela de una prueba",
    description=(
        "Registra el pedido de la tela de una prueba propia, con su referencia y "
        "la prueba de la que sale. Una prueba ajena responde 404."
    ),
)
def create_order(
    data: OrderCreate, service: OrderServiceDep, current_user: CurrentUserDep
) -> OrderRead:
    try:
        return service.create(current_user.id, data)
    except NotFoundError as exc:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(exc)) from exc
