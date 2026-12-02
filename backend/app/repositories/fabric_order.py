"""Acceso a datos de los pedidos de tela."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.fabric_order import FabricOrder


class FabricOrderRepository:
    def __init__(self, session: Session) -> None:
        self.session = session

    def create(self, **campos) -> FabricOrder:
        pedido = FabricOrder(**campos)
        self.session.add(pedido)
        self.session.commit()
        self.session.refresh(pedido)
        return pedido

    def list_for_user(self, user_id: int) -> list[FabricOrder]:
        return list(
            self.session.scalars(
                select(FabricOrder)
                .where(FabricOrder.user_id == user_id)
                .order_by(FabricOrder.created_at.desc(), FabricOrder.id.desc())
            )
        )
