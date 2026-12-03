"""Contrato de los motores que visten una prenda con una tela.

DOS MOTORES, Y NO COMPITEN: SE REPARTEN EL TRABAJO
--------------------------------------------------
- `MotorRetexturizado` reutiliza la luz de la fotografía. Gratis, instantáneo,
  y **determinista**: la misma prenda con la misma tela da siempre el mismo
  resultado. Es lo que hace que comparar cuatro telas lado a lado signifique
  algo, porque lo único que cambia entre las cuatro es la tela.
- `MotorOpenAI` pule la tela hasta que parezca fotografía. Cuesta dinero por
  llamada y no es determinista. **Parte del retexturizado, no del original**,
  para que su trabajo sea pulir y no inventar; y su salida se recompone contra
  el original a través de la máscara, así que no puede tocar nada que no sea
  la prenda.

EL SELECTOR FALLA EN VOZ ALTA
-----------------------------
Si se pide el motor de IA y no está configurado, esto lanza un error con lo
que hay que hacer. NO cae al motor determinista en silencio.

Esa regla viene de un error cometido en este mismo proyecto: llegó a haber un
proveedor «simulado» que se hacía pasar por IA, y durante semanas el proyecto
dijo tener funciones de inteligencia artificial que en realidad eran píxeles
pegados con Pillow. Creer que estás usando el modelo cuando no lo estás es el
peor fallo posible aquí, porque no se nota hasta que alguien pregunta.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Protocol

from PIL import Image

from app.core.config import settings
from app.models.fabric_trial import TrialMethod
from app.models.garment_upload import GarmentKind
from app.textil.errores import ErrorDeMotor
from app.textil.retexturizar import retexturizar


@dataclass(frozen=True)
class PeticionDeTela:
    """Todo lo que un motor necesita para vestir una prenda."""

    prenda: Image.Image
    mascara: Image.Image
    caja: tuple[int, int, int, int]
    #: De dónde salió la prenda. Ya no decide el camino: la de un boceto llega
    #: aquí convertida en fotografía por `boceto_ia`, y se viste igual.
    tipo: GarmentKind

    #: Mosaico de la tela. Imprescindible para el retexturizado; el motor
    #: generativo lo ignora, porque a él se le describe la tela con palabras.
    mosaico: Image.Image | None
    #: Cómo se llama la tela y de qué es. Es lo que se le cuenta al modelo.
    descripcion: str
    repeticiones: int


@dataclass(frozen=True)
class ResultadoDeTela:
    imagen: Image.Image
    proveedor: str
    #: Tokens facturados. Nulo cuando el motor no cuesta dinero.
    tokens: int | None = None
    #: Algo que el usuario debería saber del resultado, sin ser un error.
    aviso: str | None = None


class MotorDeTela(Protocol):
    """Contrato mínimo de un motor."""

    nombre: str

    def aplicar(self, peticion: PeticionDeTela) -> ResultadoDeTela:
        """Devuelve la prenda vestida con la tela."""
        ...


#: Por debajo de este relieve, la prenda no tenía sombras que reutilizar.
#: Medido sobre la razón de luz dentro de la máscara.
CONTRASTE_SOSO = 0.045


class MotorRetexturizado:
    """Reutiliza la luz de la fotografía. No es inteligencia artificial."""

    nombre = "retexturizado-local"

    def aplicar(self, peticion: PeticionDeTela) -> ResultadoDeTela:
        if peticion.mosaico is None:
            raise ErrorDeMotor(
                "Esta tela no tiene mosaico cargado, así que no se puede estampar. "
                "Súbele una imagen de la tela desde el catálogo."
            )

        salida = retexturizar(
            peticion.prenda,
            peticion.mascara,
            peticion.mosaico,
            repeticiones=peticion.repeticiones,
            caja=peticion.caja,
            brillo=brillo_de(peticion.descripcion),
        )

        aviso = None
        if salida.contraste < CONTRASTE_SOSO:
            aviso = (
                "Esta fotografía apenas tiene sombras, así que la tela sale plana: no "
                "hay pliegues que reutilizar. Con una foto menos iluminada de frente "
                "se nota mucho la diferencia."
            )

        return ResultadoDeTela(imagen=salida.imagen, proveedor=self.nombre, aviso=aviso)


#: Cuánto brilla cada material, de 0 (mate) a 1, por las palabras de su ficha.
#: La descripción que se construye de la ficha va en inglés (ver `_describir`),
#: pero se aceptan las dos lenguas por si llega de otro sitio. Gana la mayor:
#: un «satén de seda» brilla como un satén.
#:
#: El ligamento pesa más que la fibra: el raso deja hilos largos y lisos en la
#: cara (flotes), y es lo que más brilla; el tafetán es un tejido plano de hilo
#: fino, con un brillo vivo pero roto por su canalé. Una lana, un lino o un
#: algodón no dicen nada aquí, y son mate: no se adivina lo que no dice la ficha.
BRILLO_POR_PALABRA = {
    "satin": 1.0,
    "sateen": 0.7,
    "satén": 1.0,
    "raso": 1.0,
    "charmeuse": 1.0,
    "silk": 0.6,
    "seda": 0.6,
    "taffeta": 0.7,
    "tafetán": 0.7,
}


def brillo_de(descripcion: str) -> float:
    """Cuánto brilla la tela, de 0 (mate) a 1 (raso), según su ficha (Ep8-Hu8).

    Decide cuánta luz hereda la tela nueva de la foto —una camiseta de algodón
    no debe salir con el brillo de la cazadora de cuero que había— y cuánto
    brillo blanco ponen sus crestas. Dónde brilla, dentro del dibujo, lo decide
    el mosaico (`retexturizar._relieve`).
    """
    palabras = set(re.findall(r"\w+", descripcion.lower()))
    return max((BRILLO_POR_PALABRA[p] for p in palabras if p in BRILLO_POR_PALABRA), default=0.0)


def motor_para(metodo: TrialMethod) -> MotorDeTela:
    """Devuelve el motor que toca, o explica por qué no se puede.

    Es el único sitio del proyecto que decide qué motor corre. Igual que
    `get_current_user` es el único que convierte un token en usuario.
    """
    if metodo is TrialMethod.RETEXTURE:
        return MotorRetexturizado()

    if metodo is TrialMethod.AI:
        proveedor = settings.AI_PROVIDER.strip().lower()

        if proveedor in ("", "none"):
            raise ErrorDeMotor(
                "El motor de IA no está activado. Para usarlo, pon AI_PROVIDER=openai "
                "y tu OPENAI_API_KEY en backend/.env. Ten en cuenta que cada imagen "
                "generada se cobra."
            )

        if proveedor == "openai":
            # Import aquí y no arriba: el SDK de OpenAI tarda en cargar y no
            # tiene sentido pagarlo en cada arranque de quien no lo use.
            from app.textil.openai_provider import MotorOpenAI

            return MotorOpenAI()

        # Un valor desconocido NO cae al motor local. Ver la cabecera.
        raise ErrorDeMotor(
            f"AI_PROVIDER='{settings.AI_PROVIDER}' no se reconoce. "
            "Los valores válidos son 'none' y 'openai'."
        )

    raise ErrorDeMotor(f"Motor desconocido: {metodo}.")
