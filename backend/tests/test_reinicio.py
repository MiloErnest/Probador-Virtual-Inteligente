"""Limitación #15: lo que se queda a medias cuando el servidor se reinicia.

Las tareas corren con `BackgroundTasks`, dentro del proceso. Si el proceso se
para —un reinicio, el `--reload` del desarrollo, cerrar el lanzador— la tarea
muere con él, y hasta el 14/11/2026 la fila se quedaba en `processing` para
siempre: la pantalla esperaba sin fin una prueba que nadie estaba haciendo.

Al arrancar, `recuperar_interrumpidos` las da por fallidas con un mensaje que
dice qué hacer. No las reintenta: repetir una generación a ciegas podría
gastar dos veces la cuota de Hugging Face o el dinero de OpenAI.
"""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.fabric_trial import TrialStatus
from app.models.garment_upload import GarmentKind, GarmentStatus
from app.models.try_on import GarmentCategory
from app.repositories.fabric_trial import FabricTrialRepository
from app.repositories.garment_upload import GarmentUploadRepository
from app.repositories.person_photo import PersonPhotoRepository
from app.repositories.try_on import TryOnRepository
from app.services.trial_jobs import MENSAJE_INTERRUMPIDA, recuperar_interrumpidos


def _probar(client: TestClient, prenda: dict, tela: dict) -> dict:
    respuesta = client.post(
        "/api/trials", json={"garment_upload_id": prenda["id"], "fabric_id": tela["id"]}
    )
    assert respuesta.status_code == 202, respuesta.text
    return respuesta.json()


def test_al_arrancar_lo_que_quedo_a_medias_pasa_a_fallido_con_un_mensaje(
    auth_client: TestClient,
    db_session: Session,
    uploaded_garment: dict,
    fabric_with_texture: dict,
) -> None:
    pruebas = FabricTrialRepository(db_session)
    terminada = pruebas.get_by_id(_probar(auth_client, uploaded_garment, fabric_with_texture)["id"])
    cortada = pruebas.get_by_id(_probar(auth_client, uploaded_garment, fabric_with_texture)["id"])
    en_cola = pruebas.get_by_id(_probar(auth_client, uploaded_garment, fabric_with_texture)["id"])
    assert terminada.status == TrialStatus.COMPLETED
    # Lo que dejaría un proceso que muere a mitad: una en marcha y otra sin empezar.
    cortada.status = TrialStatus.PROCESSING
    pruebas.save(cortada)
    en_cola.status = TrialStatus.PENDING
    pruebas.save(en_cola)

    # Un boceto que se estaba generando, y una prueba sobre persona en marcha.
    user_id = terminada.user_id
    boceto = GarmentUploadRepository(db_session).create(
        user_id=user_id,
        name="Vestido a medias",
        kind=GarmentKind.SKETCH,
        status=GarmentStatus.PROCESSING,
        image_key="garments/boceto.png",
        sketch_key="garments/boceto.png",
    )
    foto = PersonPhotoRepository(db_session).create(
        user_id=user_id, image_key="people/yo.jpg", width=600, height=900
    )
    sobre_persona = TryOnRepository(db_session).create(
        user_id=user_id,
        person_photo_id=foto.id,
        fabric_trial_id=terminada.id,
        category=GarmentCategory.TOP,
        status=TrialStatus.PROCESSING,
    )

    cuentas = recuperar_interrumpidos(db_session)

    assert cuentas == {
        "pruebas de tela": 2,
        "prendas de boceto": 1,
        "pruebas sobre persona": 1,
    }
    for prueba_id in (cortada.id, en_cola.id):
        vista = auth_client.get(f"/api/trials/{prueba_id}").json()
        assert vista["status"] == "failed"
        assert vista["error_message"] == MENSAJE_INTERRUMPIDA

    db_session.expire_all()
    assert GarmentUploadRepository(db_session).get_by_id(boceto.id).status == GarmentStatus.FAILED
    assert TryOnRepository(db_session).get_by_id(sobre_persona.id).status == TrialStatus.FAILED

    # Lo terminado no se toca: ni su estado ni su imagen.
    intacta = auth_client.get(f"/api/trials/{terminada.id}").json()
    assert intacta["status"] == "completed"
    assert intacta["output_image_url"]
    assert intacta["error_message"] is None


def test_sin_nada_a_medias_no_cambia_nada(db_session: Session) -> None:
    assert recuperar_interrumpidos(db_session) == {
        "pruebas de tela": 0,
        "prendas de boceto": 0,
        "pruebas sobre persona": 0,
    }
