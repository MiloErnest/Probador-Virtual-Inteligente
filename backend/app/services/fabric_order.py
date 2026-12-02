"""Reglas de negocio de los pedidos de tela (Ep9-Hu5).

Un pedido sale SIEMPRE de una prueba propia: es lo que permite medir qué
pruebas acaban en compra. La tela y la prenda se toman de la prueba, nunca de
lo que mande el cliente, y la prueba de otro usuario responde igual que una que
no existe (404, como en el resto de la API).

No hay pasarela de pago ni envío a la tienda: el pedido queda registrado con la
referencia de la tela, que es lo que la tienda necesita para servirlo.
"""

from app.models.fabric_order import FabricOrder
from app.repositories.fabric import FabricRepository
from app.repositories.fabric_order import FabricOrderRepository
from app.repositories.fabric_trial import FabricTrialRepository
from app.schemas.fabric_order import OrderCreate, OrderRead
from app.services.exceptions import NotFoundError


class FabricOrderService:
    def __init__(
        self,
        repository: FabricOrderRepository,
        trials: FabricTrialRepository,
        fabrics: FabricRepository,
    ) -> None:
        self.repository = repository
        self.trials = trials
        self.fabrics = fabrics

    def list(self, user_id: int) -> list[OrderRead]:
        return [self.to_read(p) for p in self.repository.list_for_user(user_id)]

    def create(self, user_id: int, data: OrderCreate) -> OrderRead:
        prueba = self.trials.get_for_user(data.fabric_trial_id, user_id)
        if prueba is None:
            raise NotFoundError(f"No existe la prueba {data.fabric_trial_id}.")
        tela = self.fabrics.get_by_id(prueba.fabric_id)
        if tela is None:
            raise NotFoundError("La tela de esa prueba ya no existe.")
        pedido = self.repository.create(
            user_id=user_id,
            fabric_id=tela.id,
            fabric_trial_id=prueba.id,
            garment_upload_id=prueba.garment_upload_id,
            fabric_name=tela.name,
            fabric_reference=tela.reference,
            meters=round(data.meters, 2),
            notes=(data.notes or "").strip() or None,
        )
        return self.to_read(pedido)

    @staticmethod
    def to_read(p: FabricOrder) -> OrderRead:
        return OrderRead(
            id=p.id,
            fabric_id=p.fabric_id,
            fabric_trial_id=p.fabric_trial_id,
            garment_upload_id=p.garment_upload_id,
            fabric_name=p.fabric_name,
            fabric_reference=p.fabric_reference,
            meters=float(p.meters),
            notes=p.notes,
            created_at=p.created_at,
        )
