"""Equilibrio de tiras radiales con resortes de flexión y carga gravitatoria.

Longitudes de cálculo en metros, salida en centímetros. La zona apoyada es
horizontal. El anillo libre se divide en tiras inextensibles articuladas.
La ondulación angular aproxima los pliegues sin resolver contacto tela-tela.
"""

from functools import lru_cache

import numpy as np
from PIL import Image, ImageDraw

# Referencias ilustrativas (gramaje en g/m², longitud de flexión en cm).
# Los gramajes proceden de las muestras del catálogo; las longitudes son
# hipótesis. A igual tejido, se mantiene la rigidez de referencia y el peso
# de la muestra determina la carga real sobre el soporte.
REFERENCIAS = {
    "seda": (90, 0.9),
    "denim": (400, 4.0),
    "lona": (400, 4.0),
    "lino": (190, 2.5),
    "lana": (320, 1.8),
    "algodón": (120, 2.0),
}
# Manual Cusick 665: muestra estándar de 30 cm sobre soporte de 18 cm.
SOPORTE, RADIO = 0.09, 0.15


@lru_cache(maxsize=64)
def simular(gramaje: int, composicion: str, nombre: str) -> dict:
    if gramaje <= 0:
        raise ValueError("La ficha necesita un gramaje positivo para estimar la caída.")
    ficha = f"{nombre} {composicion}".casefold()
    referencia, longitud = next(
        (v for k, v in REFERENCIAS.items() if k in ficha), REFERENCIAS["algodón"]
    )
    peso = gramaje * 9.80665 / 1000
    rigidez = (referencia * 9.80665 / 1000) * (longitud / 100) ** 3  # Relación de Peirce: G = W c³.
    segmentos, sectores = 12, 72
    paso = (RADIO - SOPORTE) / segmentos
    angulo = np.arange(sectores) * 2 * np.pi / sectores
    # Aproximación periódica del acoplamiento entre tiras vecinas.
    rigidez_local = rigidez * (1 + 0.52 * np.cos(6 * angulo))
    inclinacion = np.zeros((segmentos, sectores))
    # Momentos de la carga distribuida alrededor de cada articulación.
    for _ in range(120):
        horizonte = paso * np.cos(inclinacion)
        carga = peso * paso * (segmentos - np.arange(segmentos) - 0.5)
        momento = np.cumsum((horizonte * carga[:, None])[::-1], axis=0)[::-1]
        objetivo = np.minimum(np.cumsum(momento * paso / rigidez_local, axis=0), np.pi / 2)
        inclinacion += 0.08 * (objetivo - inclinacion)
    # Al caer, el borde no puede perder perímetro. Levantamos seis lóbulos
    # hasta recuperar la longitud de la circunferencia en la malla espacial.
    patron = (1 + np.cos(6 * angulo)) / 2
    objetivo_borde = 2 * sectores * RADIO * np.sin(np.pi / sectores)
    bajo, alto = 0.0, 1.0
    for _ in range(24):
        amplitud = (bajo + alto) / 2
        pendiente = inclinacion * (1 - amplitud * patron)
        radios = SOPORTE + np.cumsum(paso * np.cos(pendiente), axis=0)
        alturas = -np.cumsum(paso * np.sin(pendiente), axis=0)
        borde = np.stack(
            [radios[-1] * np.cos(angulo), alturas[-1], radios[-1] * np.sin(angulo)], axis=1
        )
        perimetro = np.linalg.norm(borde - np.roll(borde, 1, axis=0), axis=1).sum()
        if perimetro < objetivo_borde:
            bajo = amplitud
        else:
            alto = amplitud
    radios = np.vstack([np.full(sectores, SOPORTE), radios])
    alturas = np.vstack([np.zeros(sectores), alturas])
    puntos = [[0.0, 0.0, 0.0]]
    uv = [[0.0, 0.0]]
    caras = []
    for fila, (radio, altura) in enumerate(zip(radios, alturas, strict=True)):
        for j, theta in enumerate(angulo):
            x, z = np.cos(theta), np.sin(theta)
            puntos.append([100 * radio[j] * x, 100 * altura[j], 100 * radio[j] * z])
            plano = 100 * (SOPORTE + paso * fila)
            uv.append([plano * x, plano * z])
            a = 1 + fila * sectores + j
            b = 1 + fila * sectores + (j + 1) % sectores
            if fila:
                caras.extend([[a - sectores, b, a], [a - sectores, b - sectores, b]])
            else:
                caras.append([0, b, a])
    # La silueta no se repliega radialmente: basta rasterizar el anillo exterior.
    escala = 1023 / (200 * RADIO)
    mascara = Image.new("1", (1024, 1024))
    contorno = [(511.5 + x * escala, 511.5 + z * escala) for x, _, z in puntos[-sectores:]]
    ImageDraw.Draw(mascara).polygon(contorno, fill=1)
    area = np.count_nonzero(np.asarray(mascara)) / (100 * escala) ** 2
    cc = 100 * (area - np.pi * SOPORTE**2) / (np.pi * (RADIO**2 - SOPORTE**2))
    return {
        "vertices": np.round(puntos, 4).tolist(),
        "uv": np.round(uv, 4).tolist(),
        "indices": np.ravel(caras).tolist(),
        "coefficient": round(float(np.clip(cc, 0, 100)), 1),
    }
