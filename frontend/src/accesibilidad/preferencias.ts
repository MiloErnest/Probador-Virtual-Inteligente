/**
 * Las preferencias del menú de accesibilidad: qué hay, cómo se guardan y cómo
 * se aplican.
 *
 * Todo se aplica con CLASES en <html> (ver la sección «Menú de accesibilidad»
 * de index.css): ninguna pantalla tiene que saber que el menú existe, y una
 * pantalla nueva queda cubierta sin hacer nada.
 *
 * Se guardan en este navegador (localStorage). Si el almacenamiento falla —un
 * navegador en modo privado, por ejemplo—, el menú funciona igual mientras la
 * página esté abierta.
 */

export interface Preferencias {
  /** 0: normal · 1: contraste alto · 2: colores invertidos (las fotos no). */
  contraste: 0 | 1 | 2
  /** 0: normal · 1, 2, 3: más grande. */
  texto: 0 | 1 | 2 | 3
  enlaces: boolean
  espaciado: boolean
  sinAnimaciones: boolean
  sinImagenes: boolean
  dislexia: boolean
  cursorGrande: boolean
  guiaDeLectura: boolean
}

export const POR_DEFECTO: Preferencias = {
  contraste: 0,
  texto: 0,
  enlaces: false,
  espaciado: false,
  sinAnimaciones: false,
  sinImagenes: false,
  dislexia: false,
  cursorGrande: false,
  guiaDeLectura: false,
}

const CLAVE = 'probador.accesibilidad'
const FUENTE_DISLEXIA =
  'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap'

export function leer(): Preferencias {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CLAVE) ?? '{}')
    return { ...POR_DEFECTO, ...guardadas }
  } catch {
    return { ...POR_DEFECTO }
  }
}

export function guardar(p: Preferencias): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(p))
  } catch {
    // Sin almacenamiento: se aplica igual, solo no se recuerda.
  }
}

export function hayAlgoActivo(p: Preferencias): boolean {
  return (Object.keys(POR_DEFECTO) as (keyof Preferencias)[]).some((k) => p[k] !== POR_DEFECTO[k])
}

/** Pone en <html> las clases de lo que está activo. */
export function aplicar(p: Preferencias): void {
  const html = document.documentElement
  const clases: Record<string, boolean> = {
    'a11y-contraste': p.contraste === 1,
    'a11y-invertido': p.contraste === 2,
    'a11y-texto-1': p.texto === 1,
    'a11y-texto-2': p.texto === 2,
    'a11y-texto-3': p.texto === 3,
    'a11y-enlaces': p.enlaces,
    'a11y-espaciado': p.espaciado,
    'a11y-sin-animaciones': p.sinAnimaciones,
    'a11y-sin-imagenes': p.sinImagenes,
    'a11y-dislexia': p.dislexia,
    'a11y-cursor': p.cursorGrande,
  }
  for (const [clase, activa] of Object.entries(clases)) html.classList.toggle(clase, activa)

  // La letra para dislexia solo se descarga si alguien la pide.
  if (p.dislexia && !document.getElementById('fuente-dislexia')) {
    const enlace = document.createElement('link')
    enlace.id = 'fuente-dislexia'
    enlace.rel = 'stylesheet'
    enlace.href = FUENTE_DISLEXIA
    document.head.appendChild(enlace)
  }
}
