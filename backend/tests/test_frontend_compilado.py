"""El frontend compilado servido por el backend (la demostración publicada).

`app/core/frontend.py`: un archivo de `dist/` se sirve tal cual, cualquier otra
ruta devuelve `index.html` —la aplicación usa BrowserRouter—, y bajo `/api/`
una operación inexistente sigue siendo un 404 en JSON.
"""

from pathlib import Path

import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient

from app.core.frontend import montar_frontend

INDICE = "<!doctype html><title>TRAMA</title><div id=root></div>"


@pytest.fixture
def cliente(tmp_path: Path) -> TestClient:
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(INDICE, encoding="utf-8")
    (dist / "assets" / "app-1a2b.js").write_text("console.log(1)", encoding="utf-8")
    (dist / "sw.js").write_text("// sw", encoding="utf-8")
    # Un archivo FUERA de dist/: no tiene que poder pedirse con «..».
    (tmp_path / "secreto.txt").write_text("no", encoding="utf-8")

    app = FastAPI()
    api = APIRouter()

    @api.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(api, prefix="/api")
    montar_frontend(app, dist)
    return TestClient(app)


def test_la_raiz_y_las_rutas_de_la_aplicacion_devuelven_el_indice(cliente):
    for ruta in ("/", "/probador", "/telas/3", "/bocetos?prenda=2"):
        r = cliente.get(ruta)
        assert r.status_code == 200, ruta
        assert r.text == INDICE, ruta
        assert r.headers["cache-control"] == "no-cache", ruta


def test_un_comprobador_de_estado_puede_preguntar_con_head(cliente):
    for ruta in ("/", "/probador"):
        assert cliente.head(ruta).status_code == 200, ruta


def test_un_archivo_de_dist_se_sirve_tal_cual(cliente):
    r = cliente.get("/assets/app-1a2b.js")
    assert r.status_code == 200
    assert r.text == "console.log(1)"
    # Lleva hash en el nombre: se puede guardar en caché.
    assert "cache-control" not in r.headers


def test_el_service_worker_no_se_guarda_en_cache(cliente):
    r = cliente.get("/sw.js")
    assert r.status_code == 200
    assert r.headers["cache-control"] == "no-cache"


def test_la_api_sigue_respondiendo(cliente):
    assert cliente.get("/api/health").json() == {"status": "ok"}


def test_una_operacion_que_no_existe_es_un_404_en_json_no_la_pagina(cliente):
    for ruta in ("/api/no-existe", "/api", "/api/"):
        r = cliente.get(ruta)
        assert r.status_code == 404, ruta
        assert r.headers["content-type"].startswith("application/json"), ruta


def test_no_se_sale_de_dist(cliente):
    for ruta in ("/../secreto.txt", "/%2e%2e/secreto.txt", "/assets/../../secreto.txt"):
        r = cliente.get(ruta)
        assert "no" != r.text, ruta


def test_sin_indice_no_arranca(tmp_path):
    with pytest.raises(RuntimeError):
        montar_frontend(FastAPI(), tmp_path)
