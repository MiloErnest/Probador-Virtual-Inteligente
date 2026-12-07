from sqlalchemy import create_engine

from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.operations import Operations
from alembic.script import ScriptDirectory
from app.models import Base
from app.models.fabric import Fabric
from app.tresd.caida import simular
from tests.conftest import auth_headers, make_image_bytes, register_and_login


def test_caida_reproducible():
    seda = simular(90, "100% seda", "Tafetán")
    denim = simular(400, "100% algodón", "Denim")
    assert seda["coefficient"] < denim["coefficient"]
    assert simular(90, "algodón", "")["coefficient"] > simular(300, "algodón", "")["coefficient"]
    assert seda["coefficient"] < simular(400, "algodón", "Lona")["coefficient"]
    simular.cache_clear()
    assert seda == simular(90, "100% seda", "Tafetán")


def test_escala_catalogo(auth_client):
    ruta = "/api/fabrics"
    creada = auth_client.post(ruta, json={"name": "Vichy", "tile_width_cm": 6.0952})
    assert creada.status_code == 201
    assert creada.json()["tile_width_cm"] == 6.0952
    ruta += f"/{creada.json()['id']}"
    assert auth_client.patch(ruta, json={"tile_width_cm": 8}).json()["tile_width_cm"] == 8
    assert auth_client.get(ruta).json()["tile_width_cm"] == 8
    assert auth_client.get(ruta + "/drape").status_code == 422
    imagen = {"file": ("mosaico.png", make_image_bytes(), "image/png")}
    assert auth_client.post(ruta + "/texture", files=imagen).json()["tile_width_cm"] == 8
    assert auth_client.post(ruta + "/texture", files=imagen).json()["tile_width_cm"] is None
    _, token = register_and_login(auth_client, email="cliente3d@example.com")
    assert (
        auth_client.patch(ruta, json={"tile_width_cm": 1}, headers=auth_headers(token)).status_code
        == 403
    )


def test_caida_privada(client, user_token, db_session):
    user, token = user_token
    tela = Fabric(name="Mi seda", owner_id=user["id"], weight_gsm=90, composition="seda")
    db_session.add(tela)
    db_session.commit()
    ruta = f"/api/fabrics/{tela.id}/drape"
    client.cookies.clear()
    assert client.get(ruta).status_code == 404
    _, otro = register_and_login(client, email="otro3d@example.com")
    assert client.get(ruta, headers=auth_headers(otro)).status_code == 404
    assert client.get(ruta, headers=auth_headers(token)).status_code == 200


def test_calibrar_tela_propia(auth_client):
    creada = auth_client.post(
        "/api/my-fabrics",
        data={
            "name": "Mi muestra",
            "pattern": "solid",
            "tile_width_cm": "7.25",
            "weight_gsm": "90",
        },
        files={"file": ("tela.png", make_image_bytes(), "image/png")},
    )
    assert creada.status_code == 201, creada.text
    assert creada.json()["tile_width_cm"] == 7.25
    ruta = f"/api/my-fabrics/{creada.json()['id']}"
    assert creada.json()["weight_gsm"] == 90
    assert auth_client.patch(ruta, json={"weight_gsm": 0}).status_code == 422
    assert auth_client.patch(ruta, json={"weight_gsm": 140}).json()["weight_gsm"] == 140
    assert auth_client.patch(ruta, json={"tile_width_cm": 0}).status_code == 422
    assert auth_client.patch(ruta, json={"tile_width_cm": None}).status_code == 200
    assert auth_client.get(ruta).json()["tile_width_cm"] is None


def test_migracion_conserva_telas_previas():
    motor = create_engine("sqlite://")
    revision = (
        ScriptDirectory.from_config(Config("alembic.ini")).get_revision("c71dd64310ab").module
    )
    with motor.begin() as conexion:
        Base.metadata.create_all(conexion)
        contexto = MigrationContext.configure(conexion)
        with Operations.context(contexto):
            revision.downgrade()
            conexion.exec_driver_sql(
                "INSERT INTO fabrics (name, currency, pattern, default_repeat, active) VALUES ('Anterior', 'EUR', 'solid', 6, 1)"
            )
            revision.upgrade()
        assert (
            conexion.exec_driver_sql(
                "SELECT tile_width_cm FROM fabrics WHERE name='Anterior'"
            ).scalar_one()
            is None
        )
        assert compare_metadata(contexto, Base.metadata) == []
    motor.dispose()
