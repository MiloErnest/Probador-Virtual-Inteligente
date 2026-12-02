"""Reglas de negocio de las pruebas de tela.

EL CICLO
--------
Crear una prueba responde 202 con estado `pending`: el resultado no viene en
esa respuesta. Se procesa en segundo plano y el cliente sondea hasta que el
estado sea `completed` o `failed`.

Podría parecer excesivo para un motor que tarda medio segundo, y para ese
camino lo es. Pero el motor generativo tarda entre diez y treinta, y mantener
dos contratos distintos —uno síncrono y otro asíncrono— para la misma acción
obligaría al frontend a saber qué motor va a correr antes de pedirlo. Con uno
solo, la pantalla es la misma y el motor es un detalle.
"""

from __future__ import annotations

import io
import logging
import time

from PIL import Image

from app.core.config import settings
from app.models.fabric_trial import FabricTrial, TrialMethod, TrialStatus
from app.models.garment_upload import GarmentKind, GarmentStatus
from app.repositories.fabric import FabricRepository
from app.repositories.fabric_trial import FabricTrialRepository
from app.repositories.garment_upload import GarmentUploadRepository
from app.schemas.fabric_trial import TrialCreate, TrialRead, TrialUpdate
from app.services.exceptions import NotFoundError, ValidationError
from app.services.storage import FOLDER_TRIALS, Storage
from app.services.user import exigir_correo_verificado
from app.textil import ErrorDeMotor, PeticionDeTela, motor_para
from app.utils.descarga import nombre_de_archivo

log = logging.getLogger(__name__)

#: Pruebas que caben en una lámina de comparación: tres por fila, dos filas.
LAMINA_MAXIMO = 6


class FabricTrialService:
    def __init__(
        self,
        repository: FabricTrialRepository,
        uploads: GarmentUploadRepository,
        fabrics: FabricRepository,
        storage: Storage,
    ) -> None:
        self.repository = repository
        self.uploads = uploads
        self.fabrics = fabrics
        self.storage = storage

    # --- Consultas ---

    def list(
        self,
        user_id: int,
        *,
        garment_upload_id: int | None = None,
        only_favorites: bool = False,
        limit: int = 60,
        offset: int = 0,
    ) -> list[TrialRead]:
        pruebas = self.repository.list_for_user(
            user_id,
            garment_upload_id=garment_upload_id,
            only_favorites=only_favorites,
            limit=limit,
            offset=offset,
        )
        return [self.to_read(p) for p in pruebas]

    def get(self, trial_id: int, user_id: int) -> TrialRead:
        return self.to_read(self._get_or_fail(trial_id, user_id))

    # --- Comandos ---

    def create(self, user_id: int, data: TrialCreate, *, correo_verificado: bool) -> TrialRead:
        prenda = self.uploads.get_for_user(data.garment_upload_id, user_id)
        if prenda is None:
            raise NotFoundError(f"No existe la prenda {data.garment_upload_id}.")
        if prenda.status is not GarmentStatus.READY:
            raise ValidationError(
                "Este boceto todavía no tiene su prenda generada. Las telas se "
                "prueban sobre la prenda, no sobre el dibujo."
            )

        # Del catálogo o del taller de ESTE usuario. La tela de otro taller
        # responde igual que una que no existe (Ep6-Hu8).
        tela = self.fabrics.get_visible(data.fabric_id, user_id)
        if tela is None or not tela.active:
            raise NotFoundError(f"No existe la tela {data.fabric_id}.")

        metodo = data.method or self._motor_por_defecto(prenda.kind)

        if metodo is TrialMethod.RETEXTURE and tela.texture_key is None:
            raise ValidationError(
                f"La tela «{tela.name}» no tiene mosaico cargado, así que no se puede "
                "estampar. Súbele uno desde el catálogo, o prueba con el motor de IA."
            )

        if metodo is TrialMethod.AI:
            exigir_correo_verificado(correo_verificado)
            self._comprobar_techo_de_gasto(user_id)

        return self.to_read(
            self.repository.create(
                user_id=user_id,
                garment_upload_id=prenda.id,
                fabric_id=tela.id,
                method=metodo,
                repeat_across=data.repeat_across or tela.default_repeat,
                status=TrialStatus.PENDING,
            )
        )

    def repeat(self, trial_id: int, user_id: int) -> TrialRead:
        """Vuelve a generar una prueba antigua con el motor de hoy (Ep9-Hu6).

        Una prueba vieja conserva los defectos del motor con que se hizo
        (limitación #47 de PROJECT_STATUS.md) y no se reescribe: es historial.
        Repetirla crea OTRA prueba con la misma prenda, la misma tela y la misma
        repetición, y quedan las dos para compararlas.

        Siempre con el motor por defecto, el que no cuesta dinero, aunque la
        antigua se hiciera con IA: repetir no puede convertirse en un gasto que
        nadie pidió. La tela y la prenda se vuelven a comprobar como en `create`:
        si la tela se retiró, ya no se puede probar.
        """
        antigua = self._get_or_fail(trial_id, user_id)
        return self.create(
            user_id,
            TrialCreate(
                garment_upload_id=antigua.garment_upload_id,
                fabric_id=antigua.fabric_id,
                method=None,
                repeat_across=antigua.repeat_across,
            ),
            # Repetir nunca usa IA (`method=None` es el motor gratuito), así que
            # la verificación del correo no llega a mirarse.
            correo_verificado=False,
        )

    def update(self, trial_id: int, user_id: int, data: TrialUpdate) -> TrialRead:
        """Elegirla (Ep9-Hu7) o anotarla (Ep9-Hu8). Una prueba ajena da 404."""
        prueba = self._get_or_fail(trial_id, user_id)
        if data.is_favorite is not None:
            prueba.is_favorite = data.is_favorite
        if data.notes is not None:
            prueba.notes = data.notes.strip() or None
        self.repository.save(prueba)
        return self.to_read(prueba)

    def descarga(self, trial_id: int, user_id: int) -> tuple[bytes, str]:
        """La imagen de la prueba y un nombre que diga qué es (Ep11-Hu23)."""
        prueba = self._get_or_fail(trial_id, user_id)
        if prueba.status is not TrialStatus.COMPLETED or not prueba.output_image_key:
            raise ValidationError("Esta prueba todavía no tiene imagen.")
        prenda = self.uploads.get_by_id(prueba.garment_upload_id)
        tela = self.fabrics.get_by_id(prueba.fabric_id)
        nombre = nombre_de_archivo(
            "prueba",
            prenda.name if prenda else None,
            tela.name if tela else None,
            fecha=prueba.created_at,
            extension=".jpg",
        )
        return self.storage.read(prueba.output_image_key), nombre

    def lamina(self, trial_ids: list[int], user_id: int) -> bytes:
        """Las pruebas en una sola imagen, lado a lado y con su tela (Ep9-Hu9).

        Es lo que hace una modista con la comparación: mandársela a su clienta
        por chat. Solo pruebas propias y terminadas; una ajena da 404, como
        siempre, para no confirmar que existe.
        """
        from app.services.lamina import componer_lamina

        if not trial_ids:
            raise ValidationError("Elige al menos una prueba.")
        if len(trial_ids) > LAMINA_MAXIMO:
            raise ValidationError(f"Una lámina admite {LAMINA_MAXIMO} pruebas como mucho.")
        piezas = []
        for trial_id in dict.fromkeys(trial_ids):
            prueba = self._get_or_fail(trial_id, user_id)
            if prueba.status is not TrialStatus.COMPLETED or not prueba.output_image_key:
                raise ValidationError(f"La prueba {trial_id} todavía no tiene imagen.")
            tela = self.fabrics.get_by_id(prueba.fabric_id)
            imagen = Image.open(io.BytesIO(self.storage.read(prueba.output_image_key)))
            imagen.load()
            piezas.append(
                (
                    imagen,
                    tela.name if tela else f"Tela {prueba.fabric_id}",
                    tela.reference if tela else None,
                )
            )
        prenda = self.uploads.get_by_id(self._get_or_fail(trial_ids[0], user_id).garment_upload_id)
        return componer_lamina(piezas, titulo=prenda.name if prenda else None)

    def delete(self, trial_id: int, user_id: int) -> None:
        prueba = self._get_or_fail(trial_id, user_id)
        clave = prueba.output_image_key
        self.repository.delete(prueba)
        if clave:
            self.storage.delete(clave)

    # --- Procesado en segundo plano ---

    def process(self, trial_id: int) -> None:
        """Genera el resultado. Corre fuera del ciclo de la petición."""
        prueba = self.repository.get_by_id(trial_id)
        if prueba is None or prueba.status is not TrialStatus.PENDING:
            # Ya la procesó alguien, o se borró mientras esperaba. Volver a
            # procesarla duplicaría el gasto en el camino de la IA.
            return

        prueba.status = TrialStatus.PROCESSING
        self.repository.save(prueba)

        comenzado = time.perf_counter()
        try:
            resultado = self._ejecutar(prueba)
        except (ErrorDeMotor, ValidationError) as exc:
            # El motor lanza lo suyo y aquí se traduce. Es lo que permite que
            # `app/textil/` no sepa que existe una capa de servicios encima.
            prueba.status = TrialStatus.FAILED
            prueba.error_message = str(exc)
        except Exception as exc:  # noqa: BLE001
            # Cualquier otra cosa es un fallo nuestro. Al usuario le llega el
            # tipo; la traza entera va al registro, no a su pantalla (Ep12-Hu8).
            log.exception("Fallo inesperado en la prueba de tela %s", prueba.id)
            prueba.status = TrialStatus.FAILED
            prueba.error_message = f"Error inesperado del motor ({type(exc).__name__})."
        else:
            buffer = io.BytesIO()
            resultado.imagen.save(buffer, format="JPEG", quality=92, optimize=True)

            prueba.status = TrialStatus.COMPLETED
            prueba.output_image_key = self.storage.save(
                buffer.getvalue(), folder=FOLDER_TRIALS, extension=".jpg"
            )
            prueba.provider = resultado.proveedor
            prueba.tokens_used = resultado.tokens
            prueba.notice = resultado.aviso

        prueba.duration_ms = int((time.perf_counter() - comenzado) * 1000)
        self.repository.save(prueba)

    def _ejecutar(self, prueba: FabricTrial):
        prenda = self.uploads.get_by_id(prueba.garment_upload_id)
        tela = self.fabrics.get_by_id(prueba.fabric_id)
        if prenda is None or tela is None:
            raise ValidationError("La prenda o la tela ya no existen.")

        imagen = Image.open(io.BytesIO(self.storage.read(prenda.image_key)))
        imagen.load()

        if prenda.mask_key is None:
            raise ValidationError("Esta prenda no tiene recorte; vuelve a subirla.")
        mascara = Image.open(io.BytesIO(self.storage.read(prenda.mask_key)))
        mascara.load()

        mosaico = None
        if tela.texture_key:
            mosaico = Image.open(io.BytesIO(self.storage.read(tela.texture_key)))
            mosaico.load()

        motor = motor_para(prueba.method)
        return motor.aplicar(
            PeticionDeTela(
                prenda=imagen,
                mascara=mascara,
                caja=_caja_de(mascara),
                tipo=prenda.kind,
                mosaico=mosaico,
                descripcion=_describir(tela),
                repeticiones=prueba.repeat_across,
            )
        )

    # --- Traducción y reglas auxiliares ---

    def to_read(self, prueba: FabricTrial) -> TrialRead:
        return TrialRead(
            id=prueba.id,
            user_id=prueba.user_id,
            garment_upload_id=prueba.garment_upload_id,
            fabric_id=prueba.fabric_id,
            status=prueba.status,
            method=prueba.method,
            repeat_across=prueba.repeat_across,
            output_image_url=self.storage.public_url(prueba.output_image_key),
            error_message=prueba.error_message,
            provider=prueba.provider,
            tokens_used=prueba.tokens_used,
            duration_ms=prueba.duration_ms,
            notice=prueba.notice,
            is_favorite=prueba.is_favorite,
            notes=prueba.notes,
            created_at=prueba.created_at,
            updated_at=prueba.updated_at,
        )

    @staticmethod
    def _motor_por_defecto(tipo: GarmentKind) -> TrialMethod:
        """Qué motor corre si nadie lo dice: SIEMPRE el que no cuesta dinero.

        También para la prenda de un boceto. La IA ya hizo su parte al
        convertir el dibujo en prenda (`boceto_ia`), una vez; de ahí en
        adelante cada tela se prueba con el motor determinista, gratis, y lo
        único que cambia entre dos pruebas es la tela.
        """
        return TrialMethod.RETEXTURE

    def _get_or_fail(self, trial_id: int, user_id: int) -> FabricTrial:
        prueba = self.repository.get_for_user(trial_id, user_id)
        if prueba is None:
            # 404 aunque exista y sea de otro: un 403 confirmaría que existe.
            raise NotFoundError(f"No existe la prueba {trial_id}.")
        return prueba

    def _comprobar_techo_de_gasto(self, user_id: int) -> None:
        # El techo es uno solo: suma las pruebas con IA y las prendas generadas
        # a partir de bocetos, que salen de la misma cuenta.
        usadas = self.repository.contar_ia_hoy(user_id) + self.uploads.contar_bocetos_generados_hoy(
            user_id
        )
        if usadas >= settings.AI_TRIALS_PER_USER_PER_DAY:
            raise ValidationError(
                f"Has llegado al límite de {settings.AI_TRIALS_PER_USER_PER_DAY} "
                "usos de la IA en 24 horas. Probar telas con el retexturizado no "
                "gasta nada y no tiene límite."
            )


def _caja_de(mascara: Image.Image) -> tuple[int, int, int, int]:
    """Caja que ocupa la prenda dentro de la máscara.

    Es lo que fija la escala del estampado. Si se usara la imagen entera, la
    misma tela cambiaría de tamaño según el margen que tuviera la foto, y dos
    pruebas de la misma prenda dejarían de ser comparables.
    """
    caja = mascara.convert("L").point(lambda v: 255 if v > 127 else 0).getbbox()
    return caja if caja is not None else (0, 0, mascara.width, mascara.height)


#: El ligamento, deducido del nombre comercial.
#:
#: NO es un adorno: es el dato que más determina el aspecto de un tejido. Un
#: tafetán y un punto del mismo color y el mismo gramaje no se parecen en nada
#: —uno es liso y rígido con brillo seco, el otro es mate y con malla— y la
#: diferencia entre los dos está en esta palabra y en ninguna otra de la ficha.
#:
#: El catálogo está en español y el modelo entiende mejor el inglés, así que la
#: traducción tiene que ocurrir en algún sitio. Aquí, con un diccionario
#: pequeño que cae con elegancia: si el nombre no coincide con nada, se manda
#: la composición y el modelo hace lo que puede.
LIGAMENTOS = {
    "tafetán": "taffeta, with a crisp smooth surface and a dry sheen",
    "tafetan": "taffeta, with a crisp smooth surface and a dry sheen",
    "popelín": "poplin, with a fine flat plain weave",
    "popelin": "poplin, with a fine flat plain weave",
    "lino": "linen, with a visible irregular slubby weave",
    "denim": "denim twill, with a diagonal twill line",
    "franela": "flannel, with a brushed matte fuzzy surface",
    "vichy": "gingham, with an even woven check",
    "punto": "jersey knit, with visible knitted loops",
    "rayas": "yarn-dyed striped jersey",
    "sarga": "twill, with a diagonal rib",
    "seda": "silk, smooth with a soft lustre",
    "lana": "wool, matte with a slight nap",
}

#: Las fibras, del español de la ficha al inglés que entiende el modelo.
FIBRAS = {
    "algodón": "cotton",
    "algodon": "cotton",
    "lino": "linen",
    "seda": "silk",
    "lana virgen": "virgin wool",
    "lana": "wool",
    "elastano": "elastane",
    "poliéster": "polyester",
    "poliester": "polyester",
    "viscosa": "viscose",
}


def _describir(tela) -> str:
    """Cómo se le cuenta la tela al modelo generativo.

    Se construye con la ficha técnica, no con el nombre comercial: «Lino
    Toscana 320» no le dice nada a un modelo.

    LO QUE FALTABA, Y ERA LO QUE MÁS PESABA
    ---------------------------------------
    Esto devolvía «burdeos, 100% seda, lightweight and fluid fabric». Tres
    problemas: mezclaba los dos idiomas, **no decía el ligamento** —que es lo
    que distingue un tafetán de un satén de la misma seda— y no daba el color
    exacto, aunque la ficha lo tiene en hexadecimal.

    El color en hexadecimal importa de verdad aquí: el cliente pide la tela por
    su referencia, y una imagen que le enseñe otro burdeos es una imagen que
    miente sobre el producto.
    """
    nombre = tela.name.lower()
    partes: list[str] = []

    if tela.color_name:
        partes.append(tela.color_name.lower())
    if tela.color_hex:
        partes.append(f"(exactly colour {tela.color_hex})")

    ligamento = next((v for k, v in LIGAMENTOS.items() if k in nombre), None)

    composicion = (tela.composition or "").lower()
    for español, ingles in FIBRAS.items():
        composicion = composicion.replace(español, ingles)
    if composicion:
        partes.append(composicion)

    if ligamento:
        partes.append(ligamento)
    elif not composicion:
        partes.append(nombre)

    dibujo = {
        "stripes": "with woven stripes",
        "checks": "with a woven check pattern",
        "print": "with a printed pattern",
        "textured": "with a pronounced surface texture",
    }.get(tela.pattern.value)
    if dibujo:
        partes.append(dibujo)

    if tela.weight_gsm:
        partes.append(
            f"{tela.weight_gsm} g/m², "
            + ("lightweight and fluid" if tela.weight_gsm < 150 else "heavy and structured")
        )

    return ", ".join(partes) + " fabric"
