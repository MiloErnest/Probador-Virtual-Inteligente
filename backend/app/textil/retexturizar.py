"""Estampar una tela sobre una prenda conservando sus pliegues reales.

LA IDEA, EN UNA FRASE
---------------------
La fotografía de una prenda ya contiene, gratis, toda la información difícil:
dónde hay un pliegue, dónde da la luz, dónde cae una sombra. Esa información no
depende del color de la prenda —depende de su forma—, así que se puede separar
del color y reutilizarla con otra tela.

POR QUÉ NO BASTA MULTIPLICAR POR EL BRILLO
------------------------------------------
Es el primer intento de todo el mundo y está mal. Si la prenda original es azul
marino, su brillo es bajo en toda la superficie, y multiplicar deja la tela
nueva oscura aunque sea blanca. Si es blanca, el brillo es casi 1 y la tela
sale plana, sin un solo pliegue.

El brillo mezcla dos cosas: **cuánta luz refleja el material** (su color propio)
y **cuánta luz le llega** (la forma). Lo que queremos es lo segundo.

Se separan dividiendo: se mide el brillo típico de la prenda —su color propio—
y se divide el brillo de cada píxel entre él. Lo que queda vale 1 donde la luz
es normal, menos en un pliegue y más en un brillo, **y ya no depende del color
original**. Esa razón es la que se traslada a la tela nueva.

EN LUZ LINEAL, NO EN sRGB
-------------------------
Los valores de un PNG no son proporcionales a la luz: llevan una curva encima
para aprovechar los 256 niveles donde el ojo distingue mejor. Multiplicar sobre
esos números no multiplica luz, y las sombras salen más oscuras de lo que
deberían.

Es el detalle que separa un resultado que «casi cuela» de uno que parece una
fotografía, y cuesta dos funciones. Se deshace la curva, se multiplica, y se
vuelve a poner.

LO QUE ESTE MOTOR NO PUEDE HACER
--------------------------------
No cambia cómo CAE la tela. Si la foto es de un vestido de seda fluida y le
pones una lona rígida, la lona caerá como seda, porque los pliegues son los de
la foto. Para eso haría falta simular el tejido, que es otro problema y mucho
mayor.

LOS BOCETOS YA NO PASAN POR AQUÍ COMO DIBUJOS
---------------------------------------------
Este módulo tuvo un segundo camino, `vestir_boceto`, que pintaba la tela sobre
el dibujo conservando el trazo y usando el sombreado a lápiz como luz. Era
exacto y el usuario lo descartó: un boceto con una tela encima sigue siendo un
boceto. Ahora la IA convierte primero el dibujo en la fotografía de la prenda
(`boceto_ia.py`) y esa fotografía entra por `retexturizar`, como cualquier
otra. Lo aprendido de aquel camino está en CLAUDE.md y en el historial de git.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from PIL import Image

from app.textil.filtros import desenfocar as _desenfocar
from app.textil.filtros import reescalar
from app.textil.veta import coordenadas_de_la_veta

#: Pesos de luminancia de la Rec. 709. El ojo no reparte por igual entre los
#: tres canales, y aquí importa porque lo que se mide es luz, no color.
LUMINANCIA = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)

#: Hasta dónde se deja llegar la sombra. Un pliegue muy cerrado da razones
#: extremas que, sobre la tela nueva, se ven como manchas negras.
SOMBRA_MINIMA = 0.25

#: Hasta dónde se deja llegar la LUZ, según la tela nueva. Una tela mate no
#: devuelve el brillo del cuero ni del raso que había; una satinada sí.
LUZ_MATE = 1.35
LUZ_SATINADA = 1.9

#: EL BRILLO DE UNA TELA ES BLANCO (Ep8-Hu8)
#: ---------------------------------------
#: Una seda no brilla en un rojo más claro: brilla en BLANCO, porque la luz que
#: rebota en la superficie de un hilo liso no ha entrado en el tinte. Hasta el
#: 02/12/2026 una tela «satinada» ganaba un 25 % más de SU color en las crestas
#: —un burdeos más claro—, y eso se lee como tela de color más claro, no como
#: tela que brilla. Ahora el brillo se SUMA en luz lineal, sin color, encima de
#: lo que refleja el tinte, y solo en las crestas de los pliegues.
#:
#: Cuánto brilla, de 0 (mate) a 1, lo dice la ficha (`provider.brillo_de`); DÓNDE
#: brilla dentro del dibujo lo dice el mosaico (`_relieve`): en un tafetán, la
#: cresta de cada canalé; en un raso, liso. Todo en el propio motor, sin IA.
#:
#: Luz lineal que suma una cresta plena de una tela de brillo 1.
ESPECULAR_MAXIMO = 0.35
#: Desde dónde es cresta, en el logaritmo de la luz ya normalizado (forma): la
#: mediana es 0 y el cuartil de arriba de una prenda bien iluminada, ~0,25.
CRESTA_DESDE = 0.12
#: Cuánto sube hasta ser cresta plena.
CRESTA_ANCHO = 0.45
#: Cuánto manda el relieve del mosaico en dónde brilla: 0, brillo liso; 1, solo
#: en lo alto de cada hilo.
RELIEVE_EN_EL_BRILLO = 0.7
#: El relieve se mide en unidades absolutas de textura fina (logaritmo de la
#: luminancia), no en las de cada tela: normalizado por la suya, el ruido de un
#: raso liso (0,016) se hincharía hasta parecer un canalé (tafetán: 0,15).
RELIEVE_DE_REFERENCIA = 0.08

#: Rango natural de los pliegues, como dispersión del logaritmo del brillo.
#:
#: Medido en el banco de pruebas: camiseta blanca 0,13 (aplastada por la
#: sobreexposición), jersey 0,49 y camisa 0,47 (tono medio, bien capturados),
#: vaquero 0,69, vestido negro 0,73, camiseta negra 0,82, cazadora de cuero
#: 0,92 (hinchados: sobre un casi-negro cada variación es una razón enorme).
#: Se lleva todo hacia el rango de las de tono medio.
FORMA_MINIMA = 0.35
FORMA_MAXIMA = 0.55
#: Cuánto se puede estirar una prenda aplastada. Más, y se estiraría el ruido.
GANANCIA_MAXIMA_DE_FORMA = 2.5

#: Umbral del detalle, en unidades del nivel de textura de la propia prenda.
#: Por debajo es la trama del material viejo; por encima, costuras y botones.
UMBRAL_DE_TEXTURA = 1.5

#: Cuánto detalle fino se conserva de la prenda original, de 0 a 1.
#:
#: El mapa de luz se desenfoca para borrar el TEJIDO de la prenda original
#: —sus hilos, su trama—, que es justo lo que venimos a sustituir. Pero ese
#: mismo desenfoque se lleva por delante las costuras, los botones y los
#: pespuntes, que sí queremos conservar porque son la prenda y no la tela.
#:
#: Con la trama vieja ya quitada por umbral, se puede devolver más detalle que
#: antes (0,35) sin que reaparezca el tejido antiguo.
DETALLE_CONSERVADO = 0.6

#: Cuánto desplaza un pliegue el estampado, en fracción del ANCHO DE LA PRENDA.
#:
#: SE MIDE EN LA PRENDA, NO EN EL MOSAICO, Y ESO COSTÓ DOS VECES
#: -------------------------------------------------------------
#: Estuvo en fracciones del mosaico. Primero en 0,10, medido con mosaicos
#: procedurales suaves; al pasar a mosaicos fotográficos, un cuadro nítido se
#: derretía en cintas y hubo que bajarlo a 0,03. Y aun así, un floral grande
#: —dos mosaicos a lo ancho— salía ondulado en bandas: con el mosaico enorme, el
#: mismo 0,03 eran ±63 px, cuando en el vichy eran ±16.
#:
#: El error era de modelo, no de número: un pliegue desplaza la tela según su
#: profundidad EN LA PRENDA, no según lo grande que sea el dibujo. Ahora se mide
#: sobre el ancho de la prenda, calibrado para que el vichy sobre la camiseta
#: —donde se midió: a 0,05 ondulaba, a 0,03 seguía el hombro conservando el
#: cuadro— quede exactamente igual (0,03 × 182 px / 1435 px ≈ 0,0038).
DOBLADO_DEL_ESTAMPADO = 0.0038

#: Brillo de referencia mínimo. Una prenda negra sobre fondo negro tiene un
#: brillo medio cercano a cero, y dividir por él manda la razón al infinito.
BRILLO_MINIMO = 0.012


@dataclass(frozen=True)
class Retexturizado:
    imagen: Image.Image
    #: Cuánto relieve tenía la prenda original (desviación de la razón de luz).
    #:
    #: Por debajo de ~0,04 la prenda no tenía sombras que reutilizar —un boceto,
    #: o una foto plana— y el resultado sale como un recorte de papel pintado.
    #: Se expone para poder avisar en vez de entregar algo soso sin explicación.
    contraste: float


def retexturizar(
    prenda: Image.Image,
    mascara: Image.Image,
    tela: Image.Image,
    *,
    repeticiones: int = 6,
    caja: tuple[int, int, int, int] | None = None,
    brillo: float = 0.0,
) -> Retexturizado:
    """Devuelve la prenda vestida con la tela.

    `repeticiones` es cuántas veces se repite el mosaico a lo ancho de la
    prenda: la escala del estampado. `brillo` es el de la tela NUEVA, de 0
    (mate) a 1 (raso): decide cuánta luz se le permite —una tela mate no hereda
    el brillo del cuero original— y cuánto brillo blanco ponen sus crestas.
    Con 0 el resultado es exactamente el de una tela mate de siempre.

    LA CAPA DE SOMBREADO, COMO LA EXTRAEN LOS CONFIGURADORES DE TELA
    ---------------------------------------------------------------
    La primera versión dividía el brillo entre su mediana y recortaba. En el
    banco de ocho prendas eso fallaba de cuatro maneras, y cada paso de aquí
    abajo arregla una:

    1. **El halo del borde.** En el canto, el píxel es mitad prenda y mitad
       fondo; con el fondo claro mezclado, la razón de luz se disparaba y
       pintaba un aro brillante fuera de la prenda. Ahora la luz se calcula
       SOLO con píxeles de prenda pura y el borde se rellena desde dentro
       (convolución normalizada).
    2. **Contraste de pliegues fuera de rango.** Medido en logaritmo: la
       camiseta blanca, 0,13 —aplastada por la sobreexposición—; la cazadora de
       cuero, 0,92 —hinchada, porque cada variación sobre un casi-negro es una
       razón enorme—. Las prendas de tono medio, que la cámara captura bien,
       dan 0,47–0,49. Se normaliza hacia ese rango.
    3. **La textura del material viejo.** La trama del vaquero o el grano del
       cuero aparecían a través de la tela nueva. Son detalle denso y fino; una
       costura es escasa y fuerte. Se mide el nivel de ese detalle fino en la
       propia prenda y se umbraliza por él: la trama se va, la costura queda.
    4. **Los brillos del material viejo.** El 35% de la cazadora está por
       encima de 1,5 veces su mediana: es el brillo del cuero, no la forma de la
       prenda. A una tela mate se le limitan las luces.
    """
    # El parámetro se guarda antes: más abajo, `brillo` es el de cada píxel.
    brillo_de_la_tela = float(np.clip(brillo, 0.0, 1.0))
    prenda = prenda.convert("RGB")
    if mascara.size != prenda.size:
        mascara = mascara.resize(prenda.size, Image.Resampling.BILINEAR)

    alfa = np.asarray(mascara.convert("L"), dtype=np.float32)[..., None] / 255.0
    ocho_bits = np.asarray(prenda)
    original = ocho_bits.astype(np.float32) / 255.0

    dentro = alfa[..., 0] > 0.5
    if not dentro.any():
        # Sin máscara no hay dónde poner la tela. Devolver la prenda tal cual
        # es más honesto que pintarla entera.
        return Retexturizado(imagen=prenda, contraste=0.0)

    lineal = _a_luz_lineal_8(ocho_bits)
    brillo = lineal @ LUMINANCIA

    # 1. SOPORTE: solo la prenda pura. Donde la máscara no llega a 0,9 el píxel
    #    mezcla prenda y fondo, y su brillo no dice nada de la luz de la prenda.
    soporte = np.clip((alfa[..., 0] - 0.9) / 0.1, 0.0, 1.0)
    if soporte.sum() < 64:
        soporte = dentro.astype(np.float32)
    puro = soporte > 0.99

    # El color propio de la prenda: la mediana de su brillo. La mediana y no la
    # media, porque un brillo especular arrastra la media y no la mediana.
    referencia = max(float(np.median(brillo[puro])), BRILLO_MINIMO)
    registro = np.log(np.maximum(brillo, referencia * 0.02) / referencia)

    ancho = prenda.width
    forma = _dentro(registro, soporte, max(1.0, ancho / 220.0))
    fino = registro - _dentro(registro, soporte, 1.0)
    textura = 1.4826 * float(np.median(np.abs(fino[puro])))

    # 3. DETALLE sin la textura del material viejo: umbral blando en unidades
    #    del propio nivel de textura. Fuera del soporte vale cero, así que el
    #    borde no mete detalle del fondo.
    detalle = (registro - forma) * soporte
    detalle = np.sign(detalle) * np.maximum(np.abs(detalle) - UMBRAL_DE_TEXTURA * textura, 0.0)

    # 2. CONTRASTE DE PLIEGUES, hacia el rango de una tela bien fotografiada.
    forma = forma - float(np.median(forma[puro]))
    q1, q3 = np.percentile(forma[puro], [25, 75])
    dispersion = float(q3 - q1) / 1.349
    forma = forma * _ganancia_de_forma(dispersion)

    luz = forma + DETALLE_CONSERVADO * detalle

    # 4. LUCES según la tela nueva. Techo suave (tangente hiperbólica): acerca
    #    los brillos al límite sin cortarlos en seco, que dejaría manchas planas.
    #    De mate a satinada según el brillo; con la mitad ya es satinada.
    techo = float(np.log(LUZ_MATE + (LUZ_SATINADA - LUZ_MATE) * min(1.0, 2.0 * brillo_de_la_tela)))
    luz = np.where(luz > 0.0, techo * np.tanh(luz / techo), luz)
    luz = np.maximum(luz, float(np.log(SOMBRA_MINIMA)))
    razon = np.exp(luz).astype(np.float32)

    # El estampado se dobla con la FORMA suave, no con el detalle: una costura
    # no debe torcer un cuadro.
    pendiente = _pendiente_de_la_prenda(np.exp(forma).astype(np.float32))
    # Cada pieza con su veta: la raya corre a lo largo de la manga.
    x, y, _ = coordenadas_de_la_veta(alfa[..., 0])
    campo = _tender_la_tela(tela, prenda.size, repeticiones, caja, pendiente, (x, y))

    lineal_vestida = _a_luz_lineal(campo) * razon[..., None]
    if brillo_de_la_tela > 0.0:
        especular = _especular(forma, campo, brillo_de_la_tela, soporte)
        lineal_vestida = lineal_vestida + especular[..., None]
    vestida = _a_srgb(lineal_vestida)
    compuesta = vestida * alfa + _fondo_del_canto(original, alfa[..., 0]) * (1.0 - alfa)

    imagen = Image.fromarray(np.clip(compuesta * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    return Retexturizado(imagen=imagen, contraste=dispersion)


def _relieve(campo: np.ndarray) -> np.ndarray:
    """El mapa de relieve de la tela, de 0 (hondo) a 1 (alto); 0,5 es liso.

    Se calcula de la tela YA TENDIDA sobre la prenda, no del mosaico suelto:
    así no hay costura del mosaico en el desenfoque, y el relieve está a la
    escala a la que se ve. Lo claro de la textura fina se toma por lo alto del
    hilo, que es donde da la luz; en un raso no hay textura fina y sale liso.
    El borde de un motivo estampado también cuenta como relieve: sobre una seda
    estampada, el brillo se apaga un poco en el canto oscuro del dibujo.
    """
    registro = np.log(np.maximum(_a_luz_lineal(campo) @ LUMINANCIA, 1e-3))
    fino = registro - _desenfocar(registro, 2.0)
    return (0.5 + 0.5 * np.tanh(fino / RELIEVE_DE_REFERENCIA)).astype(np.float32)


def _especular(
    forma: np.ndarray, campo: np.ndarray, brillo: float, soporte: np.ndarray
) -> np.ndarray:
    """El brillo blanco de la tela, en luz lineal: en las crestas, y según el relieve.

    El mapa de brillo es `brillo` (de la ficha) × la cresta del pliegue (de la
    foto) × dónde está alto el hilo (del mosaico). Fuera de la prenda pura vale
    cero: en el canto mezclado haría un aro, como hacía la luz (paso 1).
    """
    cresta = np.clip((forma - CRESTA_DESDE) / CRESTA_ANCHO, 0.0, 1.0) ** 2
    donde = (1.0 - RELIEVE_EN_EL_BRILLO) + RELIEVE_EN_EL_BRILLO * 2.0 * _relieve(campo)
    return (brillo * ESPECULAR_MAXIMO * cresta * donde * soporte).astype(np.float32)


def _fondo_del_canto(original: np.ndarray, alfa: np.ndarray) -> np.ndarray:
    """Con qué se mezcla la tela nueva en el canto: el FONDO de al lado.

    Un píxel del canto es, en la foto, parte prenda y parte fondo. Mezclar la
    tela nueva con ese píxel tal cual mete otra vez la prenda VIEJA en el borde:
    una camiseta blanca vestida de terracota salía con un ribete blanco. Lo que
    hay que poner en la parte que no es prenda es el fondo, y el fondo de al
    lado se sabe: la media de los píxeles de fondo puro cercanos (convolución
    normalizada, igual que el color local del recorte).

    Solo cambia el canto. Donde la máscara vale 0 la salida es la foto original
    exacta —es la garantía del motor—, y donde vale 1 no entra nada del fondo.
    """
    from app.textil.filtros import media_de_caja

    canto = (alfa > 0.0) & (alfa < 1.0)
    if not canto.any():
        return original
    fondo_puro = (alfa <= 0.02).astype(np.float32)
    radio = max(3, round(max(alfa.shape) / 150))
    peso = media_de_caja(fondo_puro, radio)
    if not (peso > 0.05).any():
        return original
    cerca = (
        np.stack([media_de_caja(original[..., c] * fondo_puro, radio) for c in range(3)], axis=-1)
        / np.maximum(peso, 1e-6)[..., None]
    )
    # Un canto sin fondo puro cerca —la prenda pegada al marco de la foto— se
    # queda como estaba.
    usar = (canto & (peso > 0.05))[..., None]
    return np.where(usar, cerca, original)


def _dentro(campo: np.ndarray, peso: np.ndarray, radio: float) -> np.ndarray:
    """Desenfoque que solo mira dentro de la prenda (convolución normalizada).

    Se desenfoca el campo multiplicado por el peso y se divide por el peso
    desenfocado: cada píxel es la media de sus vecinos QUE SON PRENDA. En el
    borde y fuera, el valor sale de dentro — que es justo lo que quita el halo.
    """
    numerador = _desenfocar(campo * peso, radio)
    denominador = _desenfocar(peso, radio)
    lejos = denominador < 1e-4
    resultado = numerador / np.maximum(denominador, 1e-4)
    if lejos.any():
        # Muy lejos de la prenda no llega ningún vecino: se rellena con la
        # mediana, que es neutra (razón 1).
        resultado[lejos] = 0.0
    return resultado


def _ganancia_de_forma(dispersion: float) -> float:
    """Cuánto hay que estirar o encoger los pliegues para que parezcan de tela."""
    if dispersion < FORMA_MINIMA:
        return min(FORMA_MINIMA / max(dispersion, 1e-3), GANANCIA_MAXIMA_DE_FORMA)
    if dispersion > FORMA_MAXIMA:
        return FORMA_MAXIMA / dispersion
    return 1.0


#: Lado al que se reduce la imagen para calcular el modelado.
LADO_DEL_MODELADO = 256


def _pendiente_de_la_prenda(razon: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Hacia dónde se inclina la superficie, en cada punto.

    Devuelve el gradiente del modelado: dos campos que dicen cuánto y hacia
    dónde se curva la prenda. Es lo que dobla el estampado.

    SE DERIVA EN PEQUEÑO, Y ESE ORDEN ES TODO
    -----------------------------------------
    El primer intento reducía la imagen, desenfocaba, la AMPLIABA de vuelta y
    derivaba el resultado. Salía destrozado: la ampliación pasaba por enteros
    de 8 bits y dejaba escalones de 1/120, invisibles a la vista pero enormes
    para una derivada. El estampado se rompía en tiras verticales.

    Derivando ANTES de ampliar, se deriva un campo que sí es suave, y lo que se
    amplía es ya el resultado. Un gradiente de un campo de frecuencia muy baja
    también es de frecuencia muy baja, así que ampliarlo no inventa nada.

    Y de paso sale gratis: el desenfoque ancho, que es la parte cara, se hace
    sobre una imagen dieciséis veces más pequeña.
    """
    alto, ancho = razon.shape
    escala = min(1.0, LADO_DEL_MODELADO / max(ancho, alto))

    pequeno = reescalar(razon, max(8, round(ancho * escala)), max(8, round(alto * escala)))
    suave = _desenfocar(pequeno, max(4.0, pequeno.shape[1] / 22.0))

    gy, gx = np.gradient(suave)

    # Normalizado por su propia dispersión, para que el efecto sea el mismo en
    # una foto de estudio muy contrastada y en una plana, en vez de depender de
    # lo dura que fuera la luz. Se hace aquí, sobre el campo pequeño, donde la
    # dispersión es la de la forma y no la del ruido.
    gy = np.clip(gy / (float(gy.std()) or 1.0), -3.0, 3.0)
    gx = np.clip(gx / (float(gx.std()) or 1.0), -3.0, 3.0)

    return reescalar(gx, ancho, alto), reescalar(gy, ancho, alto)


def _tender_la_tela(
    tela: Image.Image,
    tamano: tuple[int, int],
    repeticiones: int,
    caja: tuple[int, int, int, int] | None,
    pendiente: tuple[np.ndarray, np.ndarray] | None = None,
    coordenadas: tuple[np.ndarray, np.ndarray] | None = None,
) -> np.ndarray:
    """Repite el mosaico de tela hasta cubrir la imagen, doblándolo con la prenda.

    `coordenadas` son las de textura de cada píxel, si no son las de la imagen:
    las que da `veta.coordenadas_de_la_veta`, para que una raya corra a lo largo
    de la manga y no en vertical por toda la foto.

    LA ESCALA SE MIDE SOBRE LA PRENDA, NO SOBRE LA IMAGEN
    -----------------------------------------------------
    Si se usara el ancho de la imagen, la misma tela cambiaría de tamaño según
    el margen que tuviera la foto alrededor, y dos pruebas de la misma prenda
    dejarían de ser comparables — que es justo lo que el producto promete.

    SE REPITE SIN ESPEJAR
    ---------------------
    Espejando no se notarían las uniones del mosaico, pero una raya se
    convertiría en un galón en cada una. En confección la dirección del hilo es
    un dato real, no un detalle estético.

    EL ESTAMPADO SE DOBLA CON LOS PLIEGUES
    --------------------------------------
    Repetir el dibujo en plano delata el montaje en cuanto la tela tiene
    estampado: los cuadros salen perfectamente rectos sobre una manga arrugada,
    como papel pintado sobre una escultura.

    La pista de por dónde se dobla ya la tenemos, y gratis: el mapa de luz. Su
    gradiente apunta hacia donde la superficie se inclina, así que desplazando
    las coordenadas de la textura en esa dirección —y en proporción a la
    pendiente— el dibujo se curva siguiendo el relieve.

    No es una reconstrucción de la forma en 3D: deducir el volumen exacto a
    partir de sombras es un problema sin solución única. Es una aproximación
    que acierta en lo que se ve, y cuesta un gradiente.
    """
    ancho_prenda = (caja[2] - caja[0]) if caja else tamano[0]
    ancho_prenda = max(ancho_prenda, 8)

    lado = max(8, round(ancho_prenda / max(1, repeticiones)))
    mosaico = (
        np.asarray(
            tela.convert("RGB").resize((lado, lado), Image.Resampling.LANCZOS), dtype=np.float32
        )
        / 255.0
    )

    if coordenadas is not None:
        x, y = coordenadas[0].copy(), coordenadas[1].copy()
    else:
        columnas = np.arange(tamano[0], dtype=np.float32)[None, :]
        filas = np.arange(tamano[1], dtype=np.float32)[:, None]
        x = np.broadcast_to(columnas, (tamano[1], tamano[0])).copy()
        y = np.broadcast_to(filas, (tamano[1], tamano[0])).copy()

    if pendiente is not None:
        gx, gy = pendiente
        empuje = ancho_prenda * DOBLADO_DEL_ESTAMPADO
        x += gx * empuje
        y += gy * empuje

    # MUESTREO BILINEAL, Y NO ES UN LUJO
    # ----------------------------------
    # El desplazamiento del pliegue es fraccionario: medio píxel aquí, un tercio
    # allá. Truncándolo a entero —que es lo que hacía— la tela no se curva: se
    # escalona, y en un cuadro escocés los escalones se ven como dientes.
    #
    # El módulo va sobre los ÍNDICES y no sobre las coordenadas, así que la
    # interpolación cruza la costura del mosaico sin partirse: el píxel que
    # sigue al último es el primero, que es exactamente lo que significa que un
    # mosaico sea repetible.
    #
    # Se hace con `remap` de OpenCV y borde en envoltura, que es exactamente
    # esa interpolación bilineal cruzando la costura del mosaico, en C: la
    # versión con índices de numpy eran 2,2 s de una prueba de 3 megapíxeles.
    # Las coordenadas se reducen antes al mosaico para que no se pierda
    # precisión con valores grandes.
    import cv2

    x = np.mod(x, lado).astype(np.float32)
    y = np.mod(y, lado).astype(np.float32)
    return cv2.remap(
        np.ascontiguousarray(mosaico, dtype=np.float32),
        x,
        y,
        interpolation=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_WRAP,
    )


# --- Conversión de color ----------------------------------------------------
#
# Las dos mitades de la curva sRGB. El tramo recto cerca del negro no es un
# capricho de la norma: evita que la derivada se dispare en cero, que es lo que
# haría una potencia pura.


#: La curva sRGB, tabulada. Las imágenes llegan en 8 bits, así que pasar a luz
#: lineal es consultar una tabla de 256 valores en vez de elevar a 2,4 cada
#: píxel. Y la vuelta a sRGB se hace con una tabla fina de 16 384 valores: el
#: resultado se guarda en 8 bits de todas formas, y con este paso el error
#: queda por debajo de medio nivel. Las dos potencias eran 1,8 s de una prueba.
_TABLA_LINEAL = np.where(
    np.arange(256) / 255.0 <= 0.04045,
    (np.arange(256) / 255.0) / 12.92,
    ((np.arange(256) / 255.0 + 0.055) / 1.055) ** 2.4,
).astype(np.float32)
_PASOS_SRGB = 16384
_TABLA_SRGB = (lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055))(
    np.linspace(0.0, 1.0, _PASOS_SRGB)
).astype(np.float32)


def _a_luz_lineal_8(imagen: np.ndarray) -> np.ndarray:
    """De 8 bits a luz lineal por tabla. `imagen` es uint8."""
    return _TABLA_LINEAL[imagen]


def _a_luz_lineal(c: np.ndarray) -> np.ndarray:
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _a_srgb(c: np.ndarray) -> np.ndarray:
    indice = np.clip(c, 0.0, 1.0) * (_PASOS_SRGB - 1)
    return _TABLA_SRGB[(indice + 0.5).astype(np.int32)]


def _a_srgb_exacto(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
