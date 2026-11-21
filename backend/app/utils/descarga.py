"""Nombres de archivo para descargar una imagen (Ep11-Hu23).

Una modista descarga la prueba para mandársela a su clienta: el archivo tiene
que decir qué es («prueba-vestido-de-noche-lino-azul-2026-11-20.jpg»), no
llamarse como la clave interna del almacenamiento.
"""

from __future__ import annotations

import re
import unicodedata
from datetime import datetime
from urllib.parse import quote


def trozo(texto: str | None, largo: int = 40) -> str:
    """Un trozo de nombre de archivo: sin tildes, sin espacios, en minúsculas."""
    if not texto:
        return ""
    sin_tildes = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    # La extensión del archivo original no dice nada («camiseta5.webp»).
    sin_tildes = re.sub(r"\.(jpe?g|png|webp)$", "", sin_tildes, flags=re.IGNORECASE)
    limpio = re.sub(r"[^a-z0-9]+", "-", sin_tildes.lower()).strip("-")
    return limpio[:largo].strip("-")


def nombre_de_archivo(*partes: str | None, fecha: datetime | None, extension: str) -> str:
    trozos = [t for t in (trozo(p) for p in partes) if t]
    if fecha is not None:
        trozos.append(fecha.strftime("%Y-%m-%d"))
    return "-".join(trozos or ["imagen"]) + extension


def cabecera_de_descarga(nombre: str) -> str:
    """`Content-Disposition` para que el navegador lo guarde con ese nombre."""
    return f"attachment; filename=\"{nombre}\"; filename*=UTF-8''{quote(nombre)}"
