"""De la foto de un boceto en papel a la hoja escaneada (Ep10-Hu8).

Quien dibuja en papel no tiene escáner: le hace una foto con el celular, en
ángulo, con la mesa alrededor y la sombra del propio teléfono encima. Esa foto
iba tal cual a la generación, que la interpreta entera —mesa incluida—.

Tres pasos, todos locales y sin coste:

1. **Encontrar la hoja.** El papel es la región clara más grande. Se busca su
   contorno de dos maneras —por brillo (Otsu) y por bordes (Canny)— porque cada
   una falla donde la otra no: sobre una mesa clara el brillo no separa, y con
   el dibujo pegado al borde los bordes se cortan. Se queda el cuadrilátero
   convexo más grande que ocupe al menos `AREA_MINIMA` de la foto.
2. **Enderezarla.** Homografía de las cuatro esquinas a un rectángulo con las
   proporciones medidas en la propia foto.
3. **Blanquear el papel.** Se divide cada canal por el brillo del PAPEL en ese
   punto. La sombra del celular es justo eso: el papel más oscuro en una zona.

   El brillo del papel no puede estimarse con un máximo local sin más: una
   zona coloreada con rotulador, más ancha que la ventana, se tomaría por papel
   en sombra y se borraría. Se estima por bloques con el percentil alto, y los
   bloques cuyo color NO es el del papel —cromaticidad lejos de la del papel—
   se rellenan desde los vecinos. La sombra cambia el brillo del papel, no su
   cromaticidad; el rotulador cambia las dos.

Si no se encuentra la hoja, la foto se devuelve sin deformar —solo se
blanquea— y se dice. Nunca se recorta a ciegas.
"""

from __future__ import annotations

import io
from dataclasses import dataclass
from enum import Enum

import cv2
import numpy as np
from PIL import Image, ImageOps

#: La hoja tiene que ocupar al menos esto de la foto. Por debajo, lo más
#: probable es que el cuadrilátero sea un trozo del dibujo, no el papel.
AREA_MINIMA = 0.20
#: Por encima de esto la foto ya ES la hoja (escaneada o recortada): no se deforma.
AREA_DE_FOTO_ENTERA = 0.95
#: Lado mayor de la imagen en la que se BUSCA la hoja. El enderezado se hace
#: después sobre la foto a resolución completa.
LADO_DE_DETECCION = 900
#: Lado mayor del resultado. Más no aporta a la generación y pesa.
LADO_MAXIMO = 2400
#: Margen que se recorta del borde de la hoja enderezada: el canto del papel y
#: la mesa que asoma si la esquina se estimó un píxel hacia fuera.
MARGEN = 0.012
#: Bloques del mapa de brillo del papel, a lo largo del lado mayor.
BLOQUES = 24
#: Distancia de cromaticidad (r, g normalizados) a partir de la cual un bloque
#: NO es papel. Medido en `tests/test_enderezar.py`: el papel en sombra se
#: queda por debajo de 0,01; el rotulador rojo da 0,15 o más.
LEJOS_DEL_PAPEL = 0.03
#: Lo que esté a menos de esto del brillo del papel se vuelve blanco puro: el
#: grano del papel y lo que queda de la sombra en su borde.
PUNTO_BLANCO = 0.88


class Hoja(str, Enum):
    ENCONTRADA = "encontrada"
    #: La foto ya era la hoja: solo se blanquea.
    YA_RECTA = "ya-recta"
    NO_ENCONTRADA = "no-encontrada"


@dataclass(frozen=True)
class Enderezado:
    png: bytes
    hoja: Hoja
    ancho: int
    alto: int


def _ordenar_esquinas(puntos: np.ndarray) -> np.ndarray:
    """Arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda."""
    p = puntos.reshape(4, 2).astype(np.float32)
    suma = p.sum(axis=1)
    resta = np.diff(p, axis=1).ravel()
    return np.array(
        [p[np.argmin(suma)], p[np.argmin(resta)], p[np.argmax(suma)], p[np.argmax(resta)]],
        dtype=np.float32,
    )


def _cuadrilatero(contorno: np.ndarray) -> np.ndarray | None:
    """Aproxima un contorno a cuatro esquinas, aflojando poco a poco."""
    perimetro = cv2.arcLength(contorno, True)
    envolvente = cv2.convexHull(contorno)
    for tolerancia in (0.02, 0.03, 0.045, 0.06, 0.08):
        aprox = cv2.approxPolyDP(envolvente, tolerancia * perimetro, True)
        if len(aprox) == 4 and cv2.isContourConvex(aprox):
            return aprox
    return None


def _candidatos(gris: np.ndarray) -> list[np.ndarray]:
    suave = cv2.GaussianBlur(gris, (5, 5), 0)
    lado = max(gris.shape)
    nucleo = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (lado // 60 | 1, lado // 60 | 1))

    # Por brillo: el papel es lo claro. El cierre tapa los trazos de dentro.
    _, claro = cv2.threshold(suave, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    claro = cv2.morphologyEx(claro, cv2.MORPH_CLOSE, nucleo, iterations=2)

    # Por bordes: el canto del papel contra la mesa.
    bordes = cv2.Canny(suave, 40, 120)
    bordes = cv2.dilate(bordes, cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5)))

    salida: list[np.ndarray] = []
    for mascara in (claro, bordes):
        contornos, _ = cv2.findContours(mascara, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for c in sorted(contornos, key=cv2.contourArea, reverse=True)[:5]:
            q = _cuadrilatero(c)
            if q is not None:
                salida.append(q)
    return salida


def encontrar_hoja(rgb: np.ndarray) -> tuple[np.ndarray | None, Hoja]:
    """Las cuatro esquinas de la hoja en coordenadas de `rgb`, o None."""
    alto, ancho = rgb.shape[:2]
    escala = LADO_DE_DETECCION / max(alto, ancho)
    escala = min(escala, 1.0)
    pequena = cv2.resize(
        rgb, (round(ancho * escala), round(alto * escala)), interpolation=cv2.INTER_AREA
    )
    gris = cv2.cvtColor(pequena, cv2.COLOR_RGB2GRAY)
    area_total = gris.shape[0] * gris.shape[1]

    mejor, mejor_area = None, 0.0
    for q in _candidatos(gris):
        area = cv2.contourArea(q) / area_total
        if area >= AREA_MINIMA and area > mejor_area:
            mejor, mejor_area = q, area

    if mejor is None:
        return None, Hoja.NO_ENCONTRADA
    if mejor_area >= AREA_DE_FOTO_ENTERA:
        return None, Hoja.YA_RECTA
    return _ordenar_esquinas(mejor) / escala, Hoja.ENCONTRADA


def _rectificar(rgb: np.ndarray, esquinas: np.ndarray) -> np.ndarray:
    tl, tr, br, bl = esquinas
    ancho = max(np.linalg.norm(tr - tl), np.linalg.norm(br - bl))
    alto = max(np.linalg.norm(bl - tl), np.linalg.norm(br - tr))
    factor = min(1.0, LADO_MAXIMO / max(ancho, alto))
    ancho, alto = max(1, round(ancho * factor)), max(1, round(alto * factor))
    destino = np.array(
        [[0, 0], [ancho - 1, 0], [ancho - 1, alto - 1], [0, alto - 1]], dtype=np.float32
    )
    matriz = cv2.getPerspectiveTransform(esquinas.astype(np.float32), destino)
    hoja = cv2.warpPerspective(
        rgb, matriz, (ancho, alto), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE
    )
    mx, my = round(ancho * MARGEN), round(alto * MARGEN)
    return hoja[my : alto - my, mx : ancho - mx]


def brillo_del_papel(rgb: np.ndarray) -> np.ndarray:
    """El color del papel en cada píxel (H×W×3, coma flotante 0–255)."""
    alto, ancho = rgb.shape[:2]
    lado_bloque = max(8, max(alto, ancho) // BLOQUES)
    filas, columnas = -(-alto // lado_bloque), -(-ancho // lado_bloque)
    f = rgb.astype(np.float32)
    luz = f.mean(axis=2)

    papel = np.zeros((filas, columnas, 3), np.float32)
    for i in range(filas):
        for j in range(columnas):
            trozo = f[
                i * lado_bloque : (i + 1) * lado_bloque, j * lado_bloque : (j + 1) * lado_bloque
            ]
            brillo = luz[
                i * lado_bloque : (i + 1) * lado_bloque, j * lado_bloque : (j + 1) * lado_bloque
            ]
            # Lo más claro del bloque: entre los trazos de lápiz asoma el papel.
            claros = trozo[brillo >= np.percentile(brillo, 90)]
            papel[i, j] = claros.mean(axis=0)

    # Cromaticidad: el color sin el brillo. La sombra no la cambia; la tinta, sí.
    suma = papel.sum(axis=2, keepdims=True) + 1e-6
    croma = (papel / suma)[..., :2]
    luz_bloques = papel.mean(axis=2)
    mas_claros = luz_bloques >= np.percentile(luz_bloques, 60)
    referencia = np.median(croma[mas_claros], axis=0)
    es_papel = np.linalg.norm(croma - referencia, axis=2) < LEJOS_DEL_PAPEL
    # Un bloque casi negro no es papel en sombra, es tinta cubriente.
    es_papel &= luz_bloques > 0.30 * np.median(luz_bloques[mas_claros])

    if not es_papel.all():
        if es_papel.any():
            hueco = (~es_papel).astype(np.uint8)
            canales = [
                cv2.inpaint(
                    np.clip(papel[..., c], 0, 255).astype(np.uint8), hueco, 3, cv2.INPAINT_TELEA
                ).astype(np.float32)
                for c in range(3)
            ]
            papel = np.stack(canales, axis=2)
        else:
            papel[:] = np.median(papel.reshape(-1, 3), axis=0)

    papel = cv2.resize(papel, (ancho, alto), interpolation=cv2.INTER_CUBIC)
    return cv2.GaussianBlur(papel, (0, 0), lado_bloque / 2)


def blanquear(rgb: np.ndarray) -> np.ndarray:
    """Divide por el papel: el papel sale blanco y la sombra desaparece."""
    papel = np.maximum(brillo_del_papel(rgb), 1.0)
    relativo = rgb.astype(np.float32) / papel
    blanco = np.clip(relativo / PUNTO_BLANCO, 0.0, 1.0)
    return (blanco * 255.0 + 0.5).astype(np.uint8)


def enderezar_boceto(contenido: bytes) -> Enderezado:
    """De los bytes de una foto a la hoja enderezada y blanqueada, en PNG."""
    with Image.open(io.BytesIO(contenido)) as imagen:
        # La orientación del celular viene en el EXIF, no en los píxeles.
        rgb = np.asarray(ImageOps.exif_transpose(imagen).convert("RGB"))

    esquinas, hoja = encontrar_hoja(rgb)
    if esquinas is not None:
        rgb = _rectificar(rgb, esquinas)
    elif max(rgb.shape[:2]) > LADO_MAXIMO:
        factor = LADO_MAXIMO / max(rgb.shape[:2])
        rgb = cv2.resize(
            rgb,
            (round(rgb.shape[1] * factor), round(rgb.shape[0] * factor)),
            interpolation=cv2.INTER_AREA,
        )

    limpia = blanquear(rgb)
    salida = io.BytesIO()
    Image.fromarray(limpia).save(salida, format="PNG", optimize=True)
    return Enderezado(png=salida.getvalue(), hoja=hoja, ancho=limpia.shape[1], alto=limpia.shape[0])
