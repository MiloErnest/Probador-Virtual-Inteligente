"""Entrar con Google (Ep5-Hu5).

Criterios: el flujo es el de redirección web, y una cuenta de Google
verificada no necesita correo de confirmación. Google no se llama nunca: el
canje del código se sustituye, y la lectura del `id_token` se prueba aparte con
tokens fabricados aquí.
"""

import time
from urllib.parse import parse_qs, urlparse

import jwt
import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from app.services import google
from tests.conftest import REGISTERED_USER, register_and_login

CLIENTE = "cliente-de-prueba.apps.googleusercontent.com"
VUELTA = "http://localhost:5173/api/auth/google/callback"


@pytest.fixture
def con_google(monkeypatch):
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", CLIENTE)
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_SECRET", "secreto-de-prueba")
    monkeypatch.setattr(settings, "GOOGLE_REDIRECT_URI", VUELTA)


def _google_dice(monkeypatch, email: str, nombre: str = "Lucía Prieto") -> list[str]:
    """Sustituye el canje del código; devuelve los códigos que se canjearon."""
    canjeados: list[str] = []

    def canjear(code, **_):
        canjeados.append(code)
        return google.CuentaDeGoogle(sub="1234", email=email, nombre=nombre)

    monkeypatch.setattr(google, "canjear_codigo", canjear)
    return canjeados


def _empezar(client: TestClient) -> str:
    """Va a /start y devuelve el `state` que viaja a Google."""
    r = client.get("/api/auth/google/start", follow_redirects=False)
    assert r.status_code == 303, r.text
    destino = urlparse(r.headers["location"])
    assert f"{destino.scheme}://{destino.netloc}{destino.path}" == google.AUTORIZACION
    consulta = parse_qs(destino.query)
    assert consulta["client_id"] == [CLIENTE]
    assert consulta["redirect_uri"] == [VUELTA]
    assert consulta["response_type"] == ["code"]
    assert set(consulta["scope"][0].split()) == {"openid", "email", "profile"}
    return consulta["state"][0]


def _volver(client: TestClient, **params: str):
    return client.get("/api/auth/google/callback", params=params, follow_redirects=False)


def test_sin_configurar_no_hay_boton_ni_flujo(client: TestClient) -> None:
    assert client.get("/api/auth/google").json() == {"disponible": False}
    assert client.get("/api/auth/google/start", follow_redirects=False).status_code == 404


def test_una_cuenta_nueva_entra_verificada_y_sin_contrasena(
    client: TestClient, con_google, monkeypatch
) -> None:
    assert client.get("/api/auth/google").json() == {"disponible": True}
    canjeados = _google_dice(monkeypatch, "Lucia@Gmail.com")
    estado = _empezar(client)

    r = _volver(client, code="codigo-1", state=estado)
    assert r.status_code == 303
    assert r.headers["location"] == "/taller"
    assert canjeados == ["codigo-1"]

    yo = client.get("/api/auth/me")  # con la cookie que acaba de dejar
    assert yo.status_code == 200, yo.text
    datos = yo.json()
    assert datos["email"] == "lucia@gmail.com"
    assert datos["name"] == "Lucía Prieto"
    assert datos["email_verified"] is True, "no necesita el correo de confirmación"
    assert datos["has_password"] is False


def test_sin_el_mismo_state_no_se_entra(client: TestClient, con_google, monkeypatch) -> None:
    canjeados = _google_dice(monkeypatch, "lucia@gmail.com")
    _empezar(client)
    r = _volver(client, code="codigo-1", state="otro-que-no-es-el-suyo")
    assert r.headers["location"] == "/entrar?google=estado"
    # Ni siquiera se canjea el código, y no queda sesión.
    assert canjeados == []
    assert client.get("/api/auth/me").status_code == 401

    client.cookies.clear()  # una vuelta que este navegador no empezó
    r = _volver(client, code="codigo-1", state="cualquiera")
    assert r.headers["location"] == "/entrar?google=estado"


def test_cancelar_en_google_vuelve_a_entrar_con_su_motivo(client: TestClient, con_google) -> None:
    estado = _empezar(client)
    r = _volver(client, error="access_denied", state=estado)
    assert r.headers["location"] == "/entrar?google=cancelado"


def test_si_google_falla_se_dice_y_no_hay_sesion(
    client: TestClient, con_google, monkeypatch
) -> None:
    def falla(code, **_):
        raise google.ErrorDeGoogle("sin-verificar")

    monkeypatch.setattr(google, "canjear_codigo", falla)
    r = _volver(client, code="c", state=_empezar(client))
    assert r.headers["location"] == "/entrar?google=sin-verificar"
    assert client.get("/api/auth/me").status_code == 401


def test_una_cuenta_verificada_que_ya_existia_conserva_su_contrasena(
    client: TestClient, con_google, monkeypatch
) -> None:
    usuario, _ = register_and_login(client, email="ana@example.com")
    client.cookies.clear()
    _google_dice(monkeypatch, "ana@example.com")
    _volver(client, code="c", state=_empezar(client))

    yo = client.get("/api/auth/me").json()
    assert yo["id"] == usuario["id"], "es la misma cuenta, no otra"
    assert yo["has_password"] is True
    client.cookies.clear()
    login = client.post(
        "/api/auth/login",
        json={"email": "ana@example.com", "password": REGISTERED_USER["password"]},
    )
    assert login.status_code == 200


def test_una_cuenta_sin_verificar_pierde_la_contrasena_de_quien_la_registro(
    client: TestClient, con_google, monkeypatch
) -> None:
    # Alguien registra el correo de otra persona sin poder verificarlo.
    register_and_login(client, email="dueña@example.com", verificar=False)
    client.cookies.clear()
    # La dueña de verdad entra con Google.
    _google_dice(monkeypatch, "dueña@example.com")
    _volver(client, code="c", state=_empezar(client))
    yo = client.get("/api/auth/me").json()
    assert yo["email_verified"] is True
    assert yo["has_password"] is False

    client.cookies.clear()
    login = client.post(
        "/api/auth/login",
        json={"email": "dueña@example.com", "password": REGISTERED_USER["password"]},
    )
    assert login.status_code == 401, "la contraseña del que la registró ya no vale"


def test_sin_contrasena_no_se_entra_con_contrasena_y_el_error_es_el_de_siempre(
    client: TestClient, con_google, monkeypatch
) -> None:
    _google_dice(monkeypatch, "lucia@gmail.com")
    _volver(client, code="c", state=_empezar(client))
    client.cookies.clear()
    con_cuenta = client.post(
        "/api/auth/login", json={"email": "lucia@gmail.com", "password": "cualquiera"}
    )
    sin_cuenta = client.post("/api/auth/login", json={"email": "nadie@gmail.com", "password": "x"})
    assert con_cuenta.status_code == sin_cuenta.status_code == 401
    assert con_cuenta.json() == sin_cuenta.json()


def test_una_cuenta_de_google_se_borra_escribiendo_su_correo(
    client: TestClient, con_google, monkeypatch
) -> None:
    _google_dice(monkeypatch, "lucia@gmail.com")
    _volver(client, code="c", state=_empezar(client))
    mal = client.post(
        "/api/users/me/delete", json={"email": "otra@gmail.com"}, headers={"X-Probador": "1"}
    )
    assert mal.status_code == 403
    assert "correo" in mal.json()["detail"]
    bien = client.post(
        "/api/users/me/delete", json={"email": "Lucia@gmail.com "}, headers={"X-Probador": "1"}
    )
    assert bien.status_code == 204, bien.text


# --- La lectura del id_token, sin Google -------------------------------------


def _token(**cambios) -> str:
    datos = {
        "iss": "https://accounts.google.com",
        "aud": CLIENTE,
        "sub": "1234",
        "email": "Lucia@gmail.com",
        "email_verified": True,
        "name": "Lucía Prieto",
        "exp": int(time.time()) + 600,
    }
    datos.update(cambios)
    return jwt.encode(datos, "firma-que-no-se-mira", algorithm="HS256")


def _canjear(token: str) -> google.CuentaDeGoogle:
    return google.canjear_codigo(
        "c",
        client_id=CLIENTE,
        client_secret="s",
        redirect_uri=VUELTA,
        pedir=lambda datos: {"id_token": token},
    )


def test_lee_el_id_token_de_google() -> None:
    cuenta = _canjear(_token())
    assert cuenta == google.CuentaDeGoogle(
        sub="1234", email="lucia@gmail.com", nombre="Lucía Prieto"
    )


@pytest.mark.parametrize(
    ("cambios", "motivo"),
    [
        ({"aud": "otra-aplicacion"}, "fallo"),
        ({"iss": "https://otro-emisor.example"}, "fallo"),
        ({"exp": int(time.time()) - 10}, "fallo"),
        ({"email_verified": False}, "sin-verificar"),
        ({"email": ""}, "sin-verificar"),
    ],
)
def test_rechaza_un_id_token_que_no_vale(cambios: dict, motivo: str) -> None:
    with pytest.raises(google.ErrorDeGoogle) as exc:
        _canjear(_token(**cambios))
    assert exc.value.motivo == motivo


def test_el_canje_manda_lo_que_pide_google() -> None:
    enviado: dict = {}

    def pedir(datos):
        enviado.update(datos)
        return {"id_token": _token()}

    google.canjear_codigo(
        "el-codigo", client_id=CLIENTE, client_secret="s", redirect_uri=VUELTA, pedir=pedir
    )
    assert enviado == {
        "code": "el-codigo",
        "client_id": CLIENTE,
        "client_secret": "s",
        "redirect_uri": VUELTA,
        "grant_type": "authorization_code",
    }
