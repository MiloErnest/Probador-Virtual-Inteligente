"""Nombra (o deja de nombrar) a la tienda: la cuenta que administra el catálogo.

Ep12-Hu3. Solo una cuenta con `is_admin` da de alta y edita telas del catálogo
público. No hay endpoint para conseguirlo, a propósito: si la API pudiera
nombrar administradores, el primero que encontrara el fallo se nombraría a sí
mismo. Esto se ejecuta con acceso a la base, que es lo que ya tiene la tienda.

    python -m scripts.administrador                       # quién lo es
    python -m scripts.administrador tienda@ejemplo.com    # nombrarla
    python -m scripts.administrador tienda@ejemplo.com --quitar
"""

from __future__ import annotations

import sys

from sqlalchemy import func, select

from app.core.database import SessionLocal
from app.models.user import User


def main(argumentos: list[str]) -> int:
    quitar = "--quitar" in argumentos
    correos = [a for a in argumentos if not a.startswith("--")]

    with SessionLocal() as sesion:
        if not correos:
            tiendas = sesion.scalars(select(User).where(User.is_admin.is_(True))).all()
            if not tiendas:
                print("Ninguna cuenta administra el catálogo todavía.")
            for u in tiendas:
                print(f"  {u.email} ({u.name})")
            return 0

        for correo in correos:
            usuario = sesion.scalar(
                select(User).where(func.lower(User.email) == correo.strip().lower())
            )
            if usuario is None:
                print(f"No hay ninguna cuenta con el correo {correo}.")
                return 1
            usuario.is_admin = not quitar
            print(f"{usuario.email}: {'ya no administra' if quitar else 'administra'} el catálogo.")
        sesion.commit()
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
