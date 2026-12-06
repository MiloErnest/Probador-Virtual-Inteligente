"""Configuración de la aplicación.

Toda la configuración se lee de variables de entorno (o del archivo `.env`).
Ningún secreto vive en el código fuente (Regla 9).

`Settings` es la única fuente de verdad: si un módulo necesita un valor
configurable, lo pide aquí en lugar de leer `os.environ` por su cuenta.
"""

from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

# backend/app/core/config.py -> parents[0]=core, [1]=app, [2]=backend
BACKEND_DIR = Path(__file__).resolve().parents[2]

# Valor centinela de SECRET_KEY. Permite arrancar en local sin configurar
# nada, pero se rechaza explícitamente en producción (ver el validador de
# más abajo): con esta clave conocida, cualquiera puede firmar un token
# válido para cualquier usuario.
DEFAULT_INSECURE_SECRET = "clave-insegura-solo-para-desarrollo"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # --- Aplicación ---
    PROJECT_NAME: str = "Probador Virtual Inteligente"
    VERSION: str = "0.1.0"
    API_PREFIX: str = "/api"
    ENVIRONMENT: Literal["local", "test", "production"] = "local"
    DEBUG: bool = True

    # --- Seguridad ---
    # Firma los tokens JWT. Cambiarla invalida todas las sesiones abiertas.
    SECRET_KEY: str = DEFAULT_INSECURE_SECRET

    # Duración del token de acceso. No hay refresh token ni lista de
    # revocación (Etapa 2): un valor muy alto alarga la ventana en la que un
    # token robado sigue sirviendo, y uno muy bajo obliga a reidentificarse a
    # media sesión. 12 horas cubre una jornada de trabajo del proyecto.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720

    # --- Base de datos ---
    DATABASE_URL: str = "postgresql+psycopg://vfit:vfit_dev_password@localhost:5432/vfit"

    # --- CORS ---
    # `NoDecode` desactiva el parseo JSON automático que pydantic-settings
    # aplica a los campos de tipo complejo. Sin él, el valor del .env se
    # intenta leer como JSON ANTES de que corra el validador de abajo, y una
    # lista separada por comas revienta con SettingsError.
    CORS_ORIGINS: Annotated[list[str], NoDecode] = ["http://localhost:5173"]

    # --- Correo: el enlace de verificación (Ep5-Hu7) ---
    #
    # Sin SMTP_HOST no se envía nada: el enlace se escribe en el registro del
    # servidor, para poder verificar una cuenta en local. Con él, se envía por
    # SMTP con STARTTLS. Con Gmail: smtp.gmail.com, puerto 587, el correo como
    # usuario y una «contraseña de aplicación» (no la de la cuenta), que se
    # crea en la cuenta de Google con la verificación en dos pasos activada.
    # La contraseña, SIEMPRE en el .env.
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    #: Remitente. Vacío: el mismo SMTP_USER.
    MAIL_FROM: str = ""
    #: Dónde abre el enlace del correo: la aplicación web, no la API.
    FRONTEND_URL: str = "http://localhost:5173"
    #: Sin SMTP_HOST, si el correo (con su enlace) se escribe en el registro.
    #: Sí en local, para poder verificar una cuenta. NO en la demostración
    #: publicada: ver `CorreoDescartado` en app/services/correo.py.
    MAIL_LINKS_IN_LOG: bool = True

    # --- Almacenamiento de imágenes ---
    STORAGE_DIR: Path = BACKEND_DIR / "storage"
    MEDIA_URL_PATH: str = "/media"
    #: Delante de las URLs de las imágenes. Vacío: rutas relativas («/media/...»),
    #: que el navegador pide al mismo origen que la página; el frontend las
    #: reenvía al backend. Con «http://localhost:8000», un teléfono no cargaba
    #: ninguna imagen: para él, localhost es el teléfono. Solo se pone un
    #: dominio si las imágenes se sirven desde otro sitio (un CDN, S3).
    PUBLIC_BASE_URL: str = ""
    MAX_UPLOAD_MB: int = 8

    #: El `dist/` de `npm run build`. Vacío (lo normal en local): el frontend
    #: lo sirve Vite. Con valor, lo sirve también este proceso, en el mismo
    #: puerto que la API: es como corre la demostración publicada, que tiene
    #: un solo contenedor y un solo puerto. Ver `app/core/frontend.py`.
    FRONTEND_DIST_DIR: Path | None = None

    # --- Entrar con Google (Ep5-Hu5) ---
    #
    # El cliente OAuth se crea en https://console.cloud.google.com/apis/credentials
    # («ID de cliente de OAuth», tipo «Aplicación web»), y en él se registra
    # GOOGLE_REDIRECT_URI EXACTAMENTE igual. Sin los tres, el botón no aparece.
    # El secreto, como todos, solo en el .env.
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    #: La dirección a la que Google devuelve al navegador. Va al FRONTEND, que
    #: reenvía /api al backend, para que la cookie de sesión quede en el mismo
    #: origen que la página. En local: http://localhost:5173/api/auth/google/callback
    GOOGLE_REDIRECT_URI: str = ""

    @property
    def google_configurado(self) -> bool:
        return bool(
            self.GOOGLE_CLIENT_ID and self.GOOGLE_CLIENT_SECRET and self.GOOGLE_REDIRECT_URI
        )

    # --- Motor generativo para bocetos ---
    #
    # "none"   = no hay motor de IA. Los bocetos no se pueden vestir y se dice
    #            por qué. Es el valor por defecto A PROPÓSITO: que clonar el
    #            repositorio empiece a gastar dinero de alguien sería una
    #            trampa.
    # "openai" = API de OpenAI. SE COBRA POR IMAGEN.
    #
    # Un valor desconocido hace fallar el procesado, nunca cae al motor
    # determinista en silencio. Creer que estás usando la IA cuando en realidad
    # estás multiplicando píxeles sería el peor error posible aquí, y ya se
    # cometió una vez en este proyecto.
    AI_PROVIDER: str = "none"

    #: Se obtiene en https://platform.openai.com/api-keys
    #: NUNCA en el código: este campo se lee del .env, que está en .gitignore.
    OPENAI_API_KEY: str = ""

    # Modelo de imagen para el camino de EDICIÓN de prenda. Configurable porque
    # este catálogo se mueve deprisa y los precios cambian con él.
    #
    # Estuvo en `gpt-image-1-mini` y era un error medido: de los ocho modelos
    # que acepta `images.edit` (dall-e-2, gpt-image-1, gpt-image-1-mini,
    # gpt-image-1.5, gpt-image-2, gpt-image-2-2026-04-21, gpt-image-2.5-sunburst
    # y gpt-image-2.5-flare) era el más débil, y además **el único que rechaza
    # `input_fidelity`**. Como ese 400 se reintenta sin el parámetro, todas las
    # llamadas salían con la fidelidad DESACTIVADA sin que se notara.
    OPENAI_IMAGE_MODEL: str = "gpt-image-2.5-sunburst"

    # Calidad de la edición. Se cobra por píxel generado, así que subirla cuesta;
    # pero con una tela lo que se está mirando ES el detalle fino, y en "auto"
    # el modelo puede elegir una calidad que borra justo eso.
    OPENAI_IMAGE_QUALITY: str = "high"

    # Modelo para sintetizar el MOSAICO de una tela (`app/textil/tejido_ia.py`).
    # Se separa del anterior a propósito: son dos trabajos distintos y conviene
    # poder pagarlos distinto. Éste se ejecuta una vez por tela y para siempre.
    OPENAI_TEXTURE_MODEL: str = "gpt-image-2.5-sunburst"

    # Calidad del mosaico. Aquí sí compensa la alta: el mosaico se genera una
    # sola vez por tela y después lo usan todas las pruebas de todos los
    # usuarios. Es el único sitio del proyecto donde el gasto no se repite.
    OPENAI_TEXTURE_QUALITY: str = "high"

    # `input_fidelity="high"` le dice al modelo que respete el detalle de la
    # imagen de entrada. Es la diferencia entre «tu diseño con otra tela» y
    # «un diseño parecido al tuyo»: sin esto, el modelo mueve los botones,
    # cambia el cuello y reinventa el corte, que es justo lo contrario de lo
    # que le pide una modista.
    OPENAI_INPUT_FIDELITY: Literal["high", "low"] = "high"

    # Corte de la llamada. Debe ser MENOR que el corte del sondeo del navegador
    # (120 s en el frontend); si no, el navegador se rinde antes de que la
    # prueba termine y el usuario no llega a ver el resultado.
    OPENAI_TIMEOUT_SECONDS: int = 100

    # TECHO DE GASTO, EN LA APLICACIÓN Y NO SOLO EN EL PANEL DE OPENAI
    #
    # El límite de la cuenta protege la cartera; este protege al usuario de que
    # un fallo suyo —o un bucle en el frontend— se coma el presupuesto de
    # todos. Se cuenta por usuario y día natural.
    AI_TRIALS_PER_USER_PER_DAY: int = 20

    # --- Límite de intentos de inicio de sesión (limitación #8) ---
    #
    # Fallos permitidos en la ventana: desde una dirección contra una cuenta,
    # y desde una dirección contra cualquiera. Ver app/services/limite_intentos.py.
    LOGIN_MAX_FALLOS: int = 5
    LOGIN_MAX_FALLOS_POR_IP: int = 20
    LOGIN_VENTANA_SEGUNDOS: int = 15 * 60

    # --- Probador: la persona de la foto con la prenda puesta ---
    #
    # "fashn" = FASHN VTON 1.5 en su Space de Hugging Face. GRATUITO, con la
    #           cuota diaria de ZeroGPU. Por eso es el valor por defecto, al
    #           revés que AI_PROVIDER: aquí clonar el repositorio no le cuesta
    #           dinero a nadie. Lo que sí hace es mandar la foto a Hugging
    #           Face, y la interfaz lo dice antes de subirla.
    # "none"  = sin probador; la prueba falla diciendo cómo activarlo.
    VTO_PROVIDER: str = "fashn"

    #: La dirección DIRECTA del Space `fashn-ai/fashn-vton-1.5`, no su nombre.
    #: Con el nombre, el cliente pregunta antes a la API de huggingface.co
    #: dónde está, y en el equipo de desarrollo esa pregunta tardaba 168 s
    #: —huggingface.co anuncia IPv6, la red no lo encamina, y Python espera a
    #: que caduque antes de probar IPv4—, mientras el Space respondía en 0,6 s.
    #: Con la dirección no hay pregunta, y el token se sigue enviando.
    VTO_SPACE: str = "https://fashn-ai-fashn-vton-1-5.hf.space"

    #: Token de LECTURA de una cuenta gratuita de Hugging Face. Opcional: sin
    #: él, la cuota de ZeroGPU se agota en unas dos pruebas al día. Se crea en
    #: https://huggingface.co/settings/tokens y va en el .env, nunca en código.
    HF_TOKEN: str = ""

    #: Pasos del modelo (10–50). 50 es el valor del propio Space y el que su
    #: ficha llama «calidad». Medido el 10/11/2026 con la misma foto, prenda y
    #: semilla: a 30 pasos un vestido salió con dos agujeros en las rodillas,
    #: a 50 sale entero. Unos 20 s por prueba; gasta más cuota de GPU que 30.
    VTO_STEPS: int = 50

    #: Si el modelo borra la prenda que la persona lleva puesta antes de
    #: pintar la nueva. Por defecto no: borrando, la prenda nueva queda
    #: recortada a la silueta de la vieja (un vestido largo sobre un pantalón
    #: corto salió como minivestido). Ponlo en true solo si al pasar de manga
    #: larga a corta quedan restos de la prenda vieja. Ver `probador/fashn.py`.
    VTO_ERASE_FIRST: bool = False
    VTO_TIMEOUT_SECONDS: int = 240

    #: Lado mayor con que se guarda la foto de una persona. Por encima, el
    #: modelo no aporta más detalle, y una foto de 12 megapíxeles de alguien
    #: no tiene por qué quedarse en el servidor a tamaño completo.
    PERSON_PHOTO_MAX_SIDE: int = 2048

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        """CORS_ORIGINS se escribe como lista separada por comas en el .env.

        El formato JSON (`["http://a", "http://b"]`) NO está soportado: al
        desactivar el decodificador con `NoDecode`, aquí llega siempre la
        cadena en bruto.
        """
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _driver_psycopg(cls, value: object) -> object:
        """Una base alojada fuera (Neon, Ep12-Hu11) da la URL como `postgresql://`
        o `postgres://`, y SQLAlchemy la abriría con psycopg2, que no está
        instalado. Se le pone el driver que sí lo está: psycopg 3."""
        if isinstance(value, str):
            for prefijo in ("postgresql://", "postgres://"):
                if value.startswith(prefijo):
                    return "postgresql+psycopg://" + value[len(prefijo) :]
        return value

    @model_validator(mode="after")
    def _reject_insecure_secret_in_production(self) -> "Settings":
        """Impide desplegar en producción con la clave de ejemplo.

        Se falla al arrancar, no en la primera petición: un backend que firma
        tokens con una clave pública no es un backend degradado, es un backend
        sin autenticación. Mejor que no arranque a que parezca que funciona.
        """
        if self.ENVIRONMENT != "production":
            return self

        placeholders = {
            DEFAULT_INSECURE_SECRET,
            "cambia-esto-por-una-clave-larga-y-aleatoria",
        }
        if self.SECRET_KEY in placeholders or len(self.SECRET_KEY) < 32:
            raise ValueError(
                "SECRET_KEY sigue siendo un valor de ejemplo o es demasiado corta "
                "y ENVIRONMENT=production. Genera una clave real con:\n"
                '  python -c "import secrets; print(secrets.token_urlsafe(48))"'
            )
        return self

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_MB * 1024 * 1024


@lru_cache
def get_settings() -> Settings:
    """Instancia cacheada: el .env se lee una sola vez por proceso."""
    return Settings()


settings = get_settings()
