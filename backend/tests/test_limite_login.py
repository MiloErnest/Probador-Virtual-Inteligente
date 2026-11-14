"""Limitación #8: el inicio de sesión ya no admite intentos sin fin."""

from fastapi.testclient import TestClient

from app.core.config import settings
from app.services.limite_intentos import LimiteDeIntentos
from tests.conftest import REGISTERED_USER, register_and_login


def _entrar(client: TestClient, email: str, password: str):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def test_tras_cinco_fallos_contra_una_cuenta_ni_la_contrasena_buena_entra(
    client: TestClient,
) -> None:
    register_and_login(client)
    email = REGISTERED_USER["email"]

    for _ in range(settings.LOGIN_MAX_FALLOS):
        assert _entrar(client, email, "no-es-la-buena").status_code == 401

    bloqueado = _entrar(client, email, REGISTERED_USER["password"])
    assert bloqueado.status_code == 429
    assert "Demasiados intentos" in bloqueado.json()["detail"]
    assert int(bloqueado.headers["Retry-After"]) > 0


def test_el_limite_no_delata_si_la_cuenta_existe(client: TestClient) -> None:
    register_and_login(client)

    respuestas = {}
    for email in (REGISTERED_USER["email"], "nadie@example.com"):
        for _ in range(settings.LOGIN_MAX_FALLOS):
            _entrar(client, email, "no-es-la-buena")
        respuestas[email] = _entrar(client, email, "no-es-la-buena")

    existente, inexistente = respuestas.values()
    assert existente.status_code == inexistente.status_code == 429
    assert existente.json() == inexistente.json()


def test_entrar_bien_borra_los_fallos_de_esa_cuenta(client: TestClient) -> None:
    register_and_login(client)
    email, buena = REGISTERED_USER["email"], REGISTERED_USER["password"]

    for _ in range(settings.LOGIN_MAX_FALLOS - 1):
        _entrar(client, email, "no-es-la-buena")
    assert _entrar(client, email, buena).status_code == 200

    # Si los fallos siguieran contando, el siguiente error ya bloquearía.
    for _ in range(settings.LOGIN_MAX_FALLOS - 1):
        assert _entrar(client, email, "no-es-la-buena").status_code == 401
    assert _entrar(client, email, buena).status_code == 200


def test_una_direccion_que_prueba_muchas_cuentas_tambien_se_para(client: TestClient) -> None:
    for i in range(settings.LOGIN_MAX_FALLOS_POR_IP):
        # Cada correo distinto: el límite por cuenta no salta nunca.
        assert _entrar(client, f"victima{i}@example.com", "123456789").status_code == 401

    assert _entrar(client, "otra@example.com", "123456789").status_code == 429


def test_los_fallos_caducan_con_la_ventana() -> None:
    ahora = [1000.0]
    limite = LimiteDeIntentos(ventana_s=900, reloj=lambda: ahora[0])

    for _ in range(3):
        limite.fallo("clave")
    assert limite.espera("clave", maximo=3) == 900

    ahora[0] += 600
    assert limite.espera("clave", maximo=3) == 300, "faltan cinco minutos"

    ahora[0] += 300
    assert limite.espera("clave", maximo=3) == 0, "pasada la ventana, se puede otra vez"
