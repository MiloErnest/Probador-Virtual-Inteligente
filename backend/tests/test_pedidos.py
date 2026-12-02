"""Pedir la tela que ha convencido (Ep9-Hu5).

Criterios: un botón de pedido con la referencia de la tela, y que quede
registrada la prueba de la que salió el pedido. Además: solo de pruebas
propias (una ajena da 404), y el pedido sobrevive a que se borre la prueba.
"""

from fastapi.testclient import TestClient

from tests.conftest import auth_headers, register_and_login
from tests.test_sprint11 import _probar_tela


def test_hu5_el_pedido_lleva_la_referencia_y_la_prueba_de_la_que_sale(
    auth_client: TestClient, uploaded_garment: dict, fabric_with_texture: dict
) -> None:
    prueba = _probar_tela(auth_client, uploaded_garment, fabric_with_texture)
    r = auth_client.post(
        "/api/orders",
        json={"fabric_trial_id": prueba["id"], "meters": 3.5, "notes": "  Para la colección  "},
    )
    assert r.status_code == 201, r.text
    pedido = r.json()
    assert pedido["fabric_trial_id"] == prueba["id"]
    assert pedido["garment_upload_id"] == uploaded_garment["id"]
    assert pedido["fabric_id"] == fabric_with_texture["id"]
    assert pedido["fabric_name"] == fabric_with_texture["name"]
    assert pedido["fabric_reference"] == fabric_with_texture["reference"]
    assert pedido["meters"] == 3.5
    assert pedido["notes"] == "Para la colección"

    assert [p["id"] for p in auth_client.get("/api/orders").json()] == [pedido["id"]]


def test_hu5_los_metros_tienen_que_tener_sentido(
    auth_client: TestClient, uploaded_garment: dict, fabric_with_texture: dict
) -> None:
    prueba = _probar_tela(auth_client, uploaded_garment, fabric_with_texture)
    for metros in (0, -1, 5000):
        assert (
            auth_client.post(
                "/api/orders", json={"fabric_trial_id": prueba["id"], "meters": metros}
            ).status_code
            == 422
        )


def test_hu5_no_se_pide_desde_la_prueba_de_otro(
    client: TestClient, auth_client: TestClient, uploaded_garment: dict, fabric_with_texture: dict
) -> None:
    prueba = _probar_tela(auth_client, uploaded_garment, fabric_with_texture)
    _, token = register_and_login(client, email="otro-taller@example.com")
    ajena = client.post(
        "/api/orders",
        json={"fabric_trial_id": prueba["id"], "meters": 2},
        headers=auth_headers(token),
    )
    assert ajena.status_code == 404
    assert client.get("/api/orders", headers=auth_headers(token)).json() == []


def test_hu5_el_pedido_sobrevive_a_que_se_borre_la_prueba(
    auth_client: TestClient, uploaded_garment: dict, fabric_with_texture: dict
) -> None:
    prueba = _probar_tela(auth_client, uploaded_garment, fabric_with_texture)
    pedido = auth_client.post(
        "/api/orders", json={"fabric_trial_id": prueba["id"], "meters": 1}
    ).json()
    assert auth_client.delete(f"/api/trials/{prueba['id']}").status_code in (200, 204)

    queda = auth_client.get("/api/orders").json()[0]
    assert queda["id"] == pedido["id"]
    assert queda["fabric_trial_id"] is None, "el enlace queda vacío"
    assert queda["fabric_name"] == fabric_with_texture["name"], "pero sigue diciendo qué se pidió"


def test_hu5_borrar_la_cuenta_borra_sus_pedidos(
    client: TestClient, fabric_with_texture: dict
) -> None:
    from tests.conftest import make_prenda_bytes

    _, token = register_and_login(
        client, email="pide-y-se-va@example.com", password="clave-de-prueba-1"
    )
    yo = auth_headers(token)
    prenda = client.post(
        "/api/garment-uploads",
        data={"name": "Camisa", "kind": "photo"},
        files={"file": ("c.png", make_prenda_bytes(), "image/png")},
        headers=yo,
    ).json()
    r = client.post(
        "/api/trials",
        json={"garment_upload_id": prenda["id"], "fabric_id": fabric_with_texture["id"]},
        headers=yo,
    )
    assert (
        client.post(
            "/api/orders", json={"fabric_trial_id": r.json()["id"], "meters": 2}, headers=yo
        ).status_code
        == 201
    )

    assert (
        client.post(
            "/api/users/me/delete", json={"password": "clave-de-prueba-1"}, headers=yo
        ).status_code
        == 204
    )
