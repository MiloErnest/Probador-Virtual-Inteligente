"""Rehace, gratis, los mosaicos del catálogo que exageran la trama (Ep6-Hu12).

EL PROBLEMA
-----------
Los mosaicos sintetizados con IA de algunas telas de demostración salieron con
el tejido mucho más marcado de lo que es (limitación 41 del estado del
proyecto): la franela, que es una lana CEPILLADA, salía como cestería; el
tafetán de una seda de 90 g, con una trama de saco (limitación 38).

CÓMO SE MIDE «EXAGERADO»
------------------------
Contraste fino: la desviación de la luminancia menos su versión desenfocada
(σ = 4 px), entre su media. Medido el 05/12/2026 sobre el catálogo:

- Las telas lisas REALES de la tienda, sacadas de sus fotos
  (`seed_telas_reales`), dan 0,016–0,020. Es lo que mide una tela lisa de
  verdad, fotografiada a esta escala.
- Popelín azul 0,116, franela 0,120, tafetán 0,172: seis a nueve veces más.
- Lino terracota 0,136 frente a 0,088 del lino crudo: es LA MISMA tela en
  otro color, y tiene que tener el mismo relieve.

CÓMO SE CORRIGE, SIN IA
-----------------------
Se separa el mosaico en su base (desenfocada, σ = 32 px: el color y las
manchas grandes) y su detalle (el hilo y la «cestería»), y el detalle se
multiplica por un factor menor que 1, buscado para que el contraste fino quede
en el objetivo. El desenfoque se hace con la FFT, que es CIRCULAR: el mosaico
sigue repitiéndose sin junta por construcción, y se comprueba con
`medir_junta`.

El objetivo de las lisas finas es 0,03, no 0,02: un poco de hilo hace falta
para que la sombra de la prenda caiga sobre tela y no sobre pintura (ver
`scripts/tejidos.py`). La base va a σ = 32 y no a 12: con 12, la franela
conservaba los bloques de la cestería, que son más anchos que el hilo (se miró
el antes y el después de las dos). El popelín blanco va a 0,02, el de la tela
lisa blanca real (0,019): sobre blanco, con 0,03 la cestería se seguía viendo.

    python -m scripts.suavizar_trama              # simulacro: mide y dice
    python -m scripts.suavizar_trama --aplicar    # guarda los nuevos

El mosaico viejo NO se borra: se dice su clave, por si hay que volver atrás.
"""

from __future__ import annotations

import io
import sys

import numpy as np
from PIL import Image

from app.core.database import SessionLocal
from app.models.fabric import Fabric
from app.services.storage import FOLDER_FABRICS, get_storage
from app.textil.tejido_ia import medir_junta

#: Nombre de la tela -> contraste fino objetivo. Solo las que exageran.
OBJETIVOS: dict[str, float] = {
    "Popelín de algodón blanco": 0.02,
    "Popelín de algodón azul francia": 0.03,
    "Franela de lana gris marengo": 0.03,
    "Tafetán de seda burdeos": 0.03,
    # La misma tela que el lino crudo: su mismo relieve.
    "Lino lavado terracota": 0.088,
}

SIGMA_MEDIDA = 4.0
SIGMA_BASE = 32.0
JUNTA_MAXIMA = 3.0  # el mismo tope que las pruebas y `tela_propia`


def _desenfocar(px: np.ndarray, sigma: float) -> np.ndarray:
    """Desenfoque gaussiano circular (por FFT), canal a canal."""
    alto, ancho = px.shape[:2]
    fy = np.fft.fftfreq(alto)[:, None]
    fx = np.fft.fftfreq(ancho)[None, :]
    filtro = np.exp(-2 * (np.pi**2) * (sigma**2) * (fx**2 + fy**2))
    if px.ndim == 2:
        return np.real(np.fft.ifft2(np.fft.fft2(px) * filtro))
    return np.stack([_desenfocar(px[..., c], sigma) for c in range(px.shape[2])], axis=-1)


def contraste_fino(px: np.ndarray) -> float:
    luz = px.mean(axis=2)
    return float((luz - _desenfocar(luz, SIGMA_MEDIDA)).std() / max(luz.mean(), 1e-6))


def suavizar(px: np.ndarray, objetivo: float) -> tuple[np.ndarray, float]:
    """Atenúa el detalle hasta el contraste objetivo. Devuelve (píxeles, factor)."""
    base = _desenfocar(px, SIGMA_BASE)
    detalle = px - base
    bajo, alto = 0.0, 1.0
    for _ in range(30):  # bisección: el contraste crece con el factor
        medio = (bajo + alto) / 2
        if contraste_fino(np.clip(base + medio * detalle, 0, 1)) > objetivo:
            alto = medio
        else:
            bajo = medio
    return np.clip(base + bajo * detalle, 0, 1), bajo


def main() -> int:
    aplicar = "--aplicar" in sys.argv
    almacen = get_storage()
    with SessionLocal() as sesion:
        telas = (
            sesion.query(Fabric)
            .filter(Fabric.owner_id.is_(None), Fabric.name.in_(list(OBJETIVOS)))
            .order_by(Fabric.id)
            .all()
        )
        print(f"{len(telas)} tela(s). {'APLICANDO' if aplicar else 'Simulacro'}.\n")
        for tela in telas:
            original = Image.open(io.BytesIO(almacen.read(tela.texture_key))).convert("RGB")
            px = np.asarray(original, dtype=np.float64) / 255.0
            antes = contraste_fino(px)
            objetivo = OBJETIVOS[tela.name]
            if antes <= objetivo:
                print(f"  #{tela.id} {tela.name}: {antes:.3f}, ya está bien.")
                continue
            nuevo_px, factor = suavizar(px, objetivo)
            nuevo = Image.fromarray(np.round(nuevo_px * 255).astype(np.uint8))
            despues = contraste_fino(nuevo_px)
            junta_antes, junta = medir_junta(original), medir_junta(nuevo)
            print(
                f"  #{tela.id} {tela.name}: fino {antes:.3f} -> {despues:.3f} "
                f"(detalle x{factor:.2f}) · junta {junta_antes:.2f} -> {junta:.2f}"
            )
            if junta > JUNTA_MAXIMA:
                print("      SE DESCARTA: la unión se notaría al repetir.")
                continue
            if not aplicar:
                continue
            buffer = io.BytesIO()
            nuevo.save(buffer, format="PNG", optimize=True)
            vieja = tela.texture_key
            tela.texture_key = almacen.save(
                buffer.getvalue(), folder=FOLDER_FABRICS, extension=".png"
            )
            if tela.photo_key == vieja:
                tela.photo_key = tela.texture_key
            sesion.add(tela)
            sesion.commit()
            print(f"      guardado; el anterior sigue en {vieja}")
        if not aplicar:
            print("\nNada guardado. Repite con --aplicar.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
