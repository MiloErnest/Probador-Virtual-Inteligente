"""Modelo de usuario."""

from datetime import datetime

from sqlalchemy import Boolean, DateTime, String, false
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    # Vacío: la cuenta entra solo con Google (Ep5-Hu5) y no tiene contraseña.
    password_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Permite desactivar una cuenta sin borrarla.
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # La tienda (Ep12-Hu3): solo una cuenta así da de alta y edita las telas
    # del catálogo público. No se consigue por la API: lo pone a mano
    # `python -m scripts.administrador`, con acceso a la base.
    is_admin: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )

    # Cuándo se comprobó que el buzón existe (Ep5-Hu7). Vacío: sin verificar, y
    # sin poder generar prendas con IA, que es lo que cuesta dinero. Una fecha
    # y no un booleano: dice además cuándo, y una cuenta que llegue verificada
    # de otro sitio (Google, cuando exista) se marca al crearla.
    email_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None
    )

    @property
    def email_verified(self) -> bool:
        return self.email_verified_at is not None

    @property
    def has_password(self) -> bool:
        return self.password_hash is not None

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email!r}>"
