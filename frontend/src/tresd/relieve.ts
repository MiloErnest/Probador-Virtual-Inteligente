import * as T from 'three'
import { Y_BAJO, Y_CUELLO, Y_SUELO, radioDelCasco, type Maniqui } from './maniqui'
import type { Colocar, Silueta } from './modelos'

/**
 * Una prenda del taller tal como es: su foto (la que hizo la IA del boceto,
 * o la que subió el taller, o la de una prueba de tela) sobre una forma con
 * volumen sacada de su silueta, puesta en el maniquí.
 *
 * No se cose ni se deja caer: de frente se ve EXACTAMENTE la prenda del
 * taller, y al girarla tiene cuerpo. Reconstruirla como patrón cosido y
 * dejarla caer inventaba la prenda: la silueta de una foto es una
 * proyección, y de ella no sale el patrón.
 *
 * La forma, por cada punto de la silueta:
 * - En el cuerpo, abraza el maniquí con 1 cm de holgura, y se separa de él
 *   tanto como la prenda sea más ancha que el cuerpo (el vuelo de una falda).
 * - Fuera del cuerpo (mangas, vuelo, piernas), se infla: redonda, con la
 *   profundidad que da su distancia al borde de la silueta.
 * - En los costados se cierra: delantero y espalda se juntan en el borde.
 */
export type Relieve = {
  geometria: T.BufferGeometry
  /** El punto (x, y) en cm del punto (px, py) de la silueta, de frente. */
  cm: (px: number, py: number) => [number, number]
  /**
   * Dónde cae (px, py) en la tela tendida, cm. Con la escala de base de cada
   * fila, que es suave: con la que se ensancha para rodear el maniquí, las
   * rayas se ondulaban en la cadera.
   */
  cmTela: (px: number, py: number) => [number, number]
  /** La regla de 10 cm, sobre el delantero. */
  regla: () => T.Vector3[]
  /** La silueta como transparencia (canal verde), alineada con las UV. */
  alfa: () => T.DataTexture
}

/** Holgura de la prenda sobre el maniquí, cm. */
const HOLGURA = 1
/** Paso de la malla, en píxeles de la silueta (320 de lado mayor). */
const PASO = 2

/** La sección del maniquí a cada altura: cuánto sobresale delante y detrás de cada x. */
class Casco {
  private tablas = new Map<number, { x: Float64Array; zd: Float64Array; zt: Float64Array }>()
  constructor(private m: Maniqui) {}
  private tabla(y: number) {
    const clave = Math.round(Math.min(Math.max(y, Y_BAJO), Y_CUELLO))
    let t = this.tablas.get(clave)
    if (!t) {
      const sec = this.m.seccion(clave, 180)
      const K = 48
      const x = new Float64Array(K + 1)
      const zd = new Float64Array(K + 1)
      const zt = new Float64Array(K + 1)
      for (let k = 0; k <= K; k++) {
        // Del centro (θ = 0 delante, π detrás) al costado (θ = π/2).
        const fi = (k / K) * (Math.PI / 2)
        const rd = radioDelCasco(sec, fi)
        const rt = radioDelCasco(sec, Math.PI - fi)
        x[k] = rd * Math.sin(fi)
        zd[k] = rd * Math.cos(fi)
        zt[k] = rt * Math.cos(fi)
      }
      t = { x, zd, zt }
      this.tablas.set(clave, t)
    }
    return t
  }
  /** Media anchura del maniquí a esa altura. */
  ancho(y: number) {
    const t = this.tabla(y)
    return t.x[t.x.length - 1]
  }
  /** Cuánto sobresale delante (lado 1) o detrás (lado -1) en x; null fuera del maniquí. */
  fondo(x: number, y: number, lado: number) {
    if (y < Y_BAJO || y > Y_CUELLO) return null
    const t = this.tabla(y)
    const a = Math.abs(x)
    const K = t.x.length - 1
    if (a >= t.x[K]) return null
    let k = 0
    while (k < K - 1 && t.x[k + 1] < a) k++
    const f = (a - t.x[k]) / (t.x[k + 1] - t.x[k] || 1)
    const z = lado > 0 ? t.zd : t.zt
    return z[k] + (z[k + 1] - z[k]) * f
  }
}

const suave = (t: number) => {
  const c = Math.min(Math.max(t, 0), 1)
  return c * c * (3 - 2 * c)
}

export function relieve(s: Silueta, colocar: Colocar, m: Maniqui): Relieve {
  const { w, h, datos } = s
  const dentro = (x: number, y: number) => datos[y * w + x] > 0.5
  const casco = new Casco(m)
  let x0 = w
  let x1 = 0
  let y0 = h
  let y1 = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (dentro(x, y)) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
  if (x1 < x0) throw new Error('La silueta de la prenda está vacía.')
  const cx = Math.round((x0 + x1) / 2)
  const alto = Math.max(y1 - y0, 1)

  // La tira central de cada fila: la que pasa por el centro de la prenda.
  const izq = new Float64Array(h)
  const der = new Float64Array(h)
  for (let py = y0; py <= y1; py++) {
    if (!dentro(cx, py)) continue
    let a = cx
    let b = cx
    while (a > 0 && dentro(a - 1, py)) a--
    while (b < w - 1 && dentro(b + 1, py)) b++
    izq[py] = cx - a + 0.5
    der[py] = b - cx + 0.5
  }
  const tramo = (py: number) => izq[Math.round(py)] + der[Math.round(py)]
  const cuartil = (de: number, a: number) => {
    const r: number[] = []
    for (let py = Math.round(de); py <= a; py++) if (tramo(py) > 0) r.push(tramo(py))
    r.sort((p, q) => p - q)
    return r.length >= 4 ? r[Math.floor(r.length / 4)] : 0
  }

  // Escala (cm por píxel) y dónde se ancla: como se pone en un maniquí.
  let sx = 60 / Math.max(x1 - x0, 1)
  let ancla = y0
  let yAncla = 43
  if (colocar === 'top') {
    const q = cuartil(y0 + 0.3 * alto, y0 + 0.8 * alto)
    if (q) sx = (2 * (casco.ancho(10) + 2)) / q
  } else if (colocar === 'full') {
    let cintura = Infinity
    for (let py = Math.round(y0 + 0.15 * alto); py <= y0 + 0.6 * alto; py++)
      if (tramo(py) > 0 && tramo(py) < cintura) {
        cintura = tramo(py)
        ancla = py
      }
    if (cintura < Infinity) sx = (2 * (casco.ancho(0) + 1.5)) / cintura
    // En un figurín la cintura dibujada es imposible: manda el cuerpo.
    const q = cuartil(y0 + 0.3 * (ancla - y0), ancla)
    if (q) sx = Math.min(sx, (2 * (casco.ancho(10) + 2)) / q)
    yAncla = 0
  } else {
    const a = tramo(y0 + 0.03 * alto)
    if (a > 0) sx = (2 * (casco.ancho(1) + 1)) / a
    yAncla = 2
  }
  // En vertical, la misma escala, sin pasar del cuello ni del suelo.
  const syArriba = ancla > y0 ? Math.min(sx, (Y_CUELLO - 2 - yAncla) / (ancla - y0)) : sx
  const syAbajo = Math.min(sx, (yAncla - Y_SUELO - 3) / Math.max(y1 - ancla, 1))
  const yDe = (py: number) =>
    py < ancla ? yAncla + (ancla - py) * syArriba : yAncla - (py - ancla) * syAbajo
  const sy = (py: number) => (py < ancla ? syArriba : syAbajo)

  // Escala horizontal por fila. Si lo vertical se encogió, lo horizontal
  // también (conserva el aspecto del dibujo). Y la tira central, donde está
  // el cuerpo del maniquí, al menos lo rodea. Lo de fuera de ella (una manga
  // suelta) conserva la escala de base.
  const base = new Float64Array(h)
  const central = new Float64Array(h)
  for (let py = 0; py < h; py++) {
    const e = sx + (sy(py) - sx) * suave((py - ancla) / 25)
    base[py] = e
    const y = yDe(py)
    const lado = Math.min(izq[py], der[py])
    // Entrando y saliendo del maniquí poco a poco: de golpe quedaba un escalón.
    const peso = suave((40 - y) / 6) * suave((y - Y_BAJO) / 6)
    central[py] =
      lado > 0 && peso > 0 ? e + (Math.max(e, (casco.ancho(y) + 1.2) / lado) - e) * peso : e
  }
  const filtrar = (fila: Float64Array, radio: number, maximo: boolean) =>
    Float64Array.from(fila, (_, py) => {
      let r = maximo ? 0 : 0
      let k = 0
      for (let d = -radio; d <= radio; d++) {
        const q = Math.min(Math.max(py + d, 0), h - 1)
        if (maximo) r = Math.max(r, fila[q])
        else r += fila[q]
        k++
      }
      return maximo ? r : r / k
    })
  const escC = filtrar(filtrar(central, 3, true), 3, false)
  const escB = filtrar(base, 3, false)
  const xDe = (px: number, py: number) => {
    const f = Math.min(Math.max(Math.round(py), 0), h - 1)
    const u = px - cx
    const r = u < 0 ? izq[f] : der[f]
    const a = Math.abs(u)
    if (a <= r) return u * escC[f]
    return Math.sign(u) * (r * escC[f] + (a - r) * escB[f])
  }
  const cm = (px: number, py: number): [number, number] => {
    const q = Math.min(Math.max(py, 0), h - 1)
    const f = Math.floor(q)
    const g = Math.min(f + 1, h - 1)
    const t = q - f
    return [xDe(px, f) * (1 - t) + xDe(px, g) * t, yDe(f) * (1 - t) + yDe(g) * t]
  }

  const cmTela = (px: number, py: number): [number, number] => {
    const q = Math.min(Math.max(py, 0), h - 1)
    const f = Math.floor(q)
    const e = escB[f] + (escB[Math.min(f + 1, h - 1)] - escB[f]) * (q - f)
    return [(px - cx) * e, yDe(f) + (yDe(Math.min(f + 1, h - 1)) - yDe(f)) * (q - f)]
  }

  // Distancia al borde (chaflán 1–√2), en píxeles.
  const N = w * h
  const d = new Float64Array(N)
  for (let i = 0; i < N; i++) d[i] = datos[i] > 0.5 ? 1e9 : 0
  const R2 = Math.SQRT2
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!d[i]) continue
      let v = d[i]
      if (x > 0) v = Math.min(v, d[i - 1] + 1)
      else v = Math.min(v, 1)
      if (y > 0) {
        v = Math.min(v, d[i - w] + 1)
        if (x > 0) v = Math.min(v, d[i - w - 1] + R2)
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + R2)
      } else v = Math.min(v, 1)
      d[i] = v
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (!d[i]) continue
      let v = d[i]
      if (x < w - 1) v = Math.min(v, d[i + 1] + 1)
      else v = Math.min(v, 1)
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + 1)
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + R2)
        if (x > 0) v = Math.min(v, d[i + w - 1] + R2)
      } else v = Math.min(v, 1)
      d[i] = v
    }
  // El radio de la pieza alrededor (el máximo de la distancia cerca): con él,
  // el corte de una manga o de una pierna sale redondo, no en punta.
  const maxFiltro = (a: Float64Array, r: number) => {
    const b = new Float64Array(N)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0
        for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++)
          v = Math.max(v, a[y * w + k])
        b[y * w + x] = v
      }
    const c = new Float64Array(N)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0
        for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++)
          v = Math.max(v, b[k * w + x])
        c[y * w + x] = v
      }
    return c
  }
  const radio = maxFiltro(maxFiltro(d, 8), 8)

  // Profundidad de cada píxel, delante y detrás (cm, hacia fuera).
  const zD = new Float64Array(N)
  const zT = new Float64Array(N)
  // Lo mínimo: la superficie del maniquí más la holgura. Ni el cierre de los
  // costados ni el suavizado meten la tela dentro del cuerpo.
  const minD = new Float64Array(N)
  const minT = new Float64Array(N)
  for (let py = 0; py < h; py++) {
    const y = yDe(py)
    const anchoCuerpo = casco.ancho(y)
    // Lo que la tira central es más ancha que el cuerpo: vuelo.
    const holgado = Math.max(0, Math.max(izq[py], der[py]) * escC[py] - anchoCuerpo - HOLGURA - 1)
    // Por debajo del maniquí ya no hay cuerpo que abrazar: se pasa a inflado.
    const conCuerpo = suave((y - Y_BAJO) / 8)
    for (let px = 0; px < w; px++) {
      const i = py * w + px
      if (!d[i]) continue
      const e = (escB[py] + sy(py)) / 2
      const dc = d[i] * e
      const rc = Math.max(radio[i], d[i]) * e
      const inflado = Math.sqrt(Math.max(0, dc * (2 * rc - dc)))
      let zd = inflado
      let zt = inflado
      const u = px - cx
      const enCentral = u < 0 ? -u <= izq[py] : u <= der[py]
      const x = xDe(px, py)
      const fd = casco.fondo(x, y, 1)
      const ft = casco.fondo(x, y, -1)
      if (fd !== null && ft !== null && conCuerpo > 0) {
        minD[i] = (fd + HOLGURA) * conCuerpo
        minT[i] = (ft + HOLGURA) * conCuerpo
      }
      if (enCentral && conCuerpo > 0) {
        if (fd !== null && ft !== null) {
          const cd = Math.max(fd + HOLGURA, Math.min(inflado, fd + HOLGURA + holgado))
          const ct = Math.max(ft + HOLGURA, Math.min(inflado, ft + HOLGURA + holgado))
          zd = cd * conCuerpo + inflado * (1 - conCuerpo)
          zt = ct * conCuerpo + inflado * (1 - conCuerpo)
        }
      }
      // En los costados, delantero y espalda se juntan: se mide en la fila.
      let a = px
      let b = px
      while (a > 0 && datos[i - (px - a) - 1] > 0.5) a--
      while (b < w - 1 && datos[i + (b - px) + 1] > 0.5) b++
      // En cm: en un figurín ensanchado, tres píxeles son varios centímetros.
      const cierre = suave(((Math.min(px - a, b - px) + 0.5) * escC[py]) / 1.5)
      zD[i] = Math.max(minD[i], zd * cierre)
      zT[i] = Math.max(minT[i], zt * cierre)
    }
  }
  // Suavizado (solo dentro) y, fuera junto al borde, la del vecino: el
  // corte de la transparencia cae entre los dos y el borde no se hunde.
  const alisar = (z: Float64Array) => {
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const c = Float64Array.from(z)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x
          if (!d[i]) continue
          let suma = 0
          let k = 0
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx
              const yy = y + dy
              if (xx < 0 || yy < 0 || xx >= w || yy >= h || !d[yy * w + xx]) continue
              suma += c[yy * w + xx]
              k++
            }
          z[i] = suma / k
        }
    }
    for (let vuelta = 0; vuelta < PASO + 1; vuelta++) {
      const c = Float64Array.from(z)
      const lleno = new Uint8Array(N)
      for (let i = 0; i < N; i++) lleno[i] = d[i] || z[i] ? 1 : 0
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x
          if (lleno[i]) continue
          let suma = 0
          let k = 0
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const xx = x + dx
            const yy = y + dy
            if (xx < 0 || yy < 0 || xx >= w || yy >= h || !lleno[yy * w + xx]) continue
            suma += c[yy * w + xx]
            k++
          }
          if (k) z[i] = suma / k || 1e-6
        }
    }
  }
  alisar(zD)
  alisar(zT)
  for (let i = 0; i < N; i++) {
    zD[i] = Math.max(zD[i], minD[i])
    zT[i] = Math.max(zT[i], minT[i])
  }

  // La malla: delantero y espalda, una cuadrícula cada PASO píxeles.
  const C = Math.floor((w - 1) / PASO) + 1
  const F = Math.floor((h - 1) / PASO) + 1
  const indice = new Int32Array(C * F).fill(-1)
  const cerca = (px: number, py: number) => {
    for (let dy = -PASO; dy <= PASO; dy++)
      for (let dx = -PASO; dx <= PASO; dx++) {
        const x = px + dx
        const y = py + dy
        if (x >= 0 && y >= 0 && x < w && y < h && datos[y * w + x] > 0.5) return true
      }
    return false
  }
  const nodos: [number, number][] = []
  for (let j = 0; j < F; j++)
    for (let i = 0; i < C; i++) {
      const px = Math.min(i * PASO, w - 1)
      const py = Math.min(j * PASO, h - 1)
      if (!cerca(px, py)) continue
      indice[j * C + i] = nodos.length
      nodos.push([px, py])
    }
  const n = nodos.length
  const pos = new Float32Array(n * 6)
  const uv = new Float32Array(n * 4)
  nodos.forEach(([px, py], k) => {
    const [x, y] = cm(px, py)
    const i = py * w + px
    pos.set([x, y, zD[i]], k * 3)
    pos.set([x, y, -zT[i]], (n + k) * 3)
    const u = (px + 0.5) / w
    const v = 1 - (py + 0.5) / h
    uv.set([u, v], k * 2)
    uv.set([u, v], (n + k) * 2)
  })
  const tri: number[] = []
  for (let j = 0; j < F - 1; j++)
    for (let i = 0; i < C - 1; i++) {
      const a = indice[j * C + i]
      const b = indice[j * C + i + 1]
      const c = indice[(j + 1) * C + i]
      const e = indice[(j + 1) * C + i + 1]
      if (a < 0 || b < 0 || c < 0 || e < 0) continue
      // Delantero mirando a +z (v crece hacia abajo en la silueta).
      tri.push(a, c, b, b, c, e)
      tri.push(n + a, n + b, n + c, n + b, n + e, n + c)
    }
  const geometria = new T.BufferGeometry()
  geometria.setAttribute('position', new T.BufferAttribute(pos, 3))
  geometria.setAttribute('uv', new T.BufferAttribute(uv, 2))
  geometria.setIndex(tri)
  geometria.computeVertexNormals()

  const regla = () => {
    // A la altura del pecho en una parte de arriba, de la cadera en lo demás.
    const yR = colocar === 'top' ? 15 : -12
    let py = y0
    while (py < y1 && yDe(py) > yR) py++
    const zEn = (x: number) => {
      // El píxel de la fila cuya x en cm es la más cercana.
      let mejor = cx
      let dist = Infinity
      for (let px = x0; px <= x1; px++) {
        const dd = Math.abs(xDe(px, py) - x)
        if (dd < dist) {
          dist = dd
          mejor = px
        }
      }
      return zD[py * w + mejor] + 0.4
    }
    const y = yDe(py)
    const puntos: T.Vector3[] = []
    for (let k = 0; k <= 10; k++) {
      const x = k - 5
      const z = zEn(x)
      puntos.push(new T.Vector3(x, y, z), new T.Vector3(x, y + (k % 5 ? 0.8 : 1.6), z))
      if (k < 10) puntos.push(new T.Vector3(x, y, z), new T.Vector3(x + 1, y, zEn(x + 1)))
    }
    return puntos
  }

  const alfa = () => {
    // Las filas de una DataTexture van de abajo arriba: se le da la vuelta.
    const bytes = new Uint8Array(N * 4)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = Math.round(datos[(h - 1 - y) * w + x] * 255)
        bytes.set([v, v, v, 255], (y * w + x) * 4)
      }
    const t = new T.DataTexture(bytes, w, h, T.RGBAFormat)
    t.magFilter = t.minFilter = T.LinearFilter
    t.needsUpdate = true
    return t
  }

  return { geometria, cm, cmTela, regla, alfa }
}

/** sRGB (0–255) a luz lineal, y vuelta. */
const LINEAL = Float32Array.from({ length: 256 }, (_, v) => {
  const c = v / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})
const A_SRGB = Uint8ClampedArray.from({ length: 4096 }, (_, i) => {
  const c = i / 4095
  return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))
})

async function pixeles(url: string, lado: number, signal?: AbortSignal) {
  const r = await fetch(url, { signal, credentials: 'same-origin' })
  if (!r.ok) throw new Error('No se pudo leer una imagen de la prenda.')
  const img = await createImageBitmap(await r.blob())
  const f = Math.min(1, lado / Math.max(img.width, img.height))
  const w = Math.max(1, Math.round(img.width * f))
  const h = Math.max(1, Math.round(img.height * f))
  const lienzo = document.createElement('canvas')
  lienzo.width = w
  lienzo.height = h
  const ctx = lienzo.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  img.close()
  return { w, h, datos: ctx.getImageData(0, 0, w, h).data, lienzo, ctx }
}

/**
 * La prenda del taller con otra tela, como hace el motor de las pruebas: la
 * tela tendida a su tamaño (cm del maniquí) y multiplicada, en luz lineal,
 * por la luz de la foto (su brillo dividido por el típico de la prenda).
 * Así conserva los pliegues y las sombras de la prenda del taller.
 */
export async function tenirConTela(
  imagen: string,
  mosaico: string,
  anchoMosaicoCm: number,
  silueta: Silueta,
  rel: Relieve,
  signal?: AbortSignal,
): Promise<HTMLCanvasElement> {
  const [p, t] = await Promise.all([pixeles(imagen, 1024, signal), pixeles(mosaico, 1024, signal)])
  const altoMosaicoCm = (anchoMosaicoCm * t.h) / t.w
  const mascara = (X: number, Y: number) => {
    const x = Math.min(silueta.w - 1, Math.max(0, Math.round(((X + 0.5) * silueta.w) / p.w - 0.5)))
    const y = Math.min(silueta.h - 1, Math.max(0, Math.round(((Y + 0.5) * silueta.h) / p.h - 0.5)))
    return silueta.datos[y * silueta.w + x]
  }
  // El brillo típico de la prenda: la mediana dentro de la silueta.
  const brillo = new Float32Array(p.w * p.h)
  const hist = new Uint32Array(1024)
  let total = 0
  for (let i = 0; i < p.w * p.h; i++) {
    const L =
      0.2126 * LINEAL[p.datos[i * 4]] +
      0.7152 * LINEAL[p.datos[i * 4 + 1]] +
      0.0722 * LINEAL[p.datos[i * 4 + 2]]
    brillo[i] = L
    if (mascara(i % p.w, Math.floor(i / p.w)) > 0.5) {
      hist[Math.min(1023, Math.floor(L * 1023))]++
      total++
    }
  }
  let acumulado = 0
  let mediana = 0.5
  for (let k = 0; k < 1024; k++) {
    acumulado += hist[k]
    if (acumulado >= total / 2) {
      mediana = Math.max((k + 0.5) / 1023, 0.02)
      break
    }
  }
  const salida = p.ctx.createImageData(p.w, p.h)
  const o = salida.data
  for (let Y = 0; Y < p.h; Y++)
    for (let X = 0; X < p.w; X++) {
      const i = Y * p.w + X
      const [xc, yc] = rel.cmTela(
        ((X + 0.5) * silueta.w) / p.w - 0.5,
        ((Y + 0.5) * silueta.h) / p.h - 0.5,
      )
      const u = (((xc / anchoMosaicoCm) % 1) + 1) % 1
      const v = (((-yc / altoMosaicoCm) % 1) + 1) % 1
      const j =
        (Math.min(t.h - 1, Math.floor(v * t.h)) * t.w + Math.min(t.w - 1, Math.floor(u * t.w))) * 4
      const luz =
        mascara(X, Y) > 0.5 ? Math.min(1.7, Math.max(0.15, (brillo[i] / mediana) ** 0.9)) : 1
      for (let c = 0; c < 3; c++)
        o[i * 4 + c] = A_SRGB[Math.min(4095, Math.round(LINEAL[t.datos[j + c]] * luz * 4095))]
      o[i * 4 + 3] = 255
    }
  p.ctx.putImageData(salida, 0, 0)
  return p.lienzo
}
