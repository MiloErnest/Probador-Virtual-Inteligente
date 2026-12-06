"""Sprint 14: una prueba por criterio que se puede comprobar sin salir del equipo.

- Ep12-Hu11: la demostración conserva sus datos entre reinicios. La base va
  fuera (Neon: su URL llega como `postgresql://`) y las imágenes, en un volumen
  montado en `/data`; la siembra conserva la cuenta que ya existe.
"""

import importlib.util
from pathlib import Path

import pytest
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_password, verify_password
from app.repositories.user import UserRepository
from scripts import demo

RAIZ = Path(__file__).resolve().parents[2]


# --------------------------------------------------------------- Ep12-Hu11


@pytest.mark.parametrize(
    "url",
    [
        "postgresql://usuario:clave@ep-algo.neon.tech/neondb?sslmode=require",
        "postgres://usuario:clave@ep-algo.neon.tech/neondb?sslmode=require",
    ],
)
def test_la_url_de_una_base_alojada_usa_psycopg(url):
    ajustes = Settings(DATABASE_URL=url)
    assert ajustes.DATABASE_URL == (
        "postgresql+psycopg://usuario:clave@ep-algo.neon.tech/neondb?sslmode=require"
    )


def test_una_url_con_driver_no_se_toca():
    for url in ("postgresql+psycopg://a@b/c", "sqlite:///:memory:"):
        assert Settings(DATABASE_URL=url).DATABASE_URL == url


def test_la_siembra_conserva_la_cuenta_que_ya_existe(db_session: Session):
    usuarios = UserRepository(db_session)
    cuenta = usuarios.create(
        name="Taller de demostración",
        email="demo@example.com",
        password_hash=hash_password("contraseña-vieja"),
    )
    usuarios.save(cuenta)

    assert demo._conservar_cuenta(db_session, "demo@example.com", "contraseña-nueva")

    misma = usuarios.get_by_email("demo@example.com")
    assert misma.id == cuenta.id  # no se borró ni se rehízo
    assert verify_password("contraseña-nueva", misma.password_hash)
    assert misma.email_verified_at is not None


def test_sin_cuenta_previa_la_siembra_la_crea(db_session: Session):
    assert not demo._conservar_cuenta(db_session, "nadie@example.com", "una-contraseña")


def test_demo_rehacer_vuelve_a_sembrar_desde_cero(monkeypatch):
    monkeypatch.delenv("DEMO_REHACER", raising=False)
    assert not demo._rehacer()
    monkeypatch.setenv("DEMO_REHACER", "true")
    assert demo._rehacer()


def _arranque_del_space():
    ruta = RAIZ / "despliegue" / "huggingface" / "app.py"
    spec = importlib.util.spec_from_file_location("arranque_space", ruta)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def test_con_volumen_las_imagenes_van_al_volumen(monkeypatch, tmp_path: Path):
    monkeypatch.setenv("VOLUMEN_PERSISTENTE", str(tmp_path))
    assert _arranque_del_space()._carpeta_de_imagenes() == str(tmp_path / "storage")


def test_sin_volumen_las_imagenes_van_al_disco_efimero(monkeypatch, tmp_path: Path):
    monkeypatch.setenv("VOLUMEN_PERSISTENTE", str(tmp_path / "no-existe"))
    assert _arranque_del_space()._carpeta_de_imagenes() == "/tmp/trama-storage"
