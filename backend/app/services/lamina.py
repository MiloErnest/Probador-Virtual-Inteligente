"""La lámina de comparación: varias pruebas en una imagen, para enviarla (Ep9-Hu9).

Lo que de verdad hace una modista con la comparación lado a lado es mandarla
por chat a su clienta para que elija. Hasta el 20/11/2026 eso eran capturas
de pantalla, recortadas a mano. Aquí sale una imagen limpia: las pruebas en
filas de tres, todas al mismo alto, y debajo de cada una el nombre de su tela
y su referencia, que es lo que la clienta va a pedir en la tienda.

Blanco y negro como la interfaz. La tipografía es la que trae Pillow (desde
la 10.1, una de verdad y escalable): no depende de las fuentes del sistema,
que no son las mismas en Windows que en el contenedor de Docker.
"""

from __future__ import annotations

import io

from PIL import Image, ImageDraw, ImageFont

#: Alto de cada prueba en la lámina, en píxeles.
ALTO = 640
POR_FILA = 3
MARGEN = 48
HUECO = 32
PIE = 84
CABECERA = 96
TINTA = (17, 17, 17)
GRIS = (110, 110, 110)


def _fuente(tamano: int) -> ImageFont.ImageFont:
    try:
        return ImageFont.load_default(size=tamano)
    except TypeError:  # Pillow < 10.1: la de mapa de bits, sin tamaño
        return ImageFont.load_default()


def _recortar_texto(dibujo: ImageDraw.ImageDraw, texto: str, fuente, ancho: int) -> str:
    if dibujo.textlength(texto, font=fuente) <= ancho:
        return texto
    while texto and dibujo.textlength(texto + "…", font=fuente) > ancho:
        texto = texto[:-1]
    return texto + "…"


def componer_lamina(
    piezas: list[tuple[Image.Image, str, str | None]], *, titulo: str | None = None
) -> bytes:
    """`piezas`: (imagen de la prueba, nombre de la tela, referencia). Devuelve un PNG."""
    imagenes = []
    for imagen, nombre, referencia in piezas:
        imagen = imagen.convert("RGB")
        ancho = round(imagen.width * ALTO / imagen.height)
        imagenes.append(
            (imagen.resize((ancho, ALTO), Image.Resampling.LANCZOS), nombre, referencia)
        )

    filas = [imagenes[i : i + POR_FILA] for i in range(0, len(imagenes), POR_FILA)]
    ancho_fila = [sum(im.width for im, _, _ in fila) + HUECO * (len(fila) - 1) for fila in filas]
    ancho = max(ancho_fila) + 2 * MARGEN
    alto = CABECERA + len(filas) * (ALTO + PIE) + (len(filas) - 1) * HUECO + MARGEN

    lamina = Image.new("RGB", (ancho, alto), "white")
    dibujo = ImageDraw.Draw(lamina)
    grande, normal, pequena = _fuente(34), _fuente(24), _fuente(19)
    dibujo.text((MARGEN, MARGEN - 8), titulo or "Comparación de telas", fill=TINTA, font=grande)

    y = CABECERA
    for fila, ancho_de_esta in zip(filas, ancho_fila, strict=False):
        x = (ancho - ancho_de_esta) // 2
        for imagen, nombre, referencia in fila:
            lamina.paste(imagen, (x, y))
            dibujo.rectangle((x, y, x + imagen.width - 1, y + ALTO - 1), outline=(220, 220, 220))
            dibujo.text(
                (x, y + ALTO + 14),
                _recortar_texto(dibujo, nombre, normal, imagen.width),
                fill=TINTA,
                font=normal,
            )
            if referencia:
                dibujo.text(
                    (x, y + ALTO + 48),
                    _recortar_texto(dibujo, f"Ref. {referencia}", pequena, imagen.width),
                    fill=GRIS,
                    font=pequena,
                )
            x += imagen.width + HUECO
        y += ALTO + PIE + HUECO

    buffer = io.BytesIO()
    lamina.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()
