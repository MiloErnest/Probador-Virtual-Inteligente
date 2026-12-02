"""Qué tipo de prenda es, mirando la forma de su recorte (Ep11-Hu19).

POR QUÉ
-------
El probador necesita saber si la prenda es de arriba, de abajo o un vestido:
eso decide qué ropa de la foto se cambia y cómo se encuadra. Hasta el
20/11/2026 la pantalla lo adivinaba por el NOMBRE, y las prendas se llaman
como su archivo: en la cuenta de desarrollo, un vestido largo negro se llama
«d5ac791dd382883d69d9283a2fc97ded.jpg» y se proponía como «parte de arriba».
Probado así, el modelo lo recorta a blusa, y se gasta una prueba de la cuota.

No hay modelo que lo haga, pero la forma lo dice casi siempre, y el recorte
ya está calculado y guardado para cada prenda.

LO QUE SE MIDE (20/11/2026, las 6 prendas del taller y las 5 de ejemplo)
----------------------------------------------------------------------
Sobre la caja del recorte: el alargamiento (alto entre ancho), qué parte del
ancho ocupa la prenda arriba (5–25 % del alto) y abajo (80–98 %), y si en el
cuarto de abajo hay prenda en el centro o se abre en dos piernas.

=====================  ========  ======  ======  ============
prenda                 alto/anc  arriba  abajo   centro abajo
=====================  ========  ======  ======  ============
camisetas y camisas    1,16-1,27  0,64-0,80  0,58-0,83  0,86-1,00
chaqueta corta         0,92      0,54    0,29    0,00
vaquero                2,47      0,94    0,64    0,00
vestido largo          2,97      0,73    0,49    0,96
vestidos de boceto     1,24-1,27  0,23-0,29  0,83-0,84  0,93-0,95
=====================  ========  ======  ======  ============

- Muy alargada (≥ 1,6): si se abre en dos piernas es de abajo; si no, es un
  vestido (o un abrigo largo, que el probador también tiene que tratar
  como de cuerpo entero para no cortarlo).
- Estrecha arriba y ancha abajo (< 0,40 y ≥ 0,70): un vestido de corte
  sirena o de vuelo, con el cuerpo ceñido.
- Ancha arriba (≥ 0,50), no muy alargada (≤ 1,45) y sin ensancharse hacia
  abajo más de 0,25: hombros y mangas, de arriba. Sin lo último, una falda
  (cintura más o menos ancha, bajo mucho más ancho) salía «de arriba».
- Lo demás —una falda, que no había con qué medir; una prenda rara— no se
  decide: devuelve `None` y manda el nombre o la persona.
"""

from __future__ import annotations

import numpy as np
from PIL import Image

from app.models.try_on import GarmentCategory

ALARGADA = 1.6
PIERNAS = 0.3
ESTRECHA_ARRIBA = 0.40
ANCHA_ABAJO = 0.70
ANCHA_ARRIBA = 0.50
POCO_ALARGADA = 1.45
#: Lo más que una prenda de arriba se ensancha de arriba abajo (la camisa
#: marrón: de 0,64 a 0,82). Una falda, de la cintura al bajo, mucho más.
ENSANCHE_MAXIMO = 0.25


def medidas(mascara: Image.Image) -> dict[str, float] | None:
    """Las cuatro medidas de la cabecera, o `None` si no hay recorte."""
    m = np.asarray(mascara.convert("L")) > 127
    if m.sum() < 100:
        return None
    ys, xs = np.nonzero(m)
    m = m[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    alto, ancho = m.shape
    filas = m.sum(axis=1) / ancho

    def tramo(desde: float, hasta: float) -> float:
        return float(
            filas[int(desde * alto) : max(int(hasta * alto), int(desde * alto) + 1)].mean()
        )

    cuarto = m[int(0.75 * alto) :]
    return {
        "alargada": alto / ancho,
        "arriba": tramo(0.05, 0.25),
        "abajo": tramo(0.80, 0.98),
        "centro_abajo": float(cuarto[:, int(0.42 * ancho) : int(0.58 * ancho)].mean()),
    }


def categoria_por_forma(mascara: Image.Image) -> GarmentCategory | None:
    """La categoría que propone la forma, o `None` si no lo tiene claro."""
    f = medidas(mascara)
    if f is None:
        return None
    if f["alargada"] >= ALARGADA:
        return GarmentCategory.BOTTOM if f["centro_abajo"] < PIERNAS else GarmentCategory.FULL
    if f["arriba"] < ESTRECHA_ARRIBA and f["abajo"] >= ANCHA_ABAJO:
        return GarmentCategory.FULL
    if (
        f["arriba"] >= ANCHA_ARRIBA
        and f["alargada"] <= POCO_ALARGADA
        and f["abajo"] - f["arriba"] <= ENSANCHE_MAXIMO
    ):
        return GarmentCategory.TOP
    return None
