#!/usr/bin/env bash
# Arranque de la demostración: base de datos, esquema, siembra y aplicación.
#
# Va en este orden y no en otro: Alembic necesita la base levantada, la siembra
# necesita el esquema, y uvicorn va el último con `exec` para quedarse con el
# PID 1 y recibir la señal de parada del Space.
set -euo pipefail

PGBIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
PGDATA="${PGDATA:-/tmp/pgdata}"

if [ ! -s "$PGDATA/PG_VERSION" ]; then
    # trust: la base solo escucha en un socket local dentro del contenedor
    # (listen_addresses vacío), no en la red. Nadie de fuera puede llegar a ella.
    "$PGBIN/initdb" -D "$PGDATA" -U demo --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null
fi
"$PGBIN/pg_ctl" -D "$PGDATA" -o "-c listen_addresses='' -k /tmp" -w -l /tmp/postgres.log start
"$PGBIN/createdb" -h /tmp -U demo demo 2>/dev/null || true

# Sin SECRET_KEY de secreto, una aleatoria por arranque: como la base también
# se rehace en cada arranque, no hay sesiones que conservar.
if [ -z "${SECRET_KEY:-}" ]; then
    SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(48))')"
    export SECRET_KEY
fi

cd /app/backend
alembic upgrade head
python -m scripts.demo sembrar \
    || echo "AVISO: la siembra de la demostración no terminó bien; la aplicación arranca igual."

# --proxy-headers: detrás del proxy de Hugging Face, la dirección del cliente
# viene en X-Forwarded-For. Sin esto, el límite de intentos de inicio de sesión
# vería a todo el mundo con la misma dirección y bloquearía a todos a la vez.
exec uvicorn app.main:app --host 0.0.0.0 --port 7860 \
    --proxy-headers --forwarded-allow-ips='*'
