"""Modelo del pedido de una tela (Ep9-Hu5).

Cierra el ciclo del producto: probar telas sobre una prenda sirve para decidir
qué tela comprar. El Vision Board mide el producto en la «tasa de conversión
prueba → compra», y esta tabla es esa conversión: cada pedido recuerda la
prueba de la que salió.

UNA COPIA DE LA TELA, Y ENLACES QUE PUEDEN QUEDARSE VACÍOS
----------------------------------------------------------
El nombre y la referencia de la tela se COPIAN al pedido, porque un pedido es
un documento: tiene que seguir diciendo qué se pidió aunque después se borre la
prueba, la prenda o la tela propia. Por eso sus enlaces son `SET NULL`: borrar
la prueba no borra el pedido, solo deja de poder abrirse desde él.
"""

from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKey, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class FabricOrder(Base, TimestampMixin):
    __tablename__ = "fabric_orders"
    __table_args__ = (
        CheckConstraint("meters > 0", name="ck_fabric_orders_metros_positivos"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )

    fabric_id: Mapped[int | None] = mapped_column(
        ForeignKey("fabrics.id", ondelete="SET NULL"), default=None, index=True
    )
    #: La prueba de la que salió el pedido (Ep9-Hu5, criterio 2).
    fabric_trial_id: Mapped[int | None] = mapped_column(
        ForeignKey("fabric_trials.id", ondelete="SET NULL"), default=None, index=True
    )
    #: Su prenda, para volver a la comparación desde el pedido.
    garment_upload_id: Mapped[int | None] = mapped_column(
        ForeignKey("garment_uploads.id", ondelete="SET NULL"), default=None
    )

    #: Copia de la tela en el momento del pedido.
    fabric_name: Mapped[str] = mapped_column(String(160), nullable=False)
    fabric_reference: Mapped[str | None] = mapped_column(String(64), default=None)

    meters: Mapped[Decimal] = mapped_column(Numeric(6, 2), nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, default=None)
