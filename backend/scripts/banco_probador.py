"""Banco de pruebas del probador: recompone TODAS las pruebas guardadas y lo mide (Ep11-Hu24).

PARA QUÉ
--------
Cada cambio de `app/probador/conservar.py` o `vestir.py` hay que medirlo
contra las mismas pruebas, y gastar la cuota de Hugging Face en cada idea no
es una opción (unas ocho al día con la cuenta gratuita). Desde el 10/11/2026
cada prueba guarda lo que devolvió el modelo; esto repite SOLO la composición
con el código de hoy, y deja:

- `banco.csv`: una fila por prueba con las cifras que importan.
- una hoja por prueba: la foto, lo que devolvió el modelo, el resultado
  guardado y el de hoy, y la zona que se toma del modelo.

No escribe en la base. No llama a Hugging Face. Las hojas tienen fotos de
personas: van a `storage/banco/`, que no se versiona.

    python -m scripts.banco_probador              # todas
    python -m scripts.banco_probador 31 36        # solo esas
"""

from __future__ import annotations

import csv
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.fabric_trial import TrialStatus
from app.models.person_photo import PersonPhoto
from app.models.try_on import TryOn
from app.probador import recomponer
from app.services.storage import get_storage
from app.textil import ErrorDeMotor

ALTO_DE_LA_HOJA = 640
COLUMNAS = [
    "prueba",
    "categoria",
    "editado",
    "deshecho",
    "inventado",
    "restos",
    "brazo_devuelto",
    "fondo_rellenado",
    "cambia_respecto_a_lo_guardado",
    "aviso",
]


def _hoja(paneles: list[tuple[str, Image.Image]]) -> Image.Image:
    escalados = []
    for titulo, imagen in paneles:
        imagen = imagen.convert("RGB")
        ancho = round(imagen.width * ALTO_DE_LA_HOJA / imagen.height)
        escalados.append(
            (titulo, imagen.resize((ancho, ALTO_DE_LA_HOJA), Image.Resampling.LANCZOS))
        )
    hoja = Image.new(
        "RGB",
        (sum(i.width for _, i in escalados) + 8 * (len(escalados) + 1), ALTO_DE_LA_HOJA + 40),
        "white",
    )
    dibujo = ImageDraw.Draw(hoja)
    x = 8
    for titulo, imagen in escalados:
        hoja.paste(imagen, (x, 32))
        dibujo.text((x, 8), titulo, fill=(17, 17, 17))
        x += imagen.width + 8
    return hoja


def main() -> int:
    solo = {int(a) for a in sys.argv[1:] if a.isdigit()}
    salida = Path(settings.STORAGE_DIR) / "banco"
    salida.mkdir(parents=True, exist_ok=True)
    almacen = get_storage()
    sesion = SessionLocal()

    def abrir(clave: str) -> Image.Image:
        imagen = Image.open(io.BytesIO(almacen.read(clave)))
        imagen.load()
        return imagen

    filas = []
    try:
        pruebas = sesion.query(TryOn).order_by(TryOn.id).all()
        for prueba in pruebas:
            if solo and prueba.id not in solo:
                continue
            if prueba.status is not TrialStatus.COMPLETED or not (
                prueba.raw_output_key and prueba.raw_box
            ):
                continue
            foto = sesion.get(PersonPhoto, prueba.person_photo_id)
            try:
                persona = abrir(foto.image_key).convert("RGB")
                cruda = abrir(prueba.raw_output_key)
                prenda = abrir(prueba.garment_image_key)
                guardada = abrir(prueba.output_image_key).convert("RGB")
            except (FileNotFoundError, AttributeError):
                print(f"  #{prueba.id}: falta alguno de sus archivos. Se salta.")
                continue
            caja = tuple(int(v) for v in prueba.raw_box.split(","))
            try:
                hoy = recomponer(
                    persona, caja, cruda, prenda, prueba.category, proveedor=prueba.provider or ""
                )
            except ErrorDeMotor as exc:
                print(f"  #{prueba.id}: la composición de hoy la rechaza ({exc}).")
                continue

            zona = hoy.zona
            distinto = np.abs(
                np.asarray(hoy.imagen, np.int16) - np.asarray(guardada, np.int16)
            ).max(axis=2)
            parte = (caja[2] - caja[0]) * (caja[3] - caja[1]) / (persona.width * persona.height)
            fila = {
                "prueba": prueba.id,
                "categoria": prueba.category.value,
                "editado": round(hoy.editado, 4),
                "deshecho": round(hoy.descartado, 4),
                "inventado": round(zona.inventado * parte, 4),
                "restos": round(zona.restos_fraccion * parte, 4),
                "brazo_devuelto": round(zona.brazo_devuelto * parte, 4),
                "fondo_rellenado": round(float((zona.relleno * zona.alfa).mean()) * parte, 4),
                "cambia_respecto_a_lo_guardado": round(float((distinto > 24).mean()), 4),
                "aviso": hoy.aviso or "",
            }
            filas.append(fila)

            mapa = Image.new("L", persona.size, 0)
            mapa.paste(
                Image.fromarray(np.clip(hoy.alfa * 255 + 0.5, 0, 255).astype(np.uint8)), caja[:2]
            )
            _hoja(
                [
                    ("Foto", persona.crop(caja)),
                    ("Lo que devolvió el modelo", cruda),
                    ("Guardado", guardada.crop(caja)),
                    ("Hoy", hoy.imagen.crop(caja)),
                    ("Zona tomada del modelo", mapa.crop(caja)),
                ]
            ).save(salida / f"prueba-{prueba.id}.jpg", quality=88)
            print(
                f"  #{prueba.id} ({fila['categoria']}): editado {fila['editado']:.1%}, "
                f"deshecho {fila['deshecho']:.1%}, restos {fila['restos']:.2%}, "
                f"cambia {fila['cambia_respecto_a_lo_guardado']:.2%}"
                + (f" | aviso: {fila['aviso'][:70]}…" if fila["aviso"] else "")
            )
    finally:
        sesion.close()

    with open(salida / "banco.csv", "w", newline="", encoding="utf-8-sig") as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=COLUMNAS, delimiter=";")
        escritor.writeheader()
        escritor.writerows(filas)
    print(f"\n{len(filas)} prueba(s). Tabla y hojas en {salida}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
