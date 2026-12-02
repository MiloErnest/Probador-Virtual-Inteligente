"""Una tela dicha con palabras (Ep14-Hu4).

Para quien no ve la foto, la tela ENTRA por esta descripción: su dibujo, su
color con un nombre que se entiende, su composición y su gramaje. Es el texto
alternativo de la foto y del mosaico, y lo que lee el lector de pantalla en la
comparación.

EL COLOR SE CALCULA, NO SE ADIVINA
----------------------------------
Del color medido de la tela (`color_hex`, el dominante) se busca el nombre más
cercano en una paleta de nombres de uso corriente en confección. «Más cercano»
se mide en CIELAB y no en RGB: en RGB, la distancia entre dos colores no se
parece a la diferencia que ve una persona (dos azules oscuros quedan lejos y
un gris queda cerca de un verde apagado). En CIELAB sí, por construcción.

La paleta no pretende ser exhaustiva: pretende que el nombre que sale sea el
que diría una modista. «Azul marino», «crudo», «terracota» y no «#1F2A44».
"""

from __future__ import annotations

import math

#: Nombres de color de uso en confección, con un tono representativo en sRGB.
PALETA: dict[str, str] = {
    "blanco": "#FFFFFF",
    "blanco roto": "#F4F1EA",
    "crudo": "#DDD3BE",
    "marfil": "#F3EDD7",
    "beige": "#D9C6A5",
    "arena": "#C8B48C",
    "camel": "#B5885A",
    "gris perla": "#D5D5D3",
    "gris claro": "#B9B9B7",
    "gris": "#8C8C8C",
    "gris marengo": "#4A4C50",
    "negro": "#111111",
    "rojo": "#C8102E",
    "rojo cereza": "#9E1B32",
    "burdeos": "#6D1A2B",
    "rosa": "#F2A3B8",
    "rosa palo": "#E8C4C4",
    "rosa viejo": "#B5878A",
    "fucsia": "#D6247A",
    "coral": "#F27A65",
    "naranja": "#F07D1A",
    "terracota": "#C0623F",
    "amarillo": "#F5D218",
    "mostaza": "#C9A227",
    "ocre": "#B8862F",
    "marrón": "#6B4423",
    "chocolate": "#4A2C1D",
    "verde hierba": "#3E9B3A",
    "verde": "#2F7D3A",
    "verde oliva": "#6B6B2E",
    "verde salvia": "#9CAF93",
    "verde botella": "#1F4D36",
    "verde menta": "#A8DCC4",
    "turquesa": "#30B5B0",
    "azul celeste": "#8EC5E8",
    "azul": "#2F6DB5",
    "azul francia": "#3A5C96",
    "azul rey": "#1F4EB4",
    "azul marino": "#263A6B",
    "índigo": "#34507A",
    "morado": "#5E2D79",
    "lila": "#B9A2D6",
}

#: Cómo se dice el dibujo de la tela.
DIBUJOS: dict[str, str] = {
    "solid": "lisa",
    "stripes": "de rayas",
    "checks": "de cuadros",
    "print": "estampada",
    "textured": "con textura",
}


def _lab(hexa: str) -> tuple[float, float, float]:
    """sRGB (#RRGGBB) → CIELAB, con el blanco de referencia D65."""
    h = hexa.lstrip("#")
    rgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    lineal = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    r, g, b = lineal
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883

    def f(t: float) -> float:
        return t ** (1 / 3) if t > 216 / 24389 else (24389 / 27 * t + 16) / 116

    fx, fy, fz = f(x), f(y), f(z)
    return 116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)


_PALETA_LAB = {nombre: _lab(h) for nombre, h in PALETA.items()}


def nombre_de_color(hexa: str | None) -> str | None:
    """El nombre de la paleta más cercano al color, o None si no hay color."""
    if not hexa or len(hexa.lstrip("#")) != 6:
        return None
    try:
        objetivo = _lab(hexa)
    except ValueError:
        return None
    return min(_PALETA_LAB, key=lambda nombre: math.dist(objetivo, _PALETA_LAB[nombre]))


def describir_tela(
    *,
    nombre: str,
    dibujo: str,
    color_hex: str | None,
    color_tienda: str | None = None,
    composicion: str | None = None,
    gramaje: int | None = None,
) -> str:
    """La tela en una frase: «Vichy rojo: tela de cuadros, color rojo, 100% algodón, 140 g/m²».

    El color es el nombre que le da la tienda si lo tiene; si no, el calculado.
    En una estampada el color es el dominante, y se dice así.
    """
    partes = [f"tela {DIBUJOS.get(dibujo, 'de dibujo sin clasificar')}"]
    color = (color_tienda or "").strip().lower() or nombre_de_color(color_hex)
    if color:
        partes.append(f"{'color dominante' if dibujo == 'print' else 'color'} {color}")
    if composicion and composicion.strip():
        partes.append(composicion.strip())
    if gramaje:
        partes.append(f"{gramaje} g/m²")
    return f"{nombre}: {', '.join(partes)}"
