"""Arranque de la demostración en un Space de Hugging Face (SDK Gradio).

POR QUÉ ESTE ARCHIVO Y NO UN DOCKERFILE
---------------------------------------
Los Spaces de Docker son de pago; los de Gradio, no. Un Space de Gradio
instala `requirements.txt` y los paquetes de sistema de `packages.txt`, y
ejecuta `app.py` esperando un servidor en el puerto 7860. No hace falta usar
Gradio para nada: este archivo levanta la aplicación de siempre.

En este orden, y no en otro: la base de datos, el esquema (Alembic necesita la
base), la siembra (necesita el esquema) y, lo último, el servidor.

1. **PostgreSQL dentro del Space** (`packages.txt`), solo en un socket local:
   nadie de fuera llega a él. No SQLite: las migraciones usan `now()` y no
   corren ahí (medido el 30/11/2026).
2. **El disco se borra al reiniciar** el Space, así que cada arranque migra y
   siembra la cuenta de demostración desde cero (`scripts/demo.py`). Para
   conservar los datos (Ep12-Hu11, ver `docs/sprint14/publicacion-persistente.md`):
   el secreto `DATABASE_URL` con una base de fuera (Neon, plan gratuito) y un
   Storage Bucket montado en `/data` para las imágenes. Entonces la siembra
   conserva la cuenta que ya existe, y conviene el secreto `SECRET_KEY` para
   que las sesiones abiertas no caduquen con cada reinicio.
3. **El frontend llega ya compilado** (`frontend-dist/`, lo compila
   `publicar-demo.ps1`): un Space de Gradio no tiene Node. Lo sirve el backend
   (`FRONTEND_DIST_DIR`, ver `backend/app/core/frontend.py`).

Con `DATABASE_URL` ya puesta no arranca PostgreSQL: así se prueba este mismo
archivo en el equipo de desarrollo, contra una base que ya existe.
"""

from __future__ import annotations

import glob
import os
import secrets
import shutil
import subprocess
import sys
from pathlib import Path

try:
    # El hardware gratuito de la cuenta es ZeroGPU (CPU Basic sale desactivado),
    # y un Space de ZeroGPU se apaga al arrancar si no declara al menos una
    # función con @spaces.GPU («No @spaces.GPU function detected during
    # startup», medido el 30/11/2026). La aplicación no usa GPU: las telas las
    # pone el motor determinista en CPU, y el probador llama al Space de FASHN.
    # Esta función solo cumple esa condición; no se llama nunca.
    #
    # Declararla no basta: `spaces` AVISA a la plataforma de que el arranque
    # terminó (`zerogpu_startup`) desde el arranque de Gradio, que aquí no se
    # usa. Sin ese aviso el Space se apagaba igual; se hace a mano en main(),
    # justo antes de servir (leído en el código de spaces 0.52.1).
    import spaces
    from spaces import zero as _zero

    @spaces.GPU(duration=1)
    def _gpu_sin_uso() -> None:
        return None

except ImportError:  # fuera del Space (en local) no está el paquete `spaces`
    _zero = None

AQUI = Path(__file__).resolve().parent
BACKEND = AQUI / "backend"
PGDATA = Path(os.environ.get("PGDATA", "/tmp/pgdata"))


def _por_defecto(nombre: str, valor: str) -> None:
    """Pone la variable si no viene ya de los ajustes del Space."""
    os.environ.setdefault(nombre, valor)


def _levantar_postgresql() -> str:
    """Arranca PostgreSQL en /tmp y devuelve la URL de conexión."""
    binarios = glob.glob("/usr/lib/postgresql/*/bin")
    if not binarios:
        sys.exit("No está PostgreSQL: falta `postgresql` en packages.txt.")
    pg = Path(max(binarios, key=lambda b: int(Path(b).parent.name)))

    # En un Space de ZeroGPU la aplicación corre como ROOT, y PostgreSQL se
    # niega a crear su base como root («initdb: cannot be run as root», medido
    # el 30/11/2026). Sus procesos van con el usuario de sistema `postgres`,
    # que crea el propio paquete; la aplicación se conecta por el socket igual.
    como = ["runuser", "-u", "postgres", "--"] if os.geteuid() == 0 else []
    PGDATA.mkdir(parents=True, exist_ok=True)
    if como:
        shutil.chown(PGDATA, user="postgres", group="postgres")

    if not (PGDATA / "PG_VERSION").is_file():
        # trust: la base solo escucha en un socket local (listen_addresses
        # vacío), no en la red.
        subprocess.run(
            [*como, pg / "initdb", "-D", PGDATA, "-U", "demo", "--auth=trust", "-E", "UTF8",
             "--locale=C.UTF-8"],
            check=True, stdout=subprocess.DEVNULL,
        )
    subprocess.run(
        [*como, pg / "pg_ctl", "-D", PGDATA, "-o", "-c listen_addresses='' -k /tmp", "-w",
         "-l", PGDATA / "postgres.log", "start"],
        check=True,
    )
    subprocess.run([*como, pg / "createdb", "-h", "/tmp", "-U", "demo", "demo"], stderr=subprocess.DEVNULL)
    return "postgresql+psycopg://demo@/demo?host=/tmp"


def _carpeta_de_imagenes() -> str:
    """/data/storage si hay un volumen escribible en /data; si no, /tmp."""
    volumen = Path(os.environ.get("VOLUMEN_PERSISTENTE", "/data"))
    if volumen.is_dir() and os.access(volumen, os.W_OK):
        print(f"Imágenes en el volumen persistente {volumen}.")
        return str(volumen / "storage")
    return "/tmp/trama-storage"


def main() -> None:
    if "DATABASE_URL" not in os.environ:
        os.environ["DATABASE_URL"] = _levantar_postgresql()

    _por_defecto("ENVIRONMENT", "production")
    _por_defecto("DEBUG", "false")
    _por_defecto("FRONTEND_DIST_DIR", str(AQUI / "frontend-dist"))
    # Ep12-Hu11: con un Storage Bucket montado en /data (ajustes del Space ->
    # Volumes), las imágenes van ahí y sobreviven a los reinicios. Sin él, al
    # disco efímero de siempre. La base persistente es aparte: DATABASE_URL.
    _por_defecto("STORAGE_DIR", _carpeta_de_imagenes())
    _por_defecto("PUBLIC_BASE_URL", "")
    # Los bocetos necesitan la IA de OpenAI, que se cobra por imagen. Se enciende
    # solo si el Space tiene el secreto OPENAI_API_KEY, y con un tope bajo: lo
    # decidió el usuario el 30/11/2026 («el profesor quería algo perfectamente
    # funcional»). El gasto queda acotado por tres sitios: solo genera una cuenta
    # con el correo verificado —en la demo no sale correo, así que solo la de
    # demostración—; este tope por día; y el límite mensual del panel de OpenAI.
    _por_defecto("AI_PROVIDER", "openai" if os.environ.get("OPENAI_API_KEY") else "none")
    _por_defecto("AI_TRIALS_PER_USER_PER_DAY", "5")
    # Sin SMTP, el enlace de verificación NO va al registro: es lo que impide
    # que una cuenta nueva se verifique y gaste (app/services/correo.py).
    _por_defecto("MAIL_LINKS_IN_LOG", "false")
    _por_defecto("VTO_PROVIDER", "fashn")
    _por_defecto("DEMO_EMAIL", "demo@example.com")
    # Sin SECRET_KEY de secreto, una aleatoria por arranque: como la base
    # también se rehace en cada arranque, no hay sesiones que conservar.
    _por_defecto("SECRET_KEY", secrets.token_urlsafe(48))

    os.chdir(BACKEND)
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], check=True)
    # Las rutas, explícitas: las de por defecto son las del repositorio
    # (despliegue/catalogo), y en el Space el catálogo está en catalogo/.
    siembra = subprocess.run([
        sys.executable, "-m", "scripts.demo", "sembrar",
        "--catalogo", str(AQUI / "catalogo"),
        "--prendas", str(AQUI / "assets" / "prendas-de-ejemplo"),
    ])
    if siembra.returncode != 0:
        print("AVISO: la siembra de la demostración no terminó bien; la aplicación arranca igual.")

    # La configuración se lee al importar, así que el import va después de
    # poner las variables.
    sys.path.insert(0, str(BACKEND))
    import uvicorn  # noqa: PLC0415

    if _zero is not None and _zero.zerogpu_mode_enabled():
        _zero.zerogpu_startup()

    # proxy_headers: detrás del proxy de Hugging Face, la dirección del cliente
    # viene en X-Forwarded-For. Sin esto, el límite de intentos de inicio de
    # sesión vería a todo el mundo con la misma dirección.
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "7860")),
        proxy_headers=True,
        forwarded_allow_ips="*",
    )


if __name__ == "__main__":
    main()
