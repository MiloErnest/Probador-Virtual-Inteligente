"""Solo la tienda da de alta y edita telas del catálogo (Ep12-Hu3).

Criterio: columna `is_admin` y comprobación en las rutas de alta y edición.
El usuario de `auth_client` es la tienda (ver `conftest.user_token`); los que
se registran aquí son clientes.
"""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from tests.conftest import auth_headers, make_prenda_bytes, register_and_login

TELA = {
    "name": "Popelina de un cliente",
    "reference": "CLI-01",
    "composition": "100% algodón",
    "pattern": "solid",
    "color_hex": "#ffffff",
}


def _cliente(client: TestClient) -> dict[str, str]:
    _, token = register_and_login(client, email="cliente@example.com")
    return auth_headers(token)


def test_un_cliente_no_puede_dar_de_alta_una_tela(client: TestClient) -> None:
    r = client.post("/api/fabrics", json=TELA, headers=_cliente(client))
    assert r.status_code == 403
    assert "tienda" in r.json()["detail"]
    assert client.get("/api/fabrics", params={"q": "CLI-01"}).json() == []


def test_un_cliente_no_puede_editar_ni_subir_imagenes(
    client: TestClient, fabric_with_texture: dict
) -> None:
    yo = _cliente(client)
    tela = fabric_with_texture["id"]
    assert (
        client.patch(f"/api/fabrics/{tela}", json={"name": "Otra"}, headers=yo).status_code == 403
    )
    for ruta in ("photo", "texture"):
        r = client.post(
            f"/api/fabrics/{tela}/{ruta}",
            files={"file": ("t.png", make_prenda_bytes(), "image/png")},
            headers=yo,
        )
        assert r.status_code == 403, ruta
    assert client.get(f"/api/fabrics/{tela}").json()["name"] == fabric_with_texture["name"]


def test_sin_sesion_sigue_siendo_401(client: TestClient) -> None:
    client.headers.pop("Authorization", None)
    assert client.post("/api/fabrics", json=TELA).status_code == 401


def test_la_tienda_si_puede_y_leer_sigue_siendo_publico(
    client: TestClient, auth_client: TestClient
) -> None:
    creada = auth_client.post("/api/fabrics", json=TELA)
    assert creada.status_code == 201, creada.text
    auth_client.headers.pop("Authorization")
    assert client.get(f"/api/fabrics/{creada.json()['id']}").status_code == 200


def test_registrarse_no_da_la_tienda_aunque_se_pida(client: TestClient) -> None:
    r = client.post(
        "/api/users",
        json={
            "name": "Lista",
            "email": "lista@example.com",
            "password": "clave-de-prueba-1",
            "is_admin": True,
        },
    )
    assert r.status_code == 201
    assert r.json()["is_admin"] is False


def test_el_perfil_dice_si_es_la_tienda(client: TestClient, auth_client: TestClient) -> None:
    assert auth_client.get("/api/auth/me").json()["is_admin"] is True
    yo = _cliente(client)
    assert client.get("/api/auth/me", headers=yo).json()["is_admin"] is False


def test_el_script_nombra_y_quita_a_la_tienda(
    client: TestClient, db_session: Session, monkeypatch
) -> None:
    from app.models import User
    from scripts import administrador

    register_and_login(client, email="nueva-tienda@example.com")
    monkeypatch.setattr(
        administrador,
        "SessionLocal",
        sessionmaker(bind=db_session.get_bind(), expire_on_commit=False),
    )

    assert administrador.main(["nueva-tienda@example.com"]) == 0
    db_session.expire_all()
    assert db_session.query(User).filter_by(email="nueva-tienda@example.com").one().is_admin

    assert administrador.main(["Nueva-Tienda@example.com", "--quitar"]) == 0
    db_session.expire_all()
    assert not db_session.query(User).filter_by(email="nueva-tienda@example.com").one().is_admin

    assert administrador.main(["nadie@example.com"]) == 1
