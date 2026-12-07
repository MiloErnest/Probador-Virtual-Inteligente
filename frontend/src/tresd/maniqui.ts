import * as T from 'three'

/**
 * El maniquí de modista: un busto forrado de lino sobre un pie.
 *
 * Se define con secciones horizontales, de la cadera al cuello. Cada una es
 * una superelipse (ancho, fondo delantero, fondo trasero, cuán cuadrada es)
 * más los dos relieves del pecho. De la MISMA definición salen la malla que
 * se dibuja y la superficie contra la que choca la tela: lo que se ve es lo
 * que la sostiene.
 *
 * Unidades: centímetros, con la cintura en y = 0. Talla M de referencia:
 * pecho ≈ 94 cm, cintura ≈ 74 cm, cadera ≈ 100 cm (el contorno se comprueba
 * en `contorno()`).
 */

// y, medio ancho, fondo delantero, fondo trasero, exponente, relieve del pecho
type Seccion = [number, number, number, number, number, number]
const SECCIONES: Seccion[] = [
  [-30, 17.6, 11.2, 12.6, 2.2, 0],
  [-20, 18.6, 11.6, 13.6, 2.2, 0],
  [-10, 16.6, 10.6, 12.2, 2.1, 0],
  [0, 14.0, 9.0, 9.6, 2.0, 0],
  [8, 14.8, 10.0, 9.6, 2.1, 0.8],
  [16, 17.0, 11.0, 10.4, 2.3, 3.4],
  [22, 17.0, 10.4, 10.4, 2.5, 1.6],
  [28, 17.0, 9.0, 9.6, 3.0, 0],
  [33, 18.0, 7.2, 7.6, 3.2, 0],
  [36, 14.6, 6.6, 7.0, 2.7, 0],
  [39, 9.2, 6.0, 6.2, 2.2, 0],
  [41, 6.3, 5.6, 5.6, 2.0, 0],
  [48, 5.5, 5.0, 5.0, 2.0, 0],
]
export const Y_BAJO = -30
export const Y_CUELLO = 48
/** Altura del pecho (donde el contorno es mayor). */
export const Y_PECHO = 16.5
/** Donde acaba el busto y empieza el pie, y el suelo. */
export const Y_SUELO = -118

const PASO_Y = 0.5
const ANGULOS = 160

/** Interpolación cúbica monótona (Fritsch–Carlson): sin ondas entre secciones. */
function pchip(xs: number[], ys: number[]) {
  const n = xs.length
  const h = xs.slice(1).map((x, i) => x - xs[i])
  const d = h.map((hi, i) => (ys[i + 1] - ys[i]) / hi)
  const m = new Array<number>(n)
  m[0] = d[0]
  m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0
    else {
      const w1 = 2 * h[i] + h[i - 1]
      const w2 = h[i] + 2 * h[i - 1]
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (x > xs[i + 1]) i++
    const t = (x - xs[i]) / h[i]
    const t2 = t * t
    const t3 = t2 * t
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h[i] * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h[i] * m[i + 1]
    )
  }
}

const ys = SECCIONES.map((s) => s[0])
const columna = (k: number) =>
  pchip(
    ys,
    SECCIONES.map((s) => s[k]),
  )
const [anchoDe, delanteDe, detrasDe, exponenteDe, pechoDe] = [1, 2, 3, 4, 5].map(columna)

/** Radio del busto, en cm, a la altura y y en la dirección θ (0 = delante, π/2 = izquierda). */
function radioExacto(y: number, theta: number, k: number) {
  const a = anchoDe(y) * k
  const s = Math.abs(Math.sin(theta))
  const c = Math.cos(theta)
  const b = (c >= 0 ? delanteDe(y) : detrasDe(y)) * k
  const n = exponenteDe(y)
  let r = 1 / ((s / a) ** n + (Math.abs(c) / b) ** n) ** (1 / n)
  const pecho = pechoDe(y)
  if (pecho > 0 && c > 0) {
    const g = (d: number) => Math.exp(-((d / 0.33) ** 2))
    r += pecho * k * (g(theta - 0.42) + g(theta + 0.42))
  }
  return r
}

/** Envolvente convexa (cadena monótona de Andrew), en sentido antihorario. */
export function casco(puntos: [number, number][]) {
  const p = [...puntos].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const giro = (o: number[], a: number[], b: number[]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const h: [number, number][] = []
  for (const lado of [p, [...p].reverse()]) {
    const inicio = h.length
    for (const q of lado) {
      while (h.length >= inicio + 2 && giro(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop()
      h.push(q)
    }
    h.pop()
  }
  return h
}

/** Distancia del centro al borde de un polígono convexo en la dirección θ (x = sen θ, z = cos θ). */
export function radioDelCasco(poligono: [number, number][], theta: number) {
  const dx = Math.sin(theta)
  const dz = Math.cos(theta)
  let mejor = 0
  for (let i = 0; i < poligono.length; i++) {
    const a = poligono[i]
    const b = poligono[(i + 1) % poligono.length]
    const ex = b[0] - a[0]
    const ez = b[1] - a[1]
    const den = dx * ez - dz * ex
    if (Math.abs(den) < 1e-12) continue
    const t = (a[0] * dz - a[1] * dx) / den
    const r = (a[0] * ez - a[1] * ex) / den
    if (t >= -1e-9 && t <= 1 + 1e-9 && r > mejor) mejor = r
  }
  return mejor
}

export class Maniqui {
  readonly k: number
  private readonly filas: number
  /** Radio en METROS, por fila de altura y ángulo (la física trabaja en metros). */
  private readonly radios: Float32Array
  private readonly maximo: Float32Array

  constructor(k: number) {
    this.k = k
    this.filas = Math.round((Y_CUELLO - Y_BAJO) / PASO_Y) + 1
    this.radios = new Float32Array(this.filas * ANGULOS)
    this.maximo = new Float32Array(this.filas)
    for (let f = 0; f < this.filas; f++) {
      const y = Y_BAJO + f * PASO_Y
      let max = 0
      for (let a = 0; a < ANGULOS; a++) {
        const r = radioExacto(y, -Math.PI + (2 * Math.PI * a) / ANGULOS, k) / 100
        this.radios[f * ANGULOS + a] = r
        if (r > max) max = r
      }
      this.maximo[f] = max
    }
  }

  /** Radio en cm (para construir prendas y la malla). */
  radio(y: number, theta: number) {
    return radioExacto(Math.min(Math.max(y, Y_BAJO), Y_CUELLO), theta, this.k)
  }

  /** La sección a una altura vista desde fuera: su envolvente convexa, en cm (x, z). */
  seccion(y: number, n = 360) {
    const puntos: [number, number][] = []
    for (let i = 0; i < n; i++) {
      const t = -Math.PI + (2 * Math.PI * i) / n
      const r = this.radio(y, t)
      puntos.push([r * Math.sin(t), r * Math.cos(t)])
    }
    return casco(puntos)
  }

  /**
   * Contorno en cm a una altura, como lo da una cinta métrica: por fuera, sin
   * entrar entre los pechos. Así se comprueba la talla.
   */
  contorno(y: number) {
    const c = this.seccion(y, 720)
    return c.reduce((total, q, i) => {
      const r = c[(i + 1) % c.length]
      return total + Math.hypot(q[0] - r[0], q[1] - r[1])
    }, 0)
  }

  /** Radio en metros por la tabla, interpolado. */
  private tabla(yCm: number, theta: number) {
    const fy = (yCm - Y_BAJO) / PASO_Y
    const f0 = Math.min(Math.max(Math.floor(fy), 0), this.filas - 2)
    const ty = Math.min(Math.max(fy - f0, 0), 1)
    const fa = ((theta + Math.PI) / (2 * Math.PI)) * ANGULOS
    const a0 = Math.floor(fa)
    const ta = fa - a0
    const i0 = ((a0 % ANGULOS) + ANGULOS) % ANGULOS
    const i1 = (i0 + 1) % ANGULOS
    const r = this.radios
    const b0 = f0 * ANGULOS
    const b1 = b0 + ANGULOS
    return (
      (r[b0 + i0] * (1 - ta) + r[b0 + i1] * ta) * (1 - ty) +
      (r[b1 + i0] * (1 - ta) + r[b1 + i1] * ta) * ty
    )
  }

  /**
   * Saca el punto i de dentro del busto, con un paso de Newton sobre
   * f = ρ − R(y, θ) − grosor. El gradiente en cilíndricas hace que en los
   * hombros, casi horizontales, el empuje sea hacia ARRIBA y no hacia fuera.
   * Devuelve la normal en `normal` y si hubo contacto.
   */
  empujar(p: Float32Array, i: number, grosor: number, normal: Float32Array): boolean {
    const x = p[i * 3]
    const y = p[i * 3 + 1]
    const z = p[i * 3 + 2]
    const yCm = y * 100
    if (yCm < Y_BAJO || yCm > Y_CUELLO) {
      // Las tapas: el busto es un sólido cerrado, no un tubo. Sin ellas, una
      // partícula en el canto de abajo entraba y salía sin fin (0,6 mm por
      // cuadro, medido en una camiseta) y la prenda no llegaba a pararse.
      const arriba = yCm > Y_CUELLO
      const borde = (arriba ? Y_CUELLO : Y_BAJO) / 100
      const hueco = arriba ? y - borde : borde - y
      if (hueco >= grosor) return false
      const rho = Math.hypot(x, z)
      const theta = Math.atan2(x, z)
      const R = this.tabla(arriba ? Y_CUELLO : Y_BAJO, theta) + grosor
      if (rho >= R) return false
      // Sale por donde menos haya que mover: por la tapa o por el lado.
      if (grosor - hueco <= R - rho || rho < 1e-6) {
        p[i * 3 + 1] = borde + (arriba ? grosor : -grosor)
        normal[0] = normal[2] = 0
        normal[1] = arriba ? 1 : -1
      } else {
        p[i * 3] *= R / rho
        p[i * 3 + 2] *= R / rho
        normal[0] = x / rho
        normal[1] = 0
        normal[2] = z / rho
      }
      return true
    }
    const rho = Math.hypot(x, z)
    const fila = Math.min(Math.round((yCm - Y_BAJO) / PASO_Y), this.filas - 1)
    if (rho > this.maximo[fila] + grosor + 0.01) return false
    const theta = Math.atan2(x, z)
    const R = this.tabla(yCm, theta)
    const f = rho - R - grosor
    if (f >= 0) return false
    const dy = 0.5
    const dYm = (this.tabla(yCm + dy, theta) - this.tabla(yCm - dy, theta)) / (2 * dy * 0.01)
    const dt = 0.02
    const dT = (this.tabla(yCm, theta + dt) - this.tabla(yCm, theta - dt)) / (2 * dt)
    const s = Math.sin(theta)
    const c = Math.cos(theta)
    const r = Math.max(rho, 1e-4)
    // ∇f = e_ρ − (R_θ/ρ)·e_θ − R_y·ŷ, con e_ρ = (sinθ, 0, cosθ) y e_θ = (cosθ, 0, −sinθ)
    const gx = s - (dT / r) * c
    const gz = c + (dT / r) * s
    const gy = -dYm
    const g2 = gx * gx + gy * gy + gz * gz
    const paso = -f / g2
    p[i * 3] += gx * paso
    p[i * 3 + 1] += gy * paso
    p[i * 3 + 2] += gz * paso
    const g = Math.sqrt(g2)
    normal[0] = gx / g
    normal[1] = gy / g
    normal[2] = gz / g
    return true
  }

  /** El busto forrado, sus costuras de princesa, la cinta de la cintura y el pie. */
  malla(): T.Group {
    const grupo = new T.Group()
    const lino = new T.MeshStandardMaterial({
      color: 0xe6dccb,
      roughness: 0.95,
      map: texturaDeLino(),
      bumpMap: texturaDeLino(),
      bumpScale: 0.6,
    })
    const madera = new T.MeshStandardMaterial({ color: 0x5b3a24, roughness: 0.55 })
    const metal = new T.MeshStandardMaterial({ color: 0x3a3631, roughness: 0.35, metalness: 0.8 })
    const cinta = new T.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.8 })

    const filas = Math.round((Y_CUELLO - Y_BAJO) / PASO_Y) + 1
    const cols = 144
    const pos: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let f = 0; f < filas; f++) {
      const y = Y_BAJO + f * PASO_Y
      for (let c = 0; c <= cols; c++) {
        const t = -Math.PI + (2 * Math.PI * c) / cols
        const r = this.radio(y, t)
        pos.push(r * Math.sin(t), y, r * Math.cos(t))
        uv.push((t * 17) / 2.5, y / 2.5)
        if (f && c) {
          const d = f * (cols + 1) + c
          const a = d - cols - 2
          idx.push(a, a + 1, d, a, d, d - 1)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    coserNormales(g, filas, cols)
    const busto = new T.Mesh(g, lino)
    busto.castShadow = busto.receiveShadow = true
    grupo.add(busto)

    // Tapa del cuello, de madera torneada, y el plato de abajo.
    const rCuello = this.radio(Y_CUELLO, 0) + 0.4
    const tapa = new T.Mesh(new T.CylinderGeometry(rCuello, rCuello, 1.6, 48), madera)
    tapa.position.y = Y_CUELLO + 0.8
    const pomo = new T.Mesh(new T.SphereGeometry(1.3, 24, 16), madera)
    pomo.position.y = Y_CUELLO + 2.4
    const plato = new T.Mesh(new T.CircleGeometry(1, 72), cinta)
    plato.rotation.x = Math.PI / 2
    plato.position.y = Y_BAJO
    plato.scale.set(this.radio(Y_BAJO, Math.PI / 2) - 0.3, this.radio(Y_BAJO, 0) - 0.3, 1)
    grupo.add(tapa, pomo, plato)

    // Costuras de princesa (delante y detrás), centro delantero y la cinta de la cintura.
    const costura = (theta: number, desde: number, hasta: number, grosor: number) => {
      const puntos: T.Vector3[] = []
      for (let y = desde; y <= hasta; y += 1) {
        const r = this.radio(y, theta) + 0.05
        puntos.push(new T.Vector3(r * Math.sin(theta), y, r * Math.cos(theta)))
      }
      const tubo = new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(puntos), puntos.length * 2, grosor, 6),
        cinta,
      )
      grupo.add(tubo)
    }
    for (const t of [0.62, -0.62, Math.PI - 0.55, -Math.PI + 0.55]) costura(t, Y_BAJO, 31, 0.09)
    costura(0, Y_BAJO, 40, 0.07)
    const anillo: T.Vector3[] = []
    for (let i = 0; i <= 96; i++) {
      const t = -Math.PI + (2 * Math.PI * i) / 96
      const r = this.radio(0, t) + 0.12
      anillo.push(new T.Vector3(r * Math.sin(t), 0, r * Math.cos(t)))
    }
    grupo.add(
      new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(anillo, true), 192, 0.25, 6), cinta),
    )

    // El pie: barra, regulador de altura y trípode.
    const barra = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, Y_BAJO - Y_SUELO, 24), metal)
    barra.position.y = (Y_BAJO + Y_SUELO) / 2
    const regulador = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, 5, 24), madera)
    regulador.position.y = Y_BAJO - 18
    grupo.add(barra, regulador)
    for (let i = 0; i < 3; i++) {
      const pata = new T.Mesh(new T.CylinderGeometry(0.9, 1.2, 34, 16), madera)
      const a = (i * 2 * Math.PI) / 3 + Math.PI / 6
      pata.position.set(Math.sin(a) * 15, Y_SUELO + 5, Math.cos(a) * 15)
      pata.rotation.set(Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25)
      pata.castShadow = true
      grupo.add(pata)
    }
    barra.castShadow = regulador.castShadow = tapa.castShadow = true
    return grupo
  }
}

/** Las normales de la primera y la última columna son la misma: sin raya en la espalda. */
export function coserNormales(g: T.BufferGeometry, filas: number, cols: number) {
  const n = g.getAttribute('normal') as T.BufferAttribute
  const a = new T.Vector3()
  const b = new T.Vector3()
  for (let f = 0; f < filas; f++) {
    const i = f * (cols + 1)
    const j = i + cols
    a.fromBufferAttribute(n, i).add(b.fromBufferAttribute(n, j)).normalize()
    n.setXYZ(i, a.x, a.y, a.z)
    n.setXYZ(j, a.x, a.y, a.z)
  }
  n.needsUpdate = true
}

let lino: T.CanvasTexture | null = null
/** El tejido del forro, dibujado: hilos de trama y urdimbre con algo de irregularidad. */
function texturaDeLino() {
  if (lino) return lino
  const lado = 64
  const lienzo = document.createElement('canvas')
  lienzo.width = lienzo.height = lado
  const ctx = lienzo.getContext('2d')!
  const img = ctx.createImageData(lado, lado)
  let semilla = 7
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1
  const fila = Array.from({ length: lado }, () => azar() * 10)
  const col = Array.from({ length: lado }, () => azar() * 10)
  for (let y = 0; y < lado; y++)
    for (let x = 0; x < lado; x++) {
      const hilo = (x + y) % 2 === 0 ? 8 : -8
      const v = 225 + hilo + fila[y] + col[x] + azar() * 6
      const i = (y * lado + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  lino = new T.CanvasTexture(lienzo)
  lino.wrapS = lino.wrapT = T.RepeatWrapping
  return lino
}
