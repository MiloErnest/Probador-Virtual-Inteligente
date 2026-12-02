"""Esquemas de los pedidos de tela (Ep9-Hu5)."""

from datetime import datetime

from pydantic import BaseModel, Field


class OrderCreate(BaseModel):
    #: La prueba que ha convencido: de ella salen la tela y la prenda.
    fabric_trial_id: int
    #: Metros que se piden. Hasta 1000: más que eso es un error de tecleo.
    meters: float = Field(gt=0, le=1000)
    notes: str | None = Field(default=None, max_length=500)


class OrderRead(BaseModel):
    id: int
    fabric_id: int | None
    fabric_trial_id: int | None
    garment_upload_id: int | None
    fabric_name: str
    fabric_reference: str | None
    meters: float
    notes: str | None
    created_at: datetime
