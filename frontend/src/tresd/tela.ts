import type { Fabric } from '@/types'
import type { Maniqui } from './maniqui'

/**
 * La tela como una malla de partículas con su masa real, simulada con XPBD
 * (Macklin, Müller y Chentanez, 2016) en «pasos pequeños» (Macklin et al.,
 * 2019): muchos subpasos con una sola pasada de restricciones cada uno.
 *
 * Todo en unidades del SI: metros, kilos, segundos. La rigidez no es un
 * número elegido a ojo: sale de la ficha de la tela.
 *
 * - Masa de cada partícula = gramaje × el área de tela que representa.
 * - Flexión: B = W · c³ (Peirce, 1930), con W el peso por área de la tela de
 *   referencia y c su longitud de flexión. Es la misma tabla que usa el
 *   backend (`app/tresd/caida.py`). El modelo es la flexión isométrica de
 *   Bergou, Wardetzky, Harmon, Zorin y Grinspun (2006), y después se calibra
 *   con el ensayo de voladizo (`calibrar`).
 * - Estiramiento: casi inextensible en un tejido plano; un punto cede.
 *
 * Lo que NO hace: choque de la tela consigo misma. Se probó un choque
 * aproximado entre partículas y no cambió nada medible (una falda de medio
 * vuelo forma igual sus pliegues: 10 en seda, 5 en denim) y duplicaba el
 * coste por cuadro, así que no está.
 */

export const GRAVEDAD = 9.81
export const SUBPASOS = 8
/**
 * Pasadas de restricciones por subpaso: una de ida y otra de vuelta.
 *
 * Con una sola pasada, siempre en el mismo orden, la tela no llegaba a
 * pararse: Gauss-Seidel deja un sesgo que depende del orden cuando las
 * restricciones chocan entre sí, y ese sesgo se acumula. Medido el
 * 06/12/2026: la falda de denim seguía moviéndose 3 mm por cuadro a los
 * 30 s (los pliegues del bajo «rodaban»), y los vestidos de seda y de denim
 * tampoco paraban. Alternar el orden de un subpaso al siguiente la calmaba,
 * pero hacía estallar la seda: el residuo, grande con una pasada, cambiaba
 * de signo cada subpaso y se volvía velocidad. Ida y vuelta en el mismo
 * subpaso: las doce combinaciones de prenda y tela se paran en 2,4–5,6 s, y
 * los pliegues son los mismos (falda: 10 en seda, 5 en denim).
 */
const PASADAS = 2

/** Gramaje (g/m²) y longitud de flexión (cm) de referencia. La misma tabla que `caida.py`. */
const REFERENCIAS: [string, number, number][] = [
  ['seda', 90, 0.9],
  ['denim', 400, 4.0],
  ['lona', 400, 4.0],
  ['lino', 190, 2.5],
  ['lana', 320, 1.8],
  ['algodón', 120, 2.0],
]
// Solo el tejido: «2 % elastano» lo lleva también un denim, que es plano.
const PUNTO = /\b(punto|jersey|knit)\b/

export type Fisica = {
  /** kg/m² */
  densidad: number
  /** N·m (rigidez a la flexión) */
  flexion: number
  /** N/m (rigidez a la tracción por unidad de ancho) */
  traccion: number
  /** N/m (rigidez a la cizalla: cuánto se resiste a deformarse en rombo) */
  cizalla: number
  /** Qué fila de la tabla de referencias se tomó. */
  referencia: string
  gramaje: number
  longitudFlexionCm: number
  punto: boolean
  /** Lo que se multiplicó B al calibrar (1 sin calibrar). */
  multiplicador?: number
}

export function fisicaDe(tela: Pick<Fabric, 'name' | 'composition' | 'weight_gsm'>): Fisica {
  const ficha = `${tela.name} ${tela.composition ?? ''}`.toLocaleLowerCase('es')
  const [referencia, gramajeRef, c] =
    REFERENCIAS.find(([k]) => ficha.includes(k)) ?? REFERENCIAS[REFERENCIAS.length - 1]
  const gramaje = tela.weight_gsm && tela.weight_gsm > 0 ? tela.weight_gsm : gramajeRef
  const punto = PUNTO.test(ficha)
  return {
    densidad: gramaje / 1000,
    flexion: (gramajeRef / 1000) * GRAVEDAD * (c / 100) ** 3,
    traccion: punto ? 250 : 3000,
    // La de un tejido real ronda los 30 N/m por radián (KES), pero con las
    // dos diagonales de cada cuadro así de rígidas el solver se vuelve
    // inestable: medido en caída libre, sin nada que deforme la prenda, un
    // ruido de 1e-7 m crecía hasta 5 cm en 48 subpasos. Con 3, nada.
    cizalla: punto ? 1 : 3,
    referencia,
    gramaje,
    longitudFlexionCm: c,
    punto,
  }
}

/**
 * La flexión isométrica de Bergou et al. (2006), por cada arista con dos
 * triángulos: e = Σ Kₘ·xₘ sobre sus cuatro vértices, con Kₘ de las
 * cotangentes de la malla en reposo, y energía ½·B·3‖e‖²/(A₀ + A₁).
 *
 * Se eligió tras medir otras dos, y por qué importa: e es cero en CUALQUIER
 * configuración plana. La tela se corta plana y una fila de una falda de
 * vuelo es un arco ya en el patrón; con la flecha de tres puntos esa
 * curvatura del plano contaba como flexión, se peleaba con el estiramiento
 * y la tela no paraba de temblar (un denim, de 1 a 15 cm por cuadro en el
 * ensayo de caída). Las cotangentes solo dependen de los ángulos, que una
 * colocación sin estirar conserva: calcularlas sobre la prenda ya colocada
 * es calcularlas sobre su patrón. Y es lineal: el gradiente no cambia nunca.
 */
function flexionIsometrica(x: Float32Array, caras: Int32Array) {
  const aristas = new Map<string, number[]>()
  for (let t = 0; t < caras.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = caras[t + k]
      const b = caras[t + ((k + 1) % 3)]
      const o = caras[t + ((k + 2) % 3)]
      const clave = a < b ? `${a},${b}` : `${b},${a}`
      const lista = aristas.get(clave)
      if (lista) lista.push(o)
      else aristas.set(clave, [Math.min(a, b), Math.max(a, b), o])
    }
  const p = (i: number) => [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]]
  const resta = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
  const cruz = (a: number[], b: number[]) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
  const norma = (a: number[]) => Math.hypot(a[0], a[1], a[2])
  const cot = (a: number[], b: number[]) =>
    (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / Math.max(norma(cruz(a, b)), 1e-12)
  const indices: number[] = []
  const pesos: number[] = []
  const areas: number[] = []
  for (const v of aristas.values()) {
    if (v.length !== 4) continue
    const [i0, i1, i2, i3] = v
    const x0 = p(i0)
    const e0 = resta(p(i1), x0)
    const e1 = resta(p(i2), x0)
    const e2 = resta(p(i3), x0)
    const e3 = resta(p(i2), p(i1))
    const e4 = resta(p(i3), p(i1))
    const menosE0 = [-e0[0], -e0[1], -e0[2]]
    const c01 = cot(e0, e1)
    const c02 = cot(e0, e2)
    const c03 = cot(menosE0, e3)
    const c04 = cot(menosE0, e4)
    const area = 0.5 * norma(cruz(e0, e1)) + 0.5 * norma(cruz(e0, e2))
    if (area < 1e-12) continue
    indices.push(i0, i1, i2, i3)
    pesos.push(c03 + c04, c01 + c02, -c01 - c03, -c02 - c04)
    areas.push(area)
  }
  return { indices, pesos, areas }
}

export class Tela {
  readonly n: number
  readonly x: Float32Array
  readonly previa: Float32Array
  readonly v: Float32Array
  readonly invMasa: Float32Array
  /** Grosor para el choque con el maniquí, por partícula (m). */
  readonly grosor: Float32Array
  /** Área de tela de cada partícula (m²), para la fuerza del aire. */
  readonly area: Float32Array
  /** Triángulos, en índices de partícula. */
  readonly caras: Int32Array
  /** Normales por partícula, del final del último paso (viento y dibujo). */
  readonly normal: Float32Array
  /** Distancia: i, j, longitud de reposo, elasticidad. */
  private dist: { i: Int32Array; j: Int32Array; l: Float32Array; a: Float32Array }
  /** Flexión: cuatro vértices y cuatro pesos por arista, y su elasticidad. */
  private flex: { i: Int32Array; k: Float32Array; a: Float32Array }
  /** Costuras a un punto interpolado de otra pieza: s se une a Σ wₘ·xₘ. */
  private costuras: { s: number; m: number[]; w: number[] }[] = []

  maniqui: Maniqui | null = null
  /** Radio de la barra del pie (m) y altura a la que empieza. */
  barra = { radio: 0.011, techo: -0.3 }
  suelo = -1.18
  /** Disco de apoyo del ensayo de caída: radio (m), a y = 0. */
  disco = 0
  /** Velocidad del viento (m/s); 0, sin viento. */
  viento = 0
  /**
   * De dónde sopla, en radianes alrededor del eje vertical: 0 de frente (hacia
   * atrás del maniquí), π/2 desde su derecha... `null`: va cambiando, un
   * remolino lento.
   */
  vientoDesde: number | null = 0
  private reloj = 0
  amortiguamiento = 3
  friccion = 0.35

  constructor(
    posiciones: number[],
    masas: number[],
    grosores: number[],
    area: number[],
    distancias: [number, number, number, number][],
    caras: ArrayLike<number>,
    flexion: number,
    /** Dónde está cada partícula con la tela en reposo (el patrón); si falta, `posiciones`. */
    reposo?: number[],
  ) {
    this.n = masas.length
    this.x = Float32Array.from(posiciones)
    this.previa = Float32Array.from(posiciones)
    this.v = new Float32Array(this.n * 3)
    this.normal = new Float32Array(this.n * 3)
    this.area = Float32Array.from(area)
    this.invMasa = Float32Array.from(masas, (m) => (m > 0 ? 1 / m : 0))
    this.grosor = Float32Array.from(grosores)
    this.caras = Int32Array.from(caras)
    this.dist = {
      i: Int32Array.from(distancias, (d) => d[0]),
      j: Int32Array.from(distancias, (d) => d[1]),
      l: Float32Array.from(distancias, (d) => d[2]),
      a: Float32Array.from(distancias, (d) => d[3]),
    }
    const { indices, pesos, areas } = flexionIsometrica(
      reposo ? Float32Array.from(reposo) : this.x,
      this.caras,
    )
    // E = ½·B·3‖e‖²/(A₀+A₁) = ‖e‖²/(2α)  ⇒  α = (A₀+A₁)/(3·B)
    this.flex = {
      i: Int32Array.from(indices),
      k: Float32Array.from(pesos),
      a: Float32Array.from(areas, (a) => a / (3 * flexion)),
    }
    this.normales()
  }

  coser(s: number, m: number[], w: number[]) {
    this.costuras.push({ s, m, w })
  }

  /** Normal de cada partícula: la suma de las de sus triángulos (ponderadas por su área). */
  normales() {
    const { x, caras } = this
    const n = this.normal
    n.fill(0)
    for (let t = 0; t < caras.length; t += 3) {
      const a = caras[t] * 3
      const b = caras[t + 1] * 3
      const c = caras[t + 2] * 3
      const ux = x[b] - x[a]
      const uy = x[b + 1] - x[a + 1]
      const uz = x[b + 2] - x[a + 2]
      const vx = x[c] - x[a]
      const vy = x[c + 1] - x[a + 1]
      const vz = x[c + 2] - x[a + 2]
      const nx = uy * vz - uz * vy
      const ny = uz * vx - ux * vz
      const nz = ux * vy - uy * vx
      n[a] += nx
      n[a + 1] += ny
      n[a + 2] += nz
      n[b] += nx
      n[b + 1] += ny
      n[b + 2] += nz
      n[c] += nx
      n[c + 1] += ny
      n[c + 2] += nz
    }
    for (let i = 0; i < n.length; i += 3) {
      const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
      n[i] /= l
      n[i + 1] /= l
      n[i + 2] /= l
    }
  }

  /** Avanza dt segundos en `sub` subpasos. Devuelve cuánto se movió lo que más (m). */
  paso(dt: number, sub = SUBPASOS) {
    const h = dt / sub
    const h2 = h * h
    const { x, previa, v, invMasa, n } = this
    const d = this.dist
    const f = this.flex
    const amort = Math.max(0, 1 - this.amortiguamiento * h)
    const normal = new Float32Array(3)
    const inicio = Float32Array.from(x)
    for (let s = 0; s < sub; s++) {
      this.reloj += h
      // Ráfagas: el viento sube y baja, titubea de dirección y levanta un poco.
      const rafaga =
        this.viento * (0.65 + 0.35 * Math.sin(this.reloj * 2.3) * Math.sin(this.reloj * 0.7 + 1))
      const desde = (this.vientoDesde ?? this.reloj * 0.6) + 0.3 * Math.sin(this.reloj * 0.5)
      // Sopla HACIA el lado contrario del que viene.
      const vx = -rafaga * Math.sin(desde)
      const vy = 0.12 * rafaga
      const vz = -rafaga * Math.cos(desde)
      for (let i = 0; i < n; i++) {
        if (invMasa[i] === 0) continue
        const b = i * 3
        let ax = 0
        let ay = -GRAVEDAD
        let az = 0
        if (this.viento > 0) {
          // Presión del aire sobre la cara: ½·ρ·Cd·|vₙ|·vₙ·área / masa, con ρ·Cd ≈ 1,2.
          const nx = this.normal[b]
          const ny = this.normal[b + 1]
          const nz = this.normal[b + 2]
          const vn = (vx - v[b]) * nx + (vy - v[b + 1]) * ny + (vz - v[b + 2]) * nz
          const fuerza = 0.6 * Math.abs(vn) * vn * this.area[i] * invMasa[i]
          ax += fuerza * nx
          ay += fuerza * ny
          az += fuerza * nz
        }
        v[b] = (v[b] + ax * h) * amort
        v[b + 1] = (v[b + 1] + ay * h) * amort
        v[b + 2] = (v[b + 2] + az * h) * amort
        previa[b] = x[b]
        previa[b + 1] = x[b + 1]
        previa[b + 2] = x[b + 2]
        x[b] += v[b] * h
        x[b + 1] += v[b + 1] * h
        x[b + 2] += v[b + 2] * h
      }
      // Choques: maniquí, barra, disco del ensayo y suelo; con rozamiento.
      // ANTES de las restricciones, para que la tela tenga la última palabra.
      for (let i = 0; i < n; i++) {
        if (invMasa[i] === 0) continue
        const b = i * 3
        let toca = false
        if (this.maniqui && this.maniqui.empujar(x, i, this.grosor[i], normal)) toca = true
        else if (x[b + 1] < this.barra.techo) {
          const r = Math.hypot(x[b], x[b + 2])
          const minimo = this.barra.radio + this.grosor[i]
          if (r < minimo && r > 1e-6) {
            x[b] *= minimo / r
            x[b + 2] *= minimo / r
            normal[0] = x[b] / minimo
            normal[1] = 0
            normal[2] = x[b + 2] / minimo
            toca = true
          }
        }
        if (this.disco > 0) {
          // El soporte es un disco de 1 cm de grueso: se sale por arriba o por
          // el canto, por donde menos haya que mover.
          const r = Math.hypot(x[b], x[b + 2])
          const g = this.grosor[i]
          if (r < this.disco + g && x[b + 1] < g && x[b + 1] > -0.01 - g) {
            if (g - x[b + 1] <= this.disco + g - r || r < 1e-6) {
              x[b + 1] = g
              normal[0] = normal[2] = 0
              normal[1] = 1
            } else {
              const fuera = (this.disco + g) / r
              x[b] *= fuera
              x[b + 2] *= fuera
              normal[0] = x[b] / (this.disco + g)
              normal[1] = 0
              normal[2] = x[b + 2] / (this.disco + g)
            }
            toca = true
          }
        }
        if (x[b + 1] < this.suelo + this.grosor[i]) {
          x[b + 1] = this.suelo + this.grosor[i]
          normal[0] = normal[2] = 0
          normal[1] = 1
          toca = true
        }
        if (toca) {
          // Rozamiento: frena la parte TANGENTE del desplazamiento de este subpaso.
          const dx = x[b] - previa[b]
          const dy = x[b + 1] - previa[b + 1]
          const dz = x[b + 2] - previa[b + 2]
          const dn = dx * normal[0] + dy * normal[1] + dz * normal[2]
          x[b] -= (dx - dn * normal[0]) * this.friccion
          x[b + 1] -= (dy - dn * normal[1]) * this.friccion
          x[b + 2] -= (dz - dn * normal[2]) * this.friccion
        }
      }
      for (let pasada = 0; pasada < PASADAS; pasada++) {
        const atras = pasada & 1
        // Flexión: e = Σ Kₘ·xₘ = 0 con elasticidad; lineal, sin normales.
        const nf = f.a.length
        for (let r = 0; r < nf; r++) {
          const c = atras ? nf - 1 - r : r
          const q = c * 4
          let w = 0
          let ex = 0
          let ey = 0
          let ez = 0
          for (let m = 0; m < 4; m++) {
            const i = f.i[q + m]
            const k = f.k[q + m]
            w += k * k * invMasa[i]
            ex += k * x[i * 3]
            ey += k * x[i * 3 + 1]
            ez += k * x[i * 3 + 2]
          }
          if (w === 0) continue
          const lambda = -1 / (w + f.a[c] / h2)
          for (let m = 0; m < 4; m++) {
            const i = f.i[q + m]
            const s2 = invMasa[i] * f.k[q + m] * lambda
            x[i * 3] += s2 * ex
            x[i * 3 + 1] += s2 * ey
            x[i * 3 + 2] += s2 * ez
          }
        }
        // Distancias (estiramiento y cizalla).
        const nd = d.l.length
        for (let r = 0; r < nd; r++) {
          const c = atras ? nd - 1 - r : r
          const i = d.i[c] * 3
          const j = d.j[c] * 3
          const wi = invMasa[d.i[c]]
          const wj = invMasa[d.j[c]]
          const w = wi + wj
          if (w === 0) continue
          const dx = x[i] - x[j]
          const dy = x[i + 1] - x[j + 1]
          const dz = x[i + 2] - x[j + 2]
          const len = Math.sqrt(dx * dx + dy * dy + dz * dz)
          if (len < 1e-9) continue
          const lambda = -(len - d.l[c]) / (w + d.a[c] / h2) / len
          x[i] += wi * lambda * dx
          x[i + 1] += wi * lambda * dy
          x[i + 2] += wi * lambda * dz
          x[j] -= wj * lambda * dx
          x[j + 1] -= wj * lambda * dy
          x[j + 2] -= wj * lambda * dz
        }
      }
      // Costuras: la partícula s va al punto interpolado de la otra pieza.
      for (const { s: p, m, w } of this.costuras) {
        const b = p * 3
        let tx = 0
        let ty = 0
        let tz = 0
        let suma = invMasa[p]
        for (let q = 0; q < m.length; q++) {
          tx += w[q] * x[m[q] * 3]
          ty += w[q] * x[m[q] * 3 + 1]
          tz += w[q] * x[m[q] * 3 + 2]
          suma += w[q] * w[q] * invMasa[m[q]]
        }
        if (suma === 0) continue
        const ex = x[b] - tx
        const ey = x[b + 1] - ty
        const ez = x[b + 2] - tz
        const ws = invMasa[p] / suma
        x[b] -= ws * ex
        x[b + 1] -= ws * ey
        x[b + 2] -= ws * ez
        for (let q = 0; q < m.length; q++) {
          const wq = (w[q] * invMasa[m[q]]) / suma
          x[m[q] * 3] += wq * ex
          x[m[q] * 3 + 1] += wq * ey
          x[m[q] * 3 + 2] += wq * ez
        }
      }
      for (let i = 0; i < n * 3; i++) v[i] = (x[i] - previa[i]) / h
    }
    this.normales()
    let maximo = 0
    for (let i = 0; i < n * 3; i += 3)
      maximo = Math.max(
        maximo,
        Math.abs(x[i] - inicio[i]) +
          Math.abs(x[i + 1] - inicio[i + 1]) +
          Math.abs(x[i + 2] - inicio[i + 2]),
      )
    return maximo
  }
}

/** Ángulo (grados) de la cuerda de un voladizo de largo l, según Peirce: (l/c)³ = 8·tan θ / cos(θ/2). */
export function anguloDePeirce(l: number, c: number) {
  let bajo = 0
  let alto = Math.PI / 2 - 1e-6
  for (let k = 0; k < 50; k++) {
    const m = (bajo + alto) / 2
    if ((8 * Math.tan(m)) / Math.cos(m / 2) < (l / c) ** 3) bajo = m
    else alto = m
  }
  return (bajo * 180) / Math.PI
}

/**
 * El voladizo virtual: una cinta de 3 cm de ancho con la malla de separación
 * L (m), pinzada por un extremo y con la MISMA física que la prenda.
 * Devuelve el ángulo de la cuerda, en grados.
 */
export function voladizo(fisica: Fisica, L: number, largo: number) {
  const n = Math.round(largo / L) + 3
  const lados = 4
  const ancho = 0.03
  const paso = ancho / (lados - 1)
  const pos: number[] = []
  const masas: number[] = []
  const area: number[] = []
  for (let i = 0; i < n; i++)
    for (let j = 0; j < lados; j++) {
      pos.push((i - 2) * L, 0, j * paso)
      const borde = (i === n - 1 ? 0.5 : 1) * (j === 0 || j === lados - 1 ? 0.5 : 1)
      masas.push(i < 3 ? 0 : fisica.densidad * L * paso * borde)
      area.push(L * paso * borde)
    }
  const id = (i: number, j: number) => i * lados + j
  const dist: [number, number, number, number][] = []
  const caras: number[] = []
  const diagonal = Math.hypot(L, paso)
  for (let i = 0; i < n; i++)
    for (let j = 0; j < lados; j++) {
      if (j < lados - 1) dist.push([id(i, j), id(i, j + 1), paso, paso / (fisica.traccion * L)])
      if (i < n - 1) dist.push([id(i, j), id(i + 1, j), L, L / (fisica.traccion * paso)])
      if (i < n - 1 && j < lados - 1) {
        dist.push([id(i, j), id(i + 1, j + 1), diagonal, diagonal / (fisica.cizalla * L)])
        dist.push([id(i, j + 1), id(i + 1, j), diagonal, diagonal / (fisica.cizalla * L)])
        caras.push(
          id(i, j),
          id(i + 1, j),
          id(i, j + 1),
          id(i, j + 1),
          id(i + 1, j),
          id(i + 1, j + 1),
        )
      }
    }
  const t = new Tela(
    pos,
    masas,
    pos.map(() => 0),
    area,
    dist,
    caras,
    fisica.flexion,
  )
  t.suelo = -10
  for (let k = 0; k < 600; k++) t.paso(1 / 60)
  const b = id(n - 1, 1) * 3
  return (Math.atan2(-t.x[b + 1], t.x[b]) * 180) / Math.PI
}

const calibradas = new Map<string, number>()

/**
 * Cuánto hay que multiplicar B para que la tela virtual pase SU ensayo.
 *
 * Con un subpaso de 1/480 s y una sola pasada por restricción, el solver
 * transmite mal el momento a lo largo de la tela y la deja más blanda de lo
 * que dice B. La longitud de flexión se DEFINE por el ensayo de voladizo
 * (ASTM D1388), así que se hace ese ensayo con la malla de la prenda y se
 * ajusta B hasta que el ángulo coincide con el de Peirce. Es una búsqueda
 * por bisección; con la misma ficha y la misma malla da siempre lo mismo.
 */
export function calibrar(fisica: Fisica, L: number): Fisica {
  const c = (fisica.flexion / (fisica.densidad * GRAVEDAD)) ** (1 / 3)
  const largo = Math.max(2 * c, 6 * L)
  const clave = `${fisica.flexion}|${fisica.densidad}|${fisica.traccion}|${L}`
  let m = calibradas.get(clave)
  if (m === undefined) {
    const objetivo = anguloDePeirce(largo, c)
    let bajo = Math.log(0.2)
    let alto = Math.log(200)
    for (let k = 0; k < 14; k++) {
      const medio = (bajo + alto) / 2
      // Más rigidez, menos caída.
      if (voladizo({ ...fisica, flexion: fisica.flexion * Math.exp(medio) }, L, largo) > objetivo)
        bajo = medio
      else alto = medio
    }
    m = Math.exp((bajo + alto) / 2)
    calibradas.set(clave, m)
  }
  return { ...fisica, flexion: fisica.flexion * m, multiplicador: m }
}
