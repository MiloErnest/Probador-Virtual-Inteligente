"""Procesado de pruebas fuera del ciclo de la petición.

POR QUÉ ABRE SU PROPIA SESIÓN
-----------------------------
La tarea corre DESPUÉS de que la respuesta HTTP se haya enviado, y para
entonces la sesión de base de datos de esa petición ya está cerrada. Usarla
daría un error de sesión cerrada la primera vez que se guarde el resultado.

POR QUÉ `BackgroundTasks` Y NO UNA COLA
---------------------------------------
Regla 11 del proyecto: nada de infraestructura por si acaso. Una cola son tres
piezas más —intermediario, trabajador, supervisión— para un problema que hoy no
existe: un proceso y unos pocos usuarios.

Su límite está asumido: si el proceso se para mientras una prueba está en
marcha, esa prueba no termina. No hay reintentos —repetir una generación a
ciegas podría gastar dos veces la cuota o el dinero—. Hasta el 14/11/2026 se
quedaba además en `processing` PARA SIEMPRE y la pantalla esperaba sin fin;
ahora, al arrancar, `recuperar_al_arrancar` la da por fallida con un mensaje
que dice qué hacer. Con un solo proceso eso es exacto: al arrancar no hay
ningún trabajo en marcha. Con varios procesos habría que distinguir de quién
es cada trabajo, y entonces sí tocaría una cola.
"""

import logging

from app.core.database import SessionLocal
from app.repositories.fabric import FabricRepository
from app.repositories.fabric_trial import FabricTrialRepository
from app.repositories.garment_upload import GarmentUploadRepository
from app.services.fabric_trial import FabricTrialService
from app.services.storage import get_storage

logger = logging.getLogger("app.trials")


def run_trial_job(trial_id: int) -> None:
    """Procesa una prueba. Nunca lanza: es el final de la cadena."""
    try:
        with SessionLocal() as session:
            servicio = FabricTrialService(
                FabricTrialRepository(session),
                GarmentUploadRepository(session),
                FabricRepository(session),
                get_storage(),
            )
            servicio.process(trial_id)
    except Exception:  # noqa: BLE001
        # Si esto explota, nadie lo recoge: no hay nadie esperando la
        # excepción. Sin el registro, la prueba se quedaría en `processing`
        # para siempre y no habría ni rastro de por qué.
        logger.exception("Falló el procesado de la prueba %s", trial_id)


def run_try_on_job(try_on_id: int) -> None:
    """Procesa una prueba sobre persona. Mismas reglas que `run_trial_job`."""
    from app.repositories.person_photo import PersonPhotoRepository
    from app.repositories.try_on import TryOnRepository
    from app.services.try_on import TryOnService

    try:
        with SessionLocal() as session:
            TryOnService(
                TryOnRepository(session),
                PersonPhotoRepository(session),
                FabricTrialRepository(session),
                GarmentUploadRepository(session),
                get_storage(),
            ).process(try_on_id)
    except Exception:  # noqa: BLE001
        logger.exception("Falló el procesado de la prueba sobre persona %s", try_on_id)


def run_sketch_job(upload_id: int) -> None:
    """Genera la prenda de un boceto. Mismas reglas que `run_trial_job`."""
    from app.services.garment_upload import GarmentUploadService

    try:
        with SessionLocal() as session:
            GarmentUploadService(
                GarmentUploadRepository(session),
                FabricTrialRepository(session),
                get_storage(),
            ).generar(upload_id)
    except Exception:  # noqa: BLE001
        logger.exception("Falló la generación de la prenda del boceto %s", upload_id)


#: Lo que ve el usuario en una prueba que se cortó por un reinicio.
MENSAJE_INTERRUMPIDA = (
    "Se interrumpió porque el servidor se reinició mientras se generaba. "
    "No se completó: vuelve a lanzarla."
)


def recuperar_interrumpidos(session) -> dict[str, int]:  # noqa: ANN001
    """Da por fallido todo lo que quedó a medias. Devuelve cuántos de cada tipo."""
    from app.repositories.try_on import TryOnRepository

    return {
        "pruebas de tela": FabricTrialRepository(session).marcar_interrumpidas(
            MENSAJE_INTERRUMPIDA
        ),
        "prendas de boceto": GarmentUploadRepository(session).marcar_interrumpidas(
            MENSAJE_INTERRUMPIDA
        ),
        "pruebas sobre persona": TryOnRepository(session).marcar_interrumpidas(
            MENSAJE_INTERRUMPIDA
        ),
    }


def recuperar_al_arrancar() -> None:
    """Lo llama el arranque de la aplicación. Nunca lanza: la base puede estar caída."""
    try:
        with SessionLocal() as session:
            cuentas = recuperar_interrumpidos(session)
    except Exception as exc:  # noqa: BLE001
        logger.warning("No se pudieron revisar los trabajos interrumpidos: %s", exc)
        return
    hechas = {tipo: n for tipo, n in cuentas.items() if n}
    if hechas:
        logger.warning(
            "Trabajos interrumpidos por el reinicio, marcados como fallidos: %s",
            ", ".join(f"{n} {tipo}" for tipo, n in hechas.items()),
        )
