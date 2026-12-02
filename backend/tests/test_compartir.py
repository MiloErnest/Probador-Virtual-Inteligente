"""Compartir una prueba (Ep9-Hu10): la imagen va sin datos ocultos.

El botón «Compartir» del celular manda la imagen que sirve «Descargar». Aquí
se comprueba que esa imagen no arrastra metadatos aunque la foto de la prenda
los traiga: una foto de móvil lleva en el EXIF el modelo del teléfono, la
fecha y a veces la ubicación, y eso no debe acabar en el WhatsApp de una
clienta.
"""

import io

from fastapi.testclient import TestClient
from PIL import Image

from tests.conftest import make_prenda_bytes
from tests.test_sprint11 import _probar_tela


def _jpeg_con_exif() -> bytes:
    """La prenda de prueba, como JPEG con EXIF de un móvil: autor, cámara y fecha."""
    imagen = Image.open(io.BytesIO(make_prenda_bytes())).convert("RGB")
    exif = Image.Exif()
    exif[0x013B] = "Nombre de la modista"  # Artist
    exif[0x0110] = "Telefono de prueba"  # Model
    exif[0x0132] = "2026:12:01 10:00:00"  # DateTime
    buffer = io.BytesIO()
    imagen.save(buffer, format="JPEG", exif=exif, quality=92)
    return buffer.getvalue()


def test_hu10_la_imagen_que_se_comparte_no_lleva_metadatos(
    auth_client: TestClient, fabric_with_texture: dict
) -> None:
    foto = _jpeg_con_exif()
    assert dict(Image.open(io.BytesIO(foto)).getexif()), "la foto de partida sí lleva EXIF"

    prenda = auth_client.post(
        "/api/garment-uploads",
        data={"name": "Camisa con EXIF", "kind": "photo"},
        files={"file": ("camisa.jpg", foto, "image/jpeg")},
    ).json()
    prueba = _probar_tela(auth_client, prenda, fabric_with_texture)
    assert prueba["status"] == "completed", prueba

    r = auth_client.get(f"/api/trials/{prueba['id']}/download")
    assert r.status_code == 200
    descargada = Image.open(io.BytesIO(r.content))
    assert not dict(descargada.getexif()), "sin EXIF"
    assert not descargada.info.get("comment"), "sin comentarios"
    assert b"Nombre de la modista" not in r.content and b"Telefono de prueba" not in r.content
