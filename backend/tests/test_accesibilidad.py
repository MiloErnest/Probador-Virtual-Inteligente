"""Accesibilidad que se puede comprobar desde el backend (Ep14).

Ep14-Hu4: cada tela se describe con palabras — su color con un nombre que se
entiende, calculado de la tela; su dibujo, su composición y su gramaje —, y esa
descripción viaja con la tela en la API, también en las telas propias.
"""

import pytest

from app.utils.descripcion import describir_tela, nombre_de_color


@pytest.mark.parametrize(
    ("hexa", "esperado"),
    [
        # Colores medidos de las telas reales del catálogo (01/12/2026).
        ("#3a5c96", "azul francia"),
        ("#d6cab2", "crudo"),
        ("#b06a4a", "terracota"),
        ("#2c3f6b", "azul marino"),
        ("#4a4d52", "gris marengo"),
        ("#6d2431", "burdeos"),
        ("#5d6647", "verde oliva"),
        ("#0f0c11", "negro"),
        ("#b68787", "rosa viejo"),
        ("#92b8b2", "verde salvia"),
    ],
)
def test_hu4_el_color_se_dice_con_un_nombre_que_se_entiende(hexa: str, esperado: str) -> None:
    assert nombre_de_color(hexa) == esperado


def test_hu4_sin_color_no_se_inventa_un_nombre() -> None:
    assert nombre_de_color(None) is None
    assert nombre_de_color("rojo") is None


def test_hu4_la_descripcion_dice_dibujo_color_composicion_y_gramaje() -> None:
    texto = describir_tela(
        nombre="Vichy rojo",
        dibujo="checks",
        color_hex="#963c39",
        color_tienda="Rojo y blanco",
        composicion="100% algodón",
        gramaje=140,
    )
    assert texto == "Vichy rojo: tela de cuadros, color rojo y blanco, 100% algodón, 140 g/m²"


def test_hu4_sin_nombre_de_tienda_se_usa_el_calculado_y_en_un_estampado_es_el_dominante() -> None:
    texto = describir_tela(nombre="Mi floral", dibujo="print", color_hex="#263A6B")
    assert texto == "Mi floral: tela estampada, color dominante azul marino"


def test_hu4_la_api_del_catalogo_trae_la_descripcion(auth_client) -> None:
    creada = auth_client.post(
        "/api/fabrics",
        json={
            "name": "Lino de prueba",
            "composition": "100% lino",
            "weight_gsm": 180,
            "color_hex": "#b06a4a",
            "pattern": "textured",
        },
    ).json()
    tela = next(t for t in auth_client.get("/api/fabrics").json() if t["id"] == creada["id"])
    assert tela["color_label"] == "terracota"
    assert (
        tela["accessible_description"]
        == "Lino de prueba: tela con textura, color terracota, 100% lino, 180 g/m²"
    )


def test_hu4_tambien_las_telas_propias_traen_su_descripcion(auth_client) -> None:
    from tests.test_mis_telas import _subir, foto_lisa

    # Una foto de un granate: la tela propia no trae nombre de tienda, así
    # que el color se calcula de lo que se midió en la foto.
    tela = _subir(
        auth_client, "Paño del taller", foto_lisa(color=(110, 30, 45)), composition="Lana"
    )
    assert tela["color_label"] == "burdeos"
    assert tela["accessible_description"] == "Paño del taller: tela lisa, color burdeos, Lana"
    listada = next(t for t in auth_client.get("/api/my-fabrics").json() if t["id"] == tela["id"])
    assert listada["accessible_description"] == tela["accessible_description"]
