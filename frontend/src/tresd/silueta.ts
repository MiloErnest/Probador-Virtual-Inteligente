import type { Silueta } from './modelos'

/** Lado mayor de la silueta reducida, en píxeles: medio centímetro en una prenda larga. */
const LADO = 320

/**
 * La máscara de una prenda del taller (la que se calculó al subirla) como
 * silueta: blanco es prenda. Se reduce: para cortar las piezas basta con
 * medio centímetro, y así se lee en unos milisegundos.
 */
export async function cargarSilueta(url: string, signal?: AbortSignal): Promise<Silueta> {
  const respuesta = await fetch(url, { signal, credentials: 'same-origin' })
  if (!respuesta.ok) throw new Error('No se pudo leer la silueta de la prenda.')
  const imagen = await createImageBitmap(await respuesta.blob())
  const escala = Math.min(1, LADO / Math.max(imagen.width, imagen.height))
  const w = Math.max(2, Math.round(imagen.width * escala))
  const h = Math.max(2, Math.round(imagen.height * escala))
  const lienzo = document.createElement('canvas')
  lienzo.width = w
  lienzo.height = h
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('El navegador no pudo leer la silueta de la prenda.')
  ctx.drawImage(imagen, 0, 0, w, h)
  imagen.close()
  const pixeles = ctx.getImageData(0, 0, w, h).data
  const datos = new Float32Array(w * h)
  for (let i = 0; i < datos.length; i++) datos[i] = pixeles[i * 4] / 255
  return { w, h, datos }
}
