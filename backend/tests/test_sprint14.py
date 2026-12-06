"""Sprint 14: una prueba por criterio que se puede comprobar sin salir del equipo.

- Ep12-Hu11: la demostración conserva sus datos entre reinicios. La base va
  fuera (Neon: su URL llega como `postgresql://`) y las imágenes, en un volumen
  montado en `/data`; la siembra conserva la cuenta que ya existe.
- Ep6-Hu12: atenuar la trama exagerada de un mosaico llega al contraste
  objetivo, conserva el color y no abre junta.
- La tela lisa fotografiada (05/12/2026): un jean hecho con el móvil salía
  «como un cuadrado gris». Ahora lleva el grano de la foto, sin pliegues.
- La prenda fotografiada sobre un fondo con dibujo (05/12/2026): una camiseta
  sobre una colcha salía con la colcha entera como «prenda».
"""

import importlib.util
from pathlib import Path

import numpy as np
import pytest
from PIL import Image
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import hash_password, verify_password
from app.repositories.user import UserRepository
from app.textil import digitalizar as dig
from app.textil import tela_propia
from app.textil.tejido_ia import medir_junta
from scripts import demo, suavizar_trama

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


# --------------------------------------------------------------- Ep6-Hu12


def _cesteria(lado: int = 128) -> np.ndarray:
    """Un mosaico periódico con la trama muy marcada, como la franela vieja."""
    y, x = np.mgrid[0:lado, 0:lado]
    bloques = ((x // 16 + y // 16) % 2).astype(np.float64)
    hilo = 0.5 + 0.5 * np.sin(2 * np.pi * x / 4)
    luz = 0.35 + 0.25 * bloques * hilo
    return np.stack([luz, luz * 0.95, luz * 0.9], axis=-1)


def test_suavizar_la_trama_llega_al_objetivo_sin_abrir_junta():
    original = _cesteria()
    assert suavizar_trama.contraste_fino(original) > 0.1

    nuevo, factor = suavizar_trama.suavizar(original, 0.03)

    assert 0 < factor < 1
    assert abs(suavizar_trama.contraste_fino(nuevo) - 0.03) < 0.002
    # el color medio no se mueve
    assert np.allclose(nuevo.mean(axis=(0, 1)), original.mean(axis=(0, 1)), atol=0.005)
    # el desenfoque es circular: sigue siendo un mosaico sin junta
    imagen = Image.fromarray(np.round(nuevo * 255).astype(np.uint8))
    assert medir_junta(imagen) <= 3.0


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


# ------------------------------------------------- La lisa fotografiada


def _denim(lado: int = 900, pliegues: float = 0.0) -> Image.Image:
    """Una sarga de hilo azul y crudo, como el jean que fotografió el usuario."""
    rng = np.random.default_rng(1)
    y, x = np.mgrid[0:lado, 0:lado].astype(np.float32)
    sarga = ((x + y) // 3) % 2
    azul, crudo = np.array([40, 60, 110.0]), np.array([180, 185, 195.0])
    mezcla = np.clip(0.25 + 0.2 * sarga[..., None] + rng.normal(0, 0.08, (lado, lado, 1)), 0, 1)
    px = azul + (crudo - azul) * mezcla
    if pliegues:
        # arrugas de 40 px: más anchas que el hilo, más estrechas que la ventana
        px = px * (1 + pliegues * np.sin(2 * np.pi * (x + 0.3 * y) / 40))[..., None]
    return Image.fromarray(np.clip(px, 0, 255).astype(np.uint8), mode="RGB")


def test_la_lisa_fotografiada_lleva_el_grano_de_la_foto():
    tela = tela_propia.digitalizar(_denim(), "solid")
    color = dig.color_propio(tela_propia.centro(_denim()))
    plana = dig.muestra_lisa(color)

    assert tela.avisos == []
    assert tela.junta < tela_propia.JUNTA_MAXIMA
    # el hilo se ve: más contraste fino que la trama sintética de antes
    assert tela_propia.contraste_fino(tela.mosaico) > 2 * tela_propia.contraste_fino(plana)
    # y el color de la tela es el de siempre
    media = np.asarray(tela.mosaico, dtype=np.float32).reshape(-1, 3).mean(axis=0) / 255
    assert np.allclose(media, color, atol=0.02)


def test_con_pliegues_en_toda_la_foto_se_toma_el_color_y_se_avisa():
    tela = tela_propia.digitalizar(_denim(pliegues=0.3), "solid")
    assert any("pliegues" in aviso for aviso in tela.avisos)
    # no se estampan los pliegues: es la lisa de siempre, con su trama
    assert tela_propia.contraste_fino(tela.mosaico) < 0.03


def test_una_foto_sin_grano_no_sale_como_pintura():
    lisa = Image.new("RGB", (700, 700), (120, 40, 50))
    tela = tela_propia.digitalizar(lisa, "solid")
    assert tela_propia.contraste_fino(tela.mosaico) >= tela_propia.FINO_MINIMO


# ------------------------------------------- La prenda sobre un fondo con dibujo


def _camiseta_sobre_colcha(lado: int = 600) -> tuple[Image.Image, np.ndarray]:
    """Una camiseta marrón con un número blanco, sobre rayas de colores y blanco."""
    y, x = np.mgrid[0:lado, 0:lado]
    franjas = np.array([[235, 150, 190], [120, 80, 170], [230, 230, 235], [200, 200, 210]])
    px = franjas[((x + 0.4 * y) // 45).astype(int) % 4].astype(np.float32)
    px[(np.sin(x / 9.0) > 0.92)] = [40, 40, 45]  # líneas finas oscuras
    cuerpo = (abs(x - lado / 2) < lado * 0.22) & (y > lado * 0.2) & (y < lado * 0.85)
    mangas = (abs(x - lado / 2) < lado * 0.36) & (y > lado * 0.2) & (y < lado * 0.38)
    prenda = cuerpo | mangas
    rng = np.random.default_rng(0)
    px[prenda] = [95, 70, 60] + rng.normal(0, 4, (int(prenda.sum()), 3))
    numero = prenda & (abs(x - lado / 2) < lado * 0.12) & (y > lado * 0.4) & (y < lado * 0.55)
    px[numero] = [230, 230, 235]
    return Image.fromarray(np.clip(px, 0, 255).astype(np.uint8), mode="RGB"), prenda


def test_sobre_un_fondo_con_dibujo_se_recorta_la_prenda_y_no_el_fondo():
    from app.textil.segmentar import segmentar_prenda

    foto, prenda = _camiseta_sobre_colcha()
    recorte = segmentar_prenda(foto)
    mascara = np.asarray(recorte.mascara) > 127

    acierto = (mascara & prenda).sum() / (mascara | prenda).sum()
    assert acierto > 0.9, f"IoU {acierto:.2f}"
    # el número blanco del pecho es prenda, aunque la colcha tenga blanco
    assert mascara[prenda & (np.asarray(foto)[..., 0] > 200)].mean() > 0.95
    assert not recorte.dudoso


def test_el_recorte_sobre_un_fondo_con_dibujo_sale_igual_cada_vez():
    from app.textil.segmentar import segmentar_prenda

    foto, _ = _camiseta_sobre_colcha()
    primera = np.asarray(segmentar_prenda(foto).mascara)
    segunda = np.asarray(segmentar_prenda(foto).mascara)
    assert np.array_equal(primera, segunda)
