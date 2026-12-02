"""Sprint 11 (20/11/2026): una prueba, al menos, por criterio de aceptación.

Ep11-Hu17 (restos), Ep11-Hu19 (forma), Ep11-Hu21 (avisos), Ep11-Hu23
(descargas), Ep11-Hu25 (zona), Ep9-Hu7/Hu8 (elegida y notas), Ep9-Hu9
(lámina), Ep7-Hu5 (renombrar), Ep6-Hu13 (búsqueda), Ep4-Hu4 (borrar la
cuenta), Ep5-Hu8 (autorización), Ep5-Hu9 (cabeceras) y Ep12-Hu8 (registro).
"""

from __future__ import annotations

import io
import logging

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.models.try_on import GarmentCategory
from app.probador import partes as P
from app.probador.conservar import restos_de_la_vieja
from app.probador.forma import categoria_por_forma
from tests.conftest import auth_headers, make_prenda_bytes, register_and_login
from tests.test_probador import AUTORIZO, _foto_de_persona, _jpeg, modelo_falso  # noqa: F401


def _probar_tela(client: TestClient, prenda: dict, tela: dict) -> dict:
    r = client.post(
        "/api/trials", json={"garment_upload_id": prenda["id"], "fabric_id": tela["id"]}
    )
    assert r.status_code == 202, r.text
    return client.get(f"/api/trials/{r.json()['id']}").json()


# --- Ep11-Hu19: la forma de la prenda ------------------------------------------------


def _mascara(dibujar) -> Image.Image:
    lienzo = Image.new("L", (400, 600), 0)
    dibujar(ImageDraw.Draw(lienzo))
    return lienzo


def test_hu19_una_camiseta_un_pantalon_y_un_vestido_se_reconocen() -> None:
    camiseta = _mascara(
        lambda d: (
            d.rectangle((60, 100, 340, 190), fill=255),  # hombros y mangas
            d.rectangle((110, 100, 290, 420), fill=255),
        )
    )
    pantalon = _mascara(
        lambda d: (
            d.rectangle((120, 40, 280, 200), fill=255),
            d.rectangle((120, 200, 190, 560), fill=255),
            d.rectangle((210, 200, 280, 560), fill=255),
        )
    )
    vestido = _mascara(
        lambda d: d.polygon([(170, 20), (230, 20), (280, 580), (120, 580)], fill=255)
    )
    sirena = _mascara(
        lambda d: (
            d.rectangle((160, 40, 240, 300), fill=255),
            d.polygon([(160, 300), (240, 300), (390, 470), (10, 470)], fill=255),
        )
    )
    assert categoria_por_forma(camiseta) is GarmentCategory.TOP
    assert categoria_por_forma(pantalon) is GarmentCategory.BOTTOM
    assert categoria_por_forma(vestido) is GarmentCategory.FULL
    assert categoria_por_forma(sirena) is GarmentCategory.FULL


def test_hu19_una_forma_que_no_esta_clara_no_se_decide() -> None:
    # Una falda: cintura de media anchura y bajo ancho. No había ninguna con
    # la que medir, así que no se decide (antes salía «de arriba»).
    falda = _mascara(lambda d: d.polygon([(130, 150), (270, 150), (390, 450), (10, 450)], fill=255))
    assert categoria_por_forma(falda) is None
    assert categoria_por_forma(Image.new("L", (100, 100), 0)) is None


def test_hu19_la_api_devuelve_la_categoria_que_propone_la_forma(uploaded_garment: dict) -> None:
    assert "shape_category" in uploaded_garment


# --- Ep7-Hu5: renombrar una prenda ---------------------------------------------------


def test_hu5_renombrar_una_prenda(
    client: TestClient, auth_client: TestClient, uploaded_garment: dict
) -> None:
    r = auth_client.patch(
        f"/api/garment-uploads/{uploaded_garment['id']}", json={"name": "  Vestido   de noche "}
    )
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "Vestido de noche"
    assert (
        auth_client.patch(
            f"/api/garment-uploads/{uploaded_garment['id']}", json={"name": "   "}
        ).status_code
        == 422
    )
    assert (
        auth_client.patch(
            f"/api/garment-uploads/{uploaded_garment['id']}", json={"name": "x" * 161}
        ).status_code
        == 422
    )

    _, token = register_and_login(client, email="otra@example.com")
    ajena = client.patch(
        f"/api/garment-uploads/{uploaded_garment['id']}",
        json={"name": "mía"},
        headers=auth_headers(token),
    )
    assert ajena.status_code == 404


# --- Ep9-Hu7 y Hu8: elegir y anotar ----------------------------------------------------


def test_hu7_hu8_elegir_y_anotar_una_prueba(
    client: TestClient, auth_client: TestClient, uploaded_garment: dict, fabric_with_texture: dict
) -> None:
    una = _probar_tela(auth_client, uploaded_garment, fabric_with_texture)
    otra = _probar_tela(auth_client, uploaded_garment, fabric_with_texture)
    assert una["is_favorite"] is False and una["notes"] is None

    r = auth_client.patch(
        f"/api/trials/{una['id']}", json={"is_favorite": True, "notes": "Para la boda de Ana"}
    )
    assert r.status_code == 200, r.text
    assert r.json()["is_favorite"] is True and r.json()["notes"] == "Para la boda de Ana"

    elegidas = auth_client.get("/api/trials", params={"favorites": True}).json()
    assert [p["id"] for p in elegidas] == [una["id"]]
    assert len(auth_client.get("/api/trials").json()) == 2 and otra["id"]

    # Lo que no viene no se toca; una nota vacía la borra.
    assert (
        auth_client.patch(f"/api/trials/{una['id']}", json={"notes": ""}).json()["is_favorite"]
        is True
    )
    assert auth_client.get(f"/api/trials/{una['id']}").json()["notes"] is None
    assert (
        auth_client.patch(f"/api/trials/{una['id']}", json={"notes": "x" * 501}).status_code == 422
    )

    _, token = register_and_login(client, email="otra@example.com")
    assert (
        client.patch(
            f"/api/trials/{una['id']}", json={"is_favorite": False}, headers=auth_headers(token)
        ).status_code
        == 404
    )


# --- Ep9-Hu9: la lámina ----------------------------------------------------------------


def test_hu9_la_lamina_junta_las_pruebas_en_un_png(
    client: TestClient, auth_client: TestClient, uploaded_garment: dict, fabric_with_texture: dict
) -> None:
    ids = [_probar_tela(auth_client, uploaded_garment, fabric_with_texture)["id"] for _ in range(4)]
    r = auth_client.get("/api/trials/sheet", params={"ids": ",".join(map(str, ids))})
    assert r.status_code == 200, r.text
    assert r.headers["content-type"] == "image/png"
    assert "attachment" in r.headers["content-disposition"]
    lamina = Image.open(io.BytesIO(r.content))
    assert lamina.width > lamina.height / 2, "dos filas de pruebas, de tres y de una"

    assert (
        auth_client.get(
            "/api/trials/sheet",
            params={"ids": ",".join(["1"] * 7 + ["2", "3", "4", "5", "6", "7"])},
        ).status_code
        == 422
    )
    _, token = register_and_login(client, email="otra@example.com")
    ajena = client.get(
        "/api/trials/sheet", params={"ids": str(ids[0])}, headers=auth_headers(token)
    )
    assert ajena.status_code == 404


# --- Ep11-Hu23: descargas ----------------------------------------------------------------


def test_hu23_la_prueba_de_tela_se_descarga_con_un_nombre_que_dice_que_es(
    client: TestClient, auth_client: TestClient, uploaded_garment: dict, fabric_with_texture: dict
) -> None:
    prueba = _probar_tela(auth_client, uploaded_garment, fabric_with_texture)
    r = auth_client.get(f"/api/trials/{prueba['id']}/download")
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/jpeg"
    disposicion = r.headers["content-disposition"]
    assert "attachment" in disposicion and "camisa-de-prueba-lino-de-prueba" in disposicion

    _, token = register_and_login(client, email="otra@example.com")
    assert (
        client.get(f"/api/trials/{prueba['id']}/download", headers=auth_headers(token)).status_code
        == 404
    )


# --- El probador: Ep5-Hu8, Ep11-Hu21, Hu23 y Hu25 --------------------------------------


def test_hu8_sin_autorizacion_la_foto_no_se_sube(auth_client: TestClient) -> None:
    sin = auth_client.post(
        "/api/person-photos", files={"file": ("yo.jpg", _jpeg(_foto_de_persona()), "image/jpeg")}
    )
    assert sin.status_code == 422
    assert "autorizar" in sin.json()["detail"]
    con = auth_client.post(
        "/api/person-photos",
        data=AUTORIZO,
        files={"file": ("yo.jpg", _jpeg(_foto_de_persona()), "image/jpeg")},
    )
    assert con.status_code == 201 and con.json()["consent_at"]


def test_hu21_hu25_hu23_la_prueba_guarda_su_zona_y_se_descarga(
    client: TestClient,
    auth_client: TestClient,
    uploaded_garment: dict,
    storage,
    modelo_falso,  # noqa: F811
) -> None:
    foto = auth_client.post(
        "/api/person-photos",
        data=AUTORIZO,
        files={"file": ("yo.jpg", _jpeg(_foto_de_persona()), "image/jpeg")},
    ).json()
    creada = auth_client.post(
        "/api/try-ons",
        json={
            "person_photo_id": foto["id"],
            "garment_upload_id": uploaded_garment["id"],
            "category": "top",
        },
    )
    prueba = auth_client.get(f"/api/try-ons/{creada.json()['id']}").json()
    assert prueba["status"] == "completed", prueba["error_message"]

    # Hu21: lo deshecho es un dato, no un aviso.
    assert prueba["discarded_fraction"] > 0.01 and prueba["notice"] is None

    # Hu25: la zona, al tamaño de la foto, blanca en la prenda y negra en la cara.
    zona = np.asarray(
        Image.open(io.BytesIO(storage.read(prueba["zone_image_url"].split("/media/")[1])))
    )
    assert zona.shape == (foto["height"], foto["width"])
    assert zona[220, 150] > 200 and zona[90, 150] < 30

    # Hu23
    r = auth_client.get(f"/api/try-ons/{prueba['id']}/download")
    assert r.status_code == 200 and "probador-camisa-de-prueba" in r.headers["content-disposition"]
    _, token = register_and_login(client, email="otra@example.com")
    assert (
        client.get(f"/api/try-ons/{prueba['id']}/download", headers=auth_headers(token)).status_code
        == 404
    )

    # Hu25: la zona se borra con la prueba.
    clave = prueba["zone_image_url"].split("/media/")[1]
    assert auth_client.delete(f"/api/try-ons/{prueba['id']}").status_code == 200
    with pytest.raises(FileNotFoundError):
        storage.read(clave)


# --- Ep11-Hu17: los restos ----------------------------------------------------------------


def _con_detalle(alto: int, ancho: int, semilla: int) -> np.ndarray:
    """Una tela clara con pliegues propios: el detalle que delata un resto."""
    azar = np.random.default_rng(semilla)
    base = np.full((alto, ancho, 3), 225.0, dtype=np.float32)
    base += azar.normal(0, 12, (alto, ancho, 1)).astype(np.float32)
    import cv2

    return cv2.GaussianBlur(base, (0, 0), 1.0)


def test_hu17_la_manga_que_el_modelo_dejo_igual_es_un_resto() -> None:
    foto = _con_detalle(200, 200, 1)
    generada = _con_detalle(200, 200, 2)  # la prenda nueva, con sus pliegues
    generada[40:80, 40:120] = foto[40:80, 40:120]  # y una manga que no tocó
    vieja = np.zeros((200, 200), dtype=bool)
    vieja[40:160, 40:160] = True
    diferencia = np.zeros((200, 200), dtype=np.float32)
    restos = restos_de_la_vieja(diferencia, vieja, vieja, 200, persona=foto, generada=generada)
    assert restos[50:70, 55:105].all(), "la manga"
    assert not restos[100:160, 40:160].any(), "el resto de la prenda nueva no"


def test_hu17_la_prenda_nueva_del_mismo_color_no_es_un_resto() -> None:
    """La prueba 25: un vestido azul sobre un short vaquero azul."""
    foto = _con_detalle(200, 200, 1)
    generada = _con_detalle(200, 200, 2)  # mismo color, otros pliegues
    vieja = np.zeros((200, 200), dtype=bool)
    vieja[40:120, 40:120] = True
    diferencia = np.zeros((200, 200), dtype=np.float32)
    restos = restos_de_la_vieja(diferencia, vieja, vieja, 200, persona=foto, generada=generada)
    assert not restos.any()


def test_hu17_el_aviso_de_restos() -> None:
    from app.probador import vestir as V

    assert "otra variante" in V._aviso(restos=0.001)
    assert V._aviso(restos=0.0001) is None


# --- Ep6-Hu13: buscar en el catálogo -------------------------------------------------------


def test_hu13_buscar_sin_tildes_ni_mayusculas(auth_client: TestClient) -> None:
    for nombre, composicion, color in (
        ("Popelín de algodón", "100% algodón", "Azul cielo"),
        ("Lino lavado", "100% lino", "Crudo"),
        ("Satén", "Poliéster", "Azul noche"),
    ):
        assert (
            auth_client.post(
                "/api/fabrics",
                json={
                    "name": nombre,
                    "composition": composicion,
                    "color_name": color,
                    "pattern": "solid",
                },
            ).status_code
            == 201
        )

    def nombres(q: str, **extra) -> list[str]:
        respuesta = auth_client.get("/api/fabrics", params={"q": q, **extra})
        return sorted(t["name"] for t in respuesta.json())

    assert nombres("ALGODON") == ["Popelín de algodón"]
    assert nombres("azul") == ["Popelín de algodón", "Satén"]
    assert nombres("azul noche") == ["Satén"]
    assert nombres("saten") == ["Satén"]
    assert nombres("lino", pattern="print") == []


# --- Ep5-Hu9: cabeceras de seguridad ----------------------------------------------------------


def test_hu9_cabeceras_de_seguridad_en_la_api_y_en_las_imagenes(
    client: TestClient, auth_client: TestClient, uploaded_garment: dict
) -> None:
    for respuesta in (
        client.get("/api/health"),
        client.get(uploaded_garment["image_url"].replace("http://testserver", "")),
    ):
        assert respuesta.headers["x-content-type-options"] == "nosniff"
        assert respuesta.headers["x-frame-options"] == "DENY"
        assert respuesta.headers["referrer-policy"]
        assert "camera=()" in respuesta.headers["permissions-policy"]


# --- Ep4-Hu4: borrar la cuenta ------------------------------------------------------------------


def test_hu4_borrar_la_cuenta_borra_todo_y_el_correo_queda_libre(
    client: TestClient,
    storage,
    fabric_with_texture: dict,
    modelo_falso,  # noqa: F811
) -> None:
    _, token = register_and_login(client, email="borrar@example.com", password="clave-de-prueba-1")
    yo = auth_headers(token)
    prenda = client.post(
        "/api/garment-uploads",
        data={"name": "Mía", "kind": "photo"},
        files={"file": ("p.png", make_prenda_bytes(), "image/png")},
        headers=yo,
    ).json()
    prueba = client.post(
        "/api/trials",
        json={"garment_upload_id": prenda["id"], "fabric_id": fabric_with_texture["id"]},
        headers=yo,
    ).json()
    foto = client.post(
        "/api/person-photos",
        data=AUTORIZO,
        files={"file": ("yo.jpg", _jpeg(_foto_de_persona()), "image/jpeg")},
        headers=yo,
    ).json()
    client.post(
        "/api/try-ons",
        json={
            "person_photo_id": foto["id"],
            "trial_id": None,
            "fabric_trial_id": prueba["id"],
            "category": "top",
        },
        headers=yo,
    )
    archivos_antes = sum(1 for p in storage.root.rglob("*") if p.is_file())

    mal = client.post("/api/users/me/delete", json={"password": "otra"}, headers=yo)
    assert mal.status_code == 403
    assert (
        client.get("/api/garment-uploads", headers=yo).status_code == 200
    ), "con la contraseña mal no se borra nada"

    bien = client.post("/api/users/me/delete", json={"password": "clave-de-prueba-1"}, headers=yo)
    assert bien.status_code == 204, bien.text
    # Del usuario no queda ni un archivo: solo los de la tela del catálogo.
    restantes = [p for p in storage.root.rglob("*") if p.is_file()]
    assert len(restantes) < archivos_antes
    for clave in (prenda["image_url"], foto["image_url"]):
        with pytest.raises(FileNotFoundError):
            storage.read(clave.split("/media/")[1])
    assert client.get("/api/garment-uploads", headers=yo).status_code == 401, "la sesión ya no vale"
    otra_vez = client.post(
        "/api/users",
        json={"name": "Otra", "email": "borrar@example.com", "password": "clave-de-prueba-2"},
    )
    assert otra_vez.status_code == 201, "el correo se puede volver a registrar"


# --- Ep12-Hu8: el registro ----------------------------------------------------------------------


class _ModeloQueFalla:
    nombre = "falla"

    def vestir(self, peticion):
        raise RuntimeError("explosión interna con detalle que no debe ver el usuario")


def test_hu8_un_fallo_inesperado_va_al_registro_con_su_traza(
    auth_client: TestClient, uploaded_garment: dict, monkeypatch, caplog
) -> None:
    from app.core.config import settings
    from app.probador import vestir as V
    from tests.test_probador import _etiquetar_por_color

    monkeypatch.setattr(settings, "VTO_PROVIDER", "doble")
    monkeypatch.setattr(V, "modelo_configurado", lambda: _ModeloQueFalla())
    monkeypatch.setattr(P, "etiquetar", _etiquetar_por_color)
    foto = auth_client.post(
        "/api/person-photos",
        data=AUTORIZO,
        files={"file": ("yo.jpg", _jpeg(_foto_de_persona()), "image/jpeg")},
    ).json()
    with caplog.at_level(logging.ERROR):
        creada = auth_client.post(
            "/api/try-ons",
            json={
                "person_photo_id": foto["id"],
                "garment_upload_id": uploaded_garment["id"],
                "category": "top",
            },
        )
    prueba = auth_client.get(f"/api/try-ons/{creada.json()['id']}").json()
    assert prueba["status"] == "failed"
    assert prueba["error_message"] == "Error inesperado del probador (RuntimeError)."
    assert "detalle que no debe ver" not in prueba["error_message"]
    registro = [r for r in caplog.records if "Fallo inesperado" in r.getMessage()]
    assert registro and registro[0].exc_info is not None, "la traza entera está en el registro"
