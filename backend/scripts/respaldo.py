"""Copia de seguridad de la base de datos y de las imágenes, con un comando (Ep12-Hu7).

QUÉ DEJA
--------
Una carpeta con la fecha y la hora, con dos archivos:

- `vfit.dump`: la base entera en el formato propio de PostgreSQL (`pg_dump
  -Fc`), comprimido y restaurable tabla a tabla.
- `storage.zip`: las imágenes (fotos, prendas, telas, pruebas). Sin
  `storage/banco/`, que se regenera con `scripts.banco_probador`.

Por defecto, en `%USERPROFILE%\\Respaldos-TRAMA`: FUERA del repositorio (lleva
fotos de personas y los hashes de las contraseñas) y FUERA de OneDrive, que
la sincronizaría a la nube sin que nadie lo haya decidido. Para sacarla del
equipo —que es lo que protege de que el equipo falle— se le da otra carpeta,
por ejemplo un USB: `python -m scripts.respaldo E:\\respaldos`.

La contraseña de la base sale de `DATABASE_URL` (el `.env` de siempre) y se
le pasa a `pg_dump` por la variable `PGPASSWORD`, nunca por la línea de
órdenes, que se ve en la lista de procesos.

RESTAURAR
---------
    pg_restore --clean --if-exists -h localhost -U vfit -d vfit vfit.dump
    (y descomprimir storage.zip sobre backend\\storage)

    python -m scripts.respaldo [carpeta]
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import zipfile
from datetime import datetime
from pathlib import Path

from sqlalchemy.engine import make_url

from app.core.config import settings

CANDIDATOS_PG_DUMP = [
    r"C:\Program Files\PostgreSQL\16\bin\pg_dump.exe",
    r"C:\Program Files\PostgreSQL\17\bin\pg_dump.exe",
    r"C:\Program Files\PostgreSQL\15\bin\pg_dump.exe",
]


def _pg_dump() -> str:
    en_el_path = shutil.which("pg_dump")
    if en_el_path:
        return en_el_path
    for ruta in CANDIDATOS_PG_DUMP:
        if Path(ruta).exists():
            return ruta
    raise SystemExit("No encuentro pg_dump. Viene con PostgreSQL: añade su carpeta bin al PATH.")


def _tamano(ruta: Path) -> str:
    n = ruta.stat().st_size
    return f"{n / 1_048_576:.1f} MB" if n >= 1_048_576 else f"{n / 1024:.0f} KB"


def main() -> int:
    destino_base = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path(os.environ["USERPROFILE"]) / "Respaldos-TRAMA"
    )
    carpeta = destino_base / datetime.now().strftime("%Y-%m-%d_%H%M")
    carpeta.mkdir(parents=True, exist_ok=True)

    url = make_url(settings.DATABASE_URL)
    entorno = dict(os.environ, PGPASSWORD=url.password or "")
    volcado = carpeta / f"{url.database}.dump"
    orden = [
        _pg_dump(),
        "-Fc",
        "--no-owner",
        "-h",
        url.host or "localhost",
        "-p",
        str(url.port or 5432),
        "-U",
        url.username or "",
        "-f",
        str(volcado),
        url.database or "",
    ]
    hecho = subprocess.run(orden, env=entorno, capture_output=True, text=True)
    if hecho.returncode != 0:
        print(hecho.stderr.strip())
        print("\nNo se pudo volcar la base. ¿Está arrancado el servicio de PostgreSQL?")
        return 1
    print(f"  Base de datos   {volcado}  ({_tamano(volcado)})")

    almacen = Path(settings.STORAGE_DIR)
    comprimido = carpeta / "storage.zip"
    archivos = 0
    with zipfile.ZipFile(comprimido, "w", zipfile.ZIP_DEFLATED) as zz:
        for ruta in almacen.rglob("*"):
            relativa = ruta.relative_to(almacen)
            if ruta.is_file() and relativa.parts[0] != "banco":
                zz.write(ruta, relativa)
                archivos += 1
    print(f"  Imágenes        {comprimido}  ({archivos} archivos, {_tamano(comprimido)})")

    print(
        "\nPara restaurar:\n"
        f'  pg_restore --clean --if-exists -h localhost -U {url.username} -d {url.database} "{volcado}"\n'
        f"  y descomprimir storage.zip sobre {almacen}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
