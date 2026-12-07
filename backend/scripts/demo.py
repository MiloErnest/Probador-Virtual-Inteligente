"""La demostración publicada: el catálogo que lleva y la cuenta con la que se entra.

Ejecutar desde `backend/`:

    python -m scripts.demo exportar     # en este equipo: el catálogo -> despliegue/catalogo/
    python -m scripts.demo sembrar      # en la demo: catálogo + cuenta de demostración

POR QUÉ EXPORTAR EL CATÁLOGO Y NO VOLVER A GENERARLO
----------------------------------------------------
Los mosaicos fotográficos del catálogo se pagaron una vez por tela
(`scripts/telas_fotograficas.py`) y los estampados reconstruidos, también. La
demostración no tiene que pagarlos otra vez ni enseñar los procedurales: se
lleva los archivos ya hechos. `exportar` los copia, con su ficha, a
`despliegue/catalogo/` (fuera de git: son ~46 MB de imágenes), y `sembrar` los
da de alta en una base vacía.

LA CUENTA DE DEMOSTRACIÓN (Ep12-Hu12)
-------------------------------------
Quien abre la demo entra con una cuenta que ya tiene trabajo hecho: las cinco
prendas de ejemplo de `assets/prendas-de-ejemplo/`, una tela propia sacada de
una foto de la tienda, y pruebas de tela ya resueltas, una marcada como
elegida y con su nota. Así el producto se ve funcionando desde el primer
minuto.

- **Sin fotos de personas reales.** El probador se prueba con una foto propia.
- **La contraseña no está en el código**: sale de `DEMO_PASSWORD` (un secreto
  del Space). Sin ella, `sembrar` no crea la cuenta y lo dice.
- **El correo va verificado**: no hay buzón que reciba el enlace.
- **Si la cuenta ya existe, se conserva** (Ep12-Hu11): con la base fuera del
  Space sobrevive a los reinicios, y rehacerla borraría lo que se subió con
  ella. Solo se le pone la contraseña del secreto. Con `DEMO_REHACER=true` se
  borra con todo lo suyo (`UserRepository.delete_everything`) y se crea de
  nuevo, como antes. Con el disco efímero de siempre la base llega vacía y no
  cambia nada.

Las pruebas se resuelven con el motor determinista, aquí mismo y sin cola: es
el mismo código que corre en segundo plano cuando las pide la pantalla.
"""

from __future__ import annotations

import argparse
import io
import json
import os
import shutil
import sys
import time
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path

from PIL import Image
from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.fabric import Fabric, FabricPattern
from app.models.garment_upload import GarmentKind, GarmentStatus, GarmentUpload
from app.repositories.fabric import FabricRepository
from app.repositories.fabric_trial import FabricTrialRepository
from app.repositories.garment_upload import GarmentUploadRepository
from app.repositories.user import UserRepository
from app.schemas.fabric_trial import TrialCreate, TrialUpdate
from app.services.fabric import FabricService
from app.services.fabric_trial import FabricTrialService
from app.services.garment_upload import GarmentUploadService
from app.services.storage import FOLDER_FABRICS, FOLDER_MASKS, FOLDER_UPLOADS, get_storage
from app.textil import segmentar_prenda
from app.textil.boceto_ia import parecido_de_silueta

BACKEND = Path(__file__).resolve().parents[1]
RAIZ = BACKEND.parent

CATALOGO = RAIZ / "despliegue" / "catalogo"
PRENDAS = RAIZ / "assets" / "prendas-de-ejemplo"
TELA_PROPIA = BACKEND / "scripts" / "muestras" / "floral_acuarela.webp"

#: Lo que se copia de cada tela. Las claves de archivo van aparte.
CAMPOS = (
    "name",
    "reference",
    "description",
    "composition",
    "weight_gsm",
    "tile_width_cm",
    "width_cm",
    "price_per_meter",
    "currency",
    "color_name",
    "color_hex",
    "pattern",
    "default_repeat",
    "active",
)

#: Las prendas de ejemplo, con el nombre con que aparecen en el taller.
PRENDAS_DE_EJEMPLO = {
    "camiseta-blanca.jpg": "Camiseta blanca",
    "camisa-marron.jpg": "Camisa de manga larga",
    "chaqueta-cuero-negra.jpg": "Chaqueta de cuero",
    "jersey-gris-mujer.jpg": "Jersey de punto",
    "vaquero-hombre.jpg": "Vaquero",
}

#: Qué telas se prueban en cada prenda. Por nombre: el id cambia de una base a otra.
PRUEBAS = {
    "Camiseta blanca": [
        "Vichy rojo",
        "Rayas marineras",
        "Estampado floral acuarela",
        "Lino lavado terracota",
    ],
    "Camisa de manga larga": ["Popelín de algodón azul francia", "Vichy azul marino"],
    "Chaqueta de cuero": ["Denim 12 oz índigo", "Franela de lana gris marengo"],
    "Jersey de punto": ["Punto de algodón verde oliva", "Raya ancha azul rey y blanco"],
}

#: Los bocetos del taller que lleva la demostración, YA convertidos en prenda:
#: esa generación se pagó una vez, en el equipo de desarrollo, y la demo no la
#: repite. Por id de la base LOCAL, porque `exportar` solo corre allí.
#:
#: `recorte` (fracciones de ancho y alto) se queda con una parte del dibujo. La
#: lámina de la chaqueta trae cuatro vistas —dos chaquetas, de frente y de
#: espalda— y la prenda se generó de la primera: contra la lámina entera la
#: silueta coincide en un 0,36 y la pantalla avisaría de que no se parece;
#: contra su vista, en un 0,85 (medido el 30/11/2026, con `parecido_de_silueta`).
BOCETOS = [
    {"id": 6, "nombre": "Vestido de noche", "recorte": None},
    {"id": 7, "nombre": "Chaqueta corta", "recorte": (0.0, 0.0, 0.5, 0.5)},
]

#: Telas probadas sobre las prendas de los bocetos (motor determinista, gratis).
PRUEBAS_DE_BOCETOS = {
    "Vestido de noche": [
        "Tafetán de seda burdeos",
        "Estampado palmeras sobre azul (reconstruido)",
        "Estampado floral acuarela",
    ],
    "Chaqueta corta": [
        "Lino lavado terracota",
        "Vichy azul marino",
        "Franela de lana gris marengo",
    ],
}

#: Una prueba elegida, con su nota, para que la galería y la comparación no salgan vacías.
ELEGIDA = ("Camiseta blanca", "Vichy rojo", "Para la colección de verano: pedir 12 m.")

NOMBRE_TELA_PROPIA = "Floral de la tienda (foto del taller)"


# --- exportar ---------------------------------------------------------------


def exportar(destino: Path) -> None:
    """Copia el catálogo público (ficha + foto + mosaico) a `destino`."""
    storage = get_storage()
    if destino.exists():
        shutil.rmtree(destino)
    (destino / "imagenes").mkdir(parents=True)

    telas = []
    with SessionLocal() as session:
        consulta = select(Fabric).where(Fabric.owner_id.is_(None)).order_by(Fabric.id)
        for tela in session.scalars(consulta):
            ficha = {campo: getattr(tela, campo) for campo in CAMPOS}
            ficha["pattern"] = tela.pattern.value
            if ficha["tile_width_cm"] is not None:
                ficha["tile_width_cm"] = float(ficha["tile_width_cm"])
            if isinstance(ficha["price_per_meter"], Decimal):
                ficha["price_per_meter"] = float(ficha["price_per_meter"])
            for clave_bd, clave_json in (("photo_key", "foto"), ("texture_key", "mosaico")):
                clave = getattr(tela, clave_bd)
                if not clave:
                    ficha[clave_json] = None
                    continue
                nombre = clave.replace("/", "_")
                (destino / "imagenes" / nombre).write_bytes(storage.read(clave))
                ficha[clave_json] = nombre
            telas.append(ficha)

    (destino / "catalogo.json").write_text(
        json.dumps(
            {"exportado": datetime.now(UTC).isoformat(), "telas": telas},
            ensure_ascii=False,
            indent=1,
        ),
        encoding="utf-8",
    )
    peso = sum(f.stat().st_size for f in (destino / "imagenes").iterdir()) / 1e6
    print(f"{len(telas)} telas exportadas a {destino} ({peso:.1f} MB de imágenes).")
    _exportar_bocetos(storage, destino / "bocetos")


def _exportar_bocetos(storage, destino: Path) -> None:
    """Copia los BOCETOS ya generados: el dibujo, la prenda y su recorte."""
    destino.mkdir(parents=True)
    fichas = []
    with SessionLocal() as session:
        for b in BOCETOS:
            prenda = session.get(GarmentUpload, b["id"])
            if (
                prenda is None
                or prenda.kind is not GarmentKind.SKETCH
                or prenda.status is not GarmentStatus.READY
            ):
                raise SystemExit(
                    f"El boceto {b['id']} no existe en esta base o no tiene su prenda generada."
                )
            n = len(fichas) + 1
            dibujo = Image.open(io.BytesIO(storage.read(prenda.sketch_key))).convert("RGB")
            parecido = prenda.similarity
            if b["recorte"]:
                x0, y0, x1, y1 = b["recorte"]
                w, h = dibujo.size
                dibujo = dibujo.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))
                mascara = Image.open(io.BytesIO(storage.read(prenda.mask_key)))
                parecido = round(
                    parecido_de_silueta(segmentar_prenda(dibujo, boceto=True).mascara, mascara), 4
                )
            dibujo.save(destino / f"{n}-boceto.jpg", quality=92)
            (destino / f"{n}-prenda.jpg").write_bytes(storage.read(prenda.image_key))
            (destino / f"{n}-mascara.png").write_bytes(storage.read(prenda.mask_key))
            fichas.append(
                {
                    "nombre": b["nombre"],
                    "boceto": f"{n}-boceto.jpg",
                    "prenda": f"{n}-prenda.jpg",
                    "mascara": f"{n}-mascara.png",
                    "mask_coverage": prenda.mask_coverage,
                    "mask_suspect": prenda.mask_suspect,
                    "width": prenda.width,
                    "height": prenda.height,
                    "similarity": parecido,
                    "provider": prenda.provider,
                    "tokens_used": prenda.tokens_used,
                    "shape_category": prenda.shape_category,
                }
            )
            print(f"Boceto «{b['nombre']}»: parecido de silueta {parecido:.2f}.")
    (destino / "bocetos.json").write_text(
        json.dumps({"bocetos": fichas}, ensure_ascii=False, indent=1), encoding="utf-8"
    )


def _importar_bocetos(session, storage, origen: Path, user_id: int) -> dict[str, int]:
    """Da de alta en la cuenta los bocetos exportados. Devuelve {nombre: id}."""
    archivo = origen / "bocetos.json"
    if not archivo.is_file():
        print("Sin bocetos exportados: la cuenta va sin ellos.")
        return {}
    repo = GarmentUploadRepository(session)
    ids = {}
    for f in json.loads(archivo.read_text(encoding="utf-8"))["bocetos"]:
        guardar = lambda nombre, carpeta, f=f: storage.save(  # noqa: E731
            (origen / f[nombre]).read_bytes(), folder=carpeta, extension=Path(f[nombre]).suffix
        )
        prenda = repo.create(
            user_id=user_id,
            name=f["nombre"],
            kind=GarmentKind.SKETCH,
            status=GarmentStatus.READY,
            sketch_key=guardar("boceto", FOLDER_UPLOADS),
            image_key=guardar("prenda", FOLDER_UPLOADS),
            mask_key=guardar("mascara", FOLDER_MASKS),
            **{
                c: f[c]
                for c in (
                    "mask_coverage",
                    "mask_suspect",
                    "width",
                    "height",
                    "similarity",
                    "provider",
                    "tokens_used",
                    "shape_category",
                )
            },
        )
        ids[f["nombre"]] = prenda.id
    return ids


# --- sembrar ----------------------------------------------------------------


def _importar_catalogo(session, storage, origen: Path) -> int:
    """Da de alta las telas de `origen` que aún no estén. Devuelve cuántas añadió."""
    archivo = origen / "catalogo.json"
    if not archivo.is_file():
        raise SystemExit(
            f"No hay catálogo exportado en {origen}. En el equipo de desarrollo:\n"
            "    python -m scripts.demo exportar"
        )
    datos = json.loads(archivo.read_text(encoding="utf-8"))
    nuevas = 0
    for ficha in datos["telas"]:
        existe = session.scalar(
            select(Fabric).where(Fabric.owner_id.is_(None), Fabric.name == ficha["name"])
        )
        if existe is not None:
            continue
        claves = {}
        for clave_json, clave_bd in (("foto", "photo_key"), ("mosaico", "texture_key")):
            nombre = ficha.get(clave_json)
            if nombre:
                contenido = (origen / "imagenes" / nombre).read_bytes()
                claves[clave_bd] = storage.save(
                    contenido, folder=FOLDER_FABRICS, extension=Path(nombre).suffix or ".png"
                )
        valores = {campo: ficha[campo] for campo in CAMPOS if campo != "tile_width_cm"}
        valores["tile_width_cm"] = ficha.get("tile_width_cm")
        valores["pattern"] = FabricPattern(valores["pattern"])
        session.add(Fabric(**valores, **claves, owner_id=None))
        nuevas += 1
    session.commit()
    return nuevas


def _cuenta_nueva(session, storage, email: str, password: str):
    """Borra la cuenta si existe (con todo lo suyo) y la crea verificada."""
    usuarios = UserRepository(session)
    anterior = usuarios.get_by_email(email)
    if anterior is not None:
        for clave in usuarios.delete_everything(anterior):
            storage.delete(clave)
    usuario = usuarios.create(
        name="Taller de demostración", email=email, password_hash=hash_password(password)
    )
    usuario.email_verified_at = datetime.now(UTC)
    return usuarios.save(usuario)


def _rehacer() -> bool:
    return os.environ.get("DEMO_REHACER", "").strip().lower() in ("1", "true", "si", "sí")


def _conservar_cuenta(session, email: str, password: str) -> bool:
    """Si la cuenta ya existe, le pone la contraseña del secreto y dice True."""
    usuarios = UserRepository(session)
    existente = usuarios.get_by_email(email)
    if existente is None:
        return False
    existente.password_hash = hash_password(password)
    if existente.email_verified_at is None:
        existente.email_verified_at = datetime.now(UTC)
    usuarios.save(existente)
    return True


def sembrar(catalogo: Path, prendas: Path, tela_propia: Path) -> None:
    storage = get_storage()
    storage.ensure_directories()
    inicio = time.perf_counter()

    with SessionLocal() as session:
        nuevas = _importar_catalogo(session, storage, catalogo)
        total = session.query(Fabric).filter(Fabric.owner_id.is_(None)).count()
        print(f"Catálogo: {total} telas ({nuevas} nuevas).")

        email = os.environ.get("DEMO_EMAIL", "demo@example.com").strip().lower()
        password = os.environ.get("DEMO_PASSWORD", "")
        if len(password) < 8:
            print(
                "Sin DEMO_PASSWORD (8 caracteres o más) no se crea la cuenta de "
                "demostración. Ponla como secreto del Space y reinícialo."
            )
            return

        # Con la base fuera del Space (Ep12-Hu11) la cuenta sobrevive a los
        # reinicios, y rehacerla en cada arranque borraría lo que se subió con
        # ella: se conserva, solo con la contraseña del secreto al día.
        # DEMO_REHACER=true la vuelve a sembrar desde cero.
        if not _rehacer() and _conservar_cuenta(session, email, password):
            print(f"Cuenta de demostración {email}: ya existía, se conserva con lo suyo.")
            return

        usuario = _cuenta_nueva(session, storage, email, password)

        telas = FabricService(FabricRepository(session), storage)
        propia = telas.create_own(
            usuario.id,
            name=NOMBRE_TELA_PROPIA,
            tipo=FabricPattern.PRINT,
            content=tela_propia.read_bytes(),
            max_bytes=settings.max_upload_bytes,
            composition="Por confirmar con la tienda",
        )

        taller = GarmentUploadService(
            GarmentUploadRepository(session), FabricTrialRepository(session), storage
        )
        mis_prendas = {}
        for archivo, nombre in PRENDAS_DE_EJEMPLO.items():
            prenda = taller.create(
                user_id=usuario.id,
                name=nombre,
                kind=GarmentKind.PHOTO,
                content=(prendas / archivo).read_bytes(),
                max_bytes=settings.max_upload_bytes,
                correo_verificado=True,
            )
            mis_prendas[nombre] = prenda.id
        bocetos = _importar_bocetos(session, storage, catalogo / "bocetos", usuario.id)
        mis_prendas.update(bocetos)

        pruebas = FabricTrialService(
            FabricTrialRepository(session),
            GarmentUploadRepository(session),
            FabricRepository(session),
            storage,
        )
        por_nombre = {
            t.name: t.id for t in session.scalars(select(Fabric).where(Fabric.owner_id.is_(None)))
        }
        plan = {p: list(ts) for p, ts in PRUEBAS.items()}
        plan.update({p: list(ts) for p, ts in PRUEBAS_DE_BOCETOS.items() if p in bocetos})
        hechas, fallidas = 0, []
        for prenda, nombres in plan.items():
            ids = [(n, por_nombre.get(n)) for n in nombres]
            if prenda == "Camiseta blanca":
                ids.append((NOMBRE_TELA_PROPIA, propia.id))
            for nombre_tela, tela_id in ids:
                if tela_id is None:
                    fallidas.append(f"{prenda} × {nombre_tela} (la tela no está en el catálogo)")
                    continue
                prueba = pruebas.create(
                    usuario.id,
                    TrialCreate(garment_upload_id=mis_prendas[prenda], fabric_id=tela_id),
                    correo_verificado=True,
                )
                pruebas.process(prueba.id)
                resultado = pruebas.get(prueba.id, usuario.id)
                if resultado.status.value != "completed":
                    fallidas.append(f"{prenda} × {nombre_tela}: {resultado.error_message}")
                    continue
                hechas += 1
                if (prenda, nombre_tela) == ELEGIDA[:2]:
                    pruebas.update(
                        prueba.id, usuario.id, TrialUpdate(is_favorite=True, notes=ELEGIDA[2])
                    )

    segundos = time.perf_counter() - inicio
    print(
        f"Cuenta de demostración {email}: {len(mis_prendas)} prendas, 1 tela propia, "
        f"{hechas} pruebas hechas ({segundos:.0f} s)."
    )
    for f in fallidas:
        print(f"  NO SALIÓ: {f}")
    if fallidas:
        sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = parser.add_subparsers(dest="orden", required=True)

    p = sub.add_parser("exportar", help="copia el catálogo de esta base a una carpeta")
    p.add_argument("--destino", type=Path, default=CATALOGO)

    p = sub.add_parser("sembrar", help="catálogo + cuenta de demostración en esta base")
    p.add_argument("--catalogo", type=Path, default=CATALOGO)
    p.add_argument("--prendas", type=Path, default=PRENDAS)
    p.add_argument("--tela-propia", type=Path, default=TELA_PROPIA)

    args = parser.parse_args()
    if args.orden == "exportar":
        exportar(args.destino)
    else:
        sembrar(args.catalogo, args.prendas, args.tela_propia)


if __name__ == "__main__":
    main()
