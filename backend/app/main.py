"""Punto de entrada de la aplicación FastAPI.

Ejecutar en desarrollo:
    uvicorn app.main:app --reload
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import api_router
from app.core.config import settings
from app.core.database import get_schema_revision
from app.core.frontend import montar_frontend
from app.services import trial_jobs
from app.services.storage import LocalStorage, get_storage

logger = logging.getLogger("app")
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Carpetas de almacenamiento: se crean siempre, no dependen de la BD.
    storage = get_storage()
    if isinstance(storage, LocalStorage):
        storage.ensure_directories()

    # El esquema lo gobierna Alembic: la aplicación NO crea tablas al arrancar. Solo informa de en qué revisión está la base, para
    # que "falta migrar" no se confunda con "la base está caída".
    #
    # La aplicación arranca igualmente aunque PostgreSQL no esté disponible.
    # Así el frontend puede consultar /api/health y mostrar un diagnóstico
    # claro ("backend arriba, base de datos caída") en lugar de un error de red.
    try:
        revision = get_schema_revision()
    except Exception as exc:  # noqa: BLE001
        logger.warning(
            "No se pudo conectar a la base de datos al arrancar: %s. "
            "La API responderá, pero /api/health indicará database=down.",
            exc,
        )
    else:
        if revision is None:
            logger.warning(
                "La base de datos responde pero no tiene migraciones aplicadas. "
                "Ejecuta 'alembic upgrade head' desde la carpeta backend/."
            )
        else:
            logger.info("Base de datos en la revisión %s.", revision)
            # Lo que se quedó a medias en el proceso anterior no va a terminar:
            # se da por fallido para que la pantalla deje de esperarlo.
            trial_jobs.recuperar_al_arrancar()

    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=(
        "API del Probador Virtual de Telas: el catálogo de telas, las telas de "
        "cada taller, las prendas y los bocetos, las pruebas de tela, el probador "
        "sobre la foto de una persona, las cuentas y las imágenes."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    openapi_url="/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

#: Cabeceras de seguridad en TODAS las respuestas, también las imágenes de
#: /media (Ep5-Hu9). Con el túnel https del 14/11/2026 la aplicación puede
#: quedar a la vista de Internet:
#: - nosniff: el navegador no «adivina» que una imagen subida es HTML o script;
#: - DENY: ninguna web ajena puede meter la API en un marco para engañar clics;
#: - Referrer-Policy: la dirección completa no viaja a otros sitios;
#: - Permissions-Policy: la API no necesita cámara, micrófono ni ubicación.
CABECERAS_DE_SEGURIDAD = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}


@app.middleware("http")
async def cabeceras_de_seguridad(request, call_next):
    respuesta = await call_next(request)
    for nombre, valor in CABECERAS_DE_SEGURIDAD.items():
        respuesta.headers.setdefault(nombre, valor)
    return respuesta


# Sirve las imágenes subidas en /media/<clave>.
# Aceptable en desarrollo y en un despliegue de un solo servidor. En
# producción real conviene delegarlo en Nginx o en un CDN.
settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
app.mount(
    settings.MEDIA_URL_PATH,
    StaticFiles(directory=settings.STORAGE_DIR),
    name="media",
)

app.include_router(api_router, prefix=settings.API_PREFIX)


if settings.FRONTEND_DIST_DIR:
    # La demostración publicada: la misma app sirve la página y la API.
    # Va lo último: su ruta comodín lo acepta todo (ver app/core/frontend.py).
    montar_frontend(app, settings.FRONTEND_DIST_DIR, prefijo_api=settings.API_PREFIX)
else:

    @app.get("/", include_in_schema=False)
    def root() -> dict[str, str]:
        return {
            "service": settings.PROJECT_NAME,
            "version": settings.VERSION,
            "docs": "/docs",
            "health": f"{settings.API_PREFIX}/health",
        }
