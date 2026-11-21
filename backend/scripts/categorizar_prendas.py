"""Calcula la forma (la categoría que propone el probador) de las prendas ya subidas.

Ep11-Hu19. Las prendas nuevas la reciben al recortarse; las subidas antes del
20/11/2026 no la tienen, y una migración no lee archivos. Esto la calcula
leyendo el recorte guardado de cada una. No llama a ningún servicio de pago.

    python -m scripts.categorizar_prendas             # qué pondría, sin tocar nada
    python -m scripts.categorizar_prendas --aplicar   # lo escribe
"""

from __future__ import annotations

import io
import sys

from PIL import Image

from app.core.database import SessionLocal
from app.models.garment_upload import GarmentUpload
from app.probador.forma import categoria_por_forma
from app.services.storage import get_storage


def main() -> int:
    aplicar = "--aplicar" in sys.argv
    sesion = SessionLocal()
    almacen = get_storage()
    try:
        prendas = sesion.query(GarmentUpload).order_by(GarmentUpload.id).all()
        for prenda in prendas:
            if not prenda.mask_key:
                print(f"  #{prenda.id} {prenda.name!r}: sin recorte. Se salta.")
                continue
            try:
                mascara = Image.open(io.BytesIO(almacen.read(prenda.mask_key)))
            except FileNotFoundError:
                print(f"  #{prenda.id} {prenda.name!r}: falta el archivo del recorte. Se salta.")
                continue
            categoria = categoria_por_forma(mascara)
            valor = categoria.value if categoria else None
            print(f"  #{prenda.id} {prenda.name!r}: {prenda.shape_category} -> {valor}")
            prenda.shape_category = valor
        if aplicar:
            sesion.commit()
            print("\nEscrito.")
        else:
            sesion.rollback()
            print("\nNada escrito. Repite con --aplicar.")
        return 0
    finally:
        sesion.close()


if __name__ == "__main__":
    raise SystemExit(main())
