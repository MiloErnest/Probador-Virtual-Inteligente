"""Enderezar la foto de un boceto hecho en papel (Ep10-Hu8).

Criterios: se detecta la hoja y se endereza aunque la foto esté en ángulo; se
quita la sombra del celular y el papel queda blanco; se enseña el resultado
ANTES de gastar la generación (la ruta no guarda ni cobra nada); y sin IA.

La foto se fabrica aquí: una hoja amarillenta con un trazo negro, un relleno
rojo de rotulador y un rayado de lápiz, puesta en perspectiva sobre una mesa
oscura y con la sombra de un teléfono que oscurece un 38 % media hoja.
Medido además con los dos bocetos reales del usuario en tres fotos simuladas
(madera, mesa clara, sin sombra): esquinas a menos del 0,3 % del lado y el
papel a 255 en el percentil 5, también bajo la sombra.
"""

import io

import cv2
import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from app.textil.enderezar import Hoja, encontrar_hoja, enderezar_boceto

ANCHO, ALTO = 420, 600  # la hoja, de pie como un A4


def _hoja() -> np.ndarray:
    hoja = np.empty((ALTO, ANCHO, 3), np.float32)
    hoja[:] = (250, 243, 225)  # papel algo amarillo
    cv2.rectangle(hoja, (60, 80), (360, 520), (20, 20, 20), 4)  # el contorno a tinta
    hoja[150:300, 120:300] = (200, 30, 35)  # relleno de rotulador rojo, más ancho que un bloque
    for x in range(110, 320, 6):  # rayado de lápiz
        cv2.line(hoja, (x, 360), (x + 40, 480), (120, 118, 115), 1)
    return hoja


def _foto(sombra: bool = True) -> tuple[bytes, np.ndarray]:
    H, W = 900, 800
    rng = np.random.default_rng(0)
    mesa = np.full((H, W, 3), (90, 65, 45), np.float32) + rng.normal(0, 5, (H, W, 3))
    destino = np.float32([[190, 110], [640, 170], [600, 820], [130, 760]])
    origen = np.float32([[0, 0], [ANCHO - 1, 0], [ANCHO - 1, ALTO - 1], [0, ALTO - 1]])
    M = cv2.getPerspectiveTransform(origen, destino)
    hoja = cv2.warpPerspective(_hoja(), M, (W, H))
    dentro = cv2.warpPerspective(np.ones((ALTO, ANCHO), np.float32), M, (W, H))[..., None]
    img = mesa * (1 - dentro) + hoja * dentro
    if sombra:
        yy, xx = np.mgrid[0:H, 0:W]
        img *= (1 - 0.38 / (1 + np.exp(-((xx + 0.4 * yy) - 620) / 20)))[..., None]
    buf = io.BytesIO()
    Image.fromarray(img.clip(0, 255).astype(np.uint8)).save(buf, "JPEG", quality=90)
    return buf.getvalue(), destino


def _como_la_hoja(png: bytes) -> np.ndarray:
    """El resultado, llevado al tamaño de la hoja original para comparar sitios."""
    out = np.asarray(Image.open(io.BytesIO(png)).convert("RGB"))
    return cv2.resize(out, (ANCHO, ALTO), interpolation=cv2.INTER_AREA).astype(np.float32)


def test_encuentra_las_esquinas_de_la_hoja_en_angulo() -> None:
    foto, destino = _foto()
    rgb = np.asarray(Image.open(io.BytesIO(foto)).convert("RGB"))
    esquinas, hoja = encontrar_hoja(rgb)
    assert hoja is Hoja.ENCONTRADA
    assert np.abs(esquinas - destino).max() < 0.01 * 900


def test_la_endereza_con_sus_proporciones() -> None:
    r = enderezar_boceto(_foto()[0])
    assert r.hoja is Hoja.ENCONTRADA
    # Sin conocer la cámara, la proporción se estima por la longitud de los
    # lados: en esta perspectiva, muy forzada, sale con un 3,7 % de error.
    assert abs(r.alto / r.ancho - ALTO / ANCHO) / (ALTO / ANCHO) < 0.07


def test_el_papel_queda_blanco_tambien_bajo_la_sombra() -> None:
    out = _como_la_hoja(enderezar_boceto(_foto()[0]).png)
    papel = np.ones((ALTO, ANCHO), bool)
    papel[70:530, 50:370] = False  # todo lo dibujado, con margen
    papel[:15, :] = papel[-15:, :] = papel[:, :15] = papel[:, -15:] = False  # el canto
    # La sombra cubre la esquina de abajo a la derecha de la hoja.
    assert np.percentile(out.mean(axis=2)[papel], 2) >= 240
    assert np.percentile(out[380:, 380:].mean(axis=2), 2) >= 240


def test_el_dibujo_se_conserva_trazo_rotulador_y_lapiz() -> None:
    out = _como_la_hoja(enderezar_boceto(_foto()[0]).png)
    rojo = out[180:270, 150:270].reshape(-1, 3)
    r, g, b = np.median(rojo, axis=0)
    assert r > 150 and g < 90 and b < 90, "el rotulador no se toma por papel en sombra"
    assert out[300, 40:80].mean(axis=1).min() < 80, "el contorno a tinta sigue oscuro"
    rayado = out[380:470, 150:280].mean(axis=2)
    assert rayado.min() < 200, "el lápiz no desaparece"


def test_una_foto_que_ya_es_la_hoja_no_se_deforma() -> None:
    buf = io.BytesIO()
    Image.fromarray(_hoja().astype(np.uint8)).save(buf, "PNG")
    r = enderezar_boceto(buf.getvalue())
    assert r.hoja is Hoja.YA_RECTA
    assert (r.ancho, r.alto) == (ANCHO, ALTO)


def test_sin_hoja_no_recorta_a_ciegas() -> None:
    # Una mesa con una tarjeta pequeña: no hay hoja que ocupe la foto.
    mesa = np.full((300, 400, 3), (90, 65, 45), np.uint8)
    mesa[120:170, 180:240] = 245
    buf = io.BytesIO()
    Image.fromarray(mesa).save(buf, "PNG")
    r = enderezar_boceto(buf.getvalue())
    assert r.hoja is Hoja.NO_ENCONTRADA
    assert (r.ancho, r.alto) == (400, 300)


def test_la_ruta_devuelve_la_vista_previa_sin_guardar_ni_cobrar(auth_client: TestClient) -> None:
    r = auth_client.post(
        "/api/garment-uploads/straighten",
        files={"file": ("boceto.jpg", _foto()[0], "image/jpeg")},
    )
    assert r.status_code == 200, r.text
    assert r.headers["content-type"] == "image/png"
    assert r.headers["x-hoja"] == "encontrada"
    Image.open(io.BytesIO(r.content)).verify()
    assert auth_client.get("/api/garment-uploads").json() == [], "no se ha creado ninguna prenda"


def test_la_ruta_exige_sesion_y_una_imagen(client: TestClient, auth_client: TestClient) -> None:
    assert (
        auth_client.post(
            "/api/garment-uploads/straighten",
            files={"file": ("x.txt", b"no es imagen", "text/plain")},
        ).status_code
        == 422
    )
    auth_client.headers.pop("Authorization")
    assert (
        client.post(
            "/api/garment-uploads/straighten", files={"file": ("b.jpg", _foto()[0], "image/jpeg")}
        ).status_code
        == 401
    )
