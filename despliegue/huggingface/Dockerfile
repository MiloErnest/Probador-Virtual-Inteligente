# La demostración publicada, en UN contenedor (Hugging Face Spaces, plan gratuito).
#
# No es la imagen de producción: es la aplicación entera —página, API, base de
# datos— en un solo proceso de arranque, porque un Space de Docker expone un
# único puerto (7860) y no tiene Compose. Para desarrollo y para la versión
# «de verdad» siguen valiendo `docker-compose.yml` y los Dockerfile de
# `backend/` y `frontend/`.
#
# Se construye desde la carpeta que arma `publicar-demo.ps1` (despliegue/_space),
# que tiene esta forma:
#
#   Dockerfile, README.md, arrancar.sh
#   backend/  frontend/  assets/  catalogo/
#
# POR QUÉ POSTGRESQL DENTRO Y NO SQLITE: las migraciones de Alembic usan
# funciones de PostgreSQL (`now()` como valor por defecto) y no corren en SQLite
# (medido el 30/11/2026). Meter el servidor en el contenedor conserva el
# esquema de siempre sin tocar la capa de datos. El disco del plan gratuito se
# borra al reiniciar el Space, así que cada arranque parte de cero y siembra la
# demostración otra vez: es lo que se quiere.

# --- Etapa 1: el frontend compilado ---
FROM node:24-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Vacío: la página pide /api y /media a su propio origen, que aquí es el
# mismo proceso que la sirve.
ENV VITE_API_BASE_URL=""
RUN npm run build

# --- Etapa 2: backend + base de datos ---
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# PostgreSQL de Debian (bookworm: la 15). La 16 de desarrollo no aporta nada
# que el esquema use, y así no hace falta añadir el repositorio de PostgreSQL.
RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
COPY assets/ /app/assets/
COPY catalogo/ /app/despliegue/catalogo/
COPY arrancar.sh /app/arrancar.sh
COPY --from=frontend /src/dist /app/frontend-dist

# Hugging Face ejecuta los Spaces con el usuario 1000; se crea con ese número.
RUN useradd --create-home --uid 1000 user \
    && mkdir -p /app/backend/storage \
    && chown -R user:user /app
USER user
ENV HOME=/home/user

# Configuración de la demostración. Los SECRETOS no van aquí: DEMO_PASSWORD y
# HF_TOKEN se ponen en Settings → Variables and secrets del Space, y
# SECRET_KEY, si no se pone, la genera arrancar.sh en cada arranque.
ENV ENVIRONMENT=production \
    DEBUG=false \
    DATABASE_URL="postgresql+psycopg://demo@/demo?host=/tmp" \
    FRONTEND_DIST_DIR=/app/frontend-dist \
    PUBLIC_BASE_URL="" \
    AI_PROVIDER=none \
    VTO_PROVIDER=fashn \
    DEMO_EMAIL=demo@example.com

EXPOSE 7860
CMD ["bash", "/app/arrancar.sh"]
