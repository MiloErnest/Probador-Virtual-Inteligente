import { Y_BAJO, Y_CUELLO, radioDelCasco, type Maniqui } from './maniqui'

/**
 * Prendas cortadas como se cortan de verdad: piezas PLANAS (un delantero y
 * una espalda) que se colocan alrededor del maniquí y se cosen por los
 * costados y los hombros. Es como trabajan los programas de patronaje.
 *
 * Una pieza es una función `dentro(u, v)`, positiva dentro y negativa fuera,
 * en cm del patrón: u a lo ancho (0 en el centro), v hacia arriba. Así sirve
 * igual un patrón dibujado con polígonos (la camiseta) que la silueta
 * recortada de una prenda del taller (su máscara).
 *
 * La malla es una cuadrícula: hilo (urdimbre y trama) en sus lados, cizalla
 * en las diagonales, como las prendas de tubo. Los nudos del borde se llevan
 * hasta la línea de corte, y cada nudo guarda su posición en la cuadrícula:
 * delantero y espalda salen de la MISMA cuadrícula, así que la costura une
 * el nudo de una con el mismo nudo de la otra.
 */

export type Plano = {
  /** > 0 dentro de la pieza, < 0 fuera. Continua: el borde es donde vale 0. */
  dentro: (u: number, v: number) => number
  /** u0, v0, u1, v1 en cm. */
  caja: [number, number, number, number]
}

export type MallaPlana = {
  n: number
  u: Float64Array
  v: Float64Array
  /** Posición en la cuadrícula (fila · columnas + columna): la misma en las dos piezas. */
  clave: Int32Array
  caras: number[]
  aristas: { i: number; j: number; l: number; cizalla: boolean }[]
  /** Área de tela de cada nudo, cm². */
  area: Float64Array
  borde: Uint8Array
  /** Normal hacia fuera en el borde, en el plano del patrón. */
  nu: Float64Array
  nv: Float64Array
  h: number
}

/** Corta la pieza en una cuadrícula de paso h (cm). */
export function mallar(plano: Plano, h: number): MallaPlana {
  const [u0, v0, u1, v1] = plano.caja
  const C = Math.ceil((u1 - u0) / h) + 3
  const R = Math.ceil((v1 - v0) / h) + 3
  const pu = (c: number) => u0 - h + c * h
  const pv = (r: number) => v1 + h - r * h
  const N = R * C
  // Distancia con signo al corte, aproximada con el gradiente (exacta en un
  // polígono). Entran también los nudos de fuera muy cerca del corte: luego
  // se llevan a él. Solo con los de dentro, el borde se quedaba hasta una
  // celda por dentro del corte, festoneado, y con huecos en los costados.
  const paso = 0.05 * h
  const gradiente = (u: number, v: number): [number, number] => [
    (plano.dentro(u + paso, v) - plano.dentro(u - paso, v)) / (2 * paso),
    (plano.dentro(u, v + paso) - plano.dentro(u, v - paso)) / (2 * paso),
  ]
  const dentro = new Uint8Array(N)
  for (let r = 0; r < R; r++)
    for (let c = 0; c < C; c++) {
      const f = plano.dentro(pu(c), pv(r))
      if (f > 0) dentro[r * C + c] = 1
      else {
        const [gu, gv] = gradiente(pu(c), pv(r))
        const g = Math.hypot(gu, gv)
        dentro[r * C + c] = g > 1e-6 && f / g > -0.3 * h ? 1 : 0
      }
    }

  // Triángulos en sentido antihorario en (u, v), y las aristas de cada celda.
  const tri: number[] = []
  const aristas = new Map<number, boolean>()
  const arista = (a: number, b: number, cizalla: boolean) => {
    const k = Math.min(a, b) * N + Math.max(a, b)
    if (!aristas.has(k) || !cizalla) aristas.set(k, cizalla)
  }
  for (let r = 0; r < R - 1; r++)
    for (let c = 0; c < C - 1; c++) {
      const a = r * C + c
      const b = a + 1
      const d = a + C
      const e = d + 1
      const dentroDe = [a, d, e, b].filter((i) => dentro[i])
      if (dentroDe.length === 4) {
        if ((r + c) & 1) tri.push(a, d, e, a, e, b)
        else tri.push(a, d, b, b, d, e)
        arista(a, b, false)
        arista(a, d, false)
        arista(b, e, false)
        arista(d, e, false)
        arista(a, e, true)
        arista(b, d, true)
      } else if (dentroDe.length === 3) {
        // La esquina de fuera se corta al bies: ese lado es borde, y es hilo.
        tri.push(...dentroDe)
        arista(dentroDe[0], dentroDe[1], false)
        arista(dentroDe[1], dentroDe[2], false)
        arista(dentroDe[2], dentroDe[0], false)
      }
    }

  const U = new Float64Array(N)
  const V = new Float64Array(N)
  for (let i = 0; i < N; i++) {
    U[i] = pu(i % C)
    V[i] = pv(Math.floor(i / C))
  }

  // Bordes: aristas de un solo triángulo.
  const usos = new Map<number, number>()
  for (let t = 0; t < tri.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = tri[t + k]
      const b = tri[t + ((k + 1) % 3)]
      const key = Math.min(a, b) * N + Math.max(a, b)
      usos.set(key, (usos.get(key) ?? 0) + 1)
    }
  const enBorde = new Uint8Array(N)
  for (const [key, n] of usos)
    if (n === 1) {
      enBorde[Math.floor(key / N)] = 1
      enBorde[key % N] = 1
    }

  // Cada nudo del borde va a la línea de corte, por el camino más corto
  // (Newton sobre `dentro`), como mucho tres cuartos de celda. Antes se movía hacia
  // los vecinos de fuera en la cuadrícula: los que solo tenían fuera un
  // vecino en DIAGONAL se quedaban donde estaban, y un corte inclinado
  // (el escote, el bajo de la manga) salía en dientes de sierra.
  const tope = 0.75 * h
  const nuevoU = Float64Array.from(U)
  const nuevoV = Float64Array.from(V)
  for (let i = 0; i < N; i++) {
    if (!enBorde[i]) continue
    let u = U[i]
    let v = V[i]
    for (let k = 0; k < 4; k++) {
      const f = plano.dentro(u, v)
      const [gu, gv] = gradiente(u, v)
      const g2 = gu * gu + gv * gv
      if (g2 < 1e-12) break
      u -= (f * gu) / g2
      v -= (f * gv) / g2
      const du = u - U[i]
      const dv = v - V[i]
      const largo = Math.hypot(du, dv)
      if (largo > tope) {
        u = U[i] + (du * tope) / largo
        v = V[i] + (dv * tope) / largo
        break
      }
      if (Math.abs(f) < 1e-3 * h) break
    }
    nuevoU[i] = u
    nuevoV[i] = v
  }

  // Fuera los triángulos que el ajuste haya dejado aplastados o del revés.
  const area2 = (a: number, b: number, c: number) =>
    (nuevoU[b] - nuevoU[a]) * (nuevoV[c] - nuevoV[a]) -
    (nuevoU[c] - nuevoU[a]) * (nuevoV[b] - nuevoV[a])
  let caras: number[] = []
  for (let t = 0; t < tri.length; t += 3)
    if (area2(tri[t], tri[t + 1], tri[t + 2]) > 0.1 * h * h) caras.push(...tri.slice(t, t + 3))

  // Una sola pieza: el trozo conexo más grande (una mancha suelta de la máscara, fuera).
  const padre = new Int32Array(N).map((_, i) => i)
  const raiz = (i: number) => {
    let r = i
    while (padre[r] !== r) r = padre[r]
    while (padre[i] !== r) {
      const siguiente = padre[i]
      padre[i] = r
      i = siguiente
    }
    return r
  }
  for (let t = 0; t < caras.length; t += 3) {
    const a = raiz(caras[t])
    padre[raiz(caras[t + 1])] = a
    padre[raiz(caras[t + 2])] = a
  }
  const cuenta = new Map<number, number>()
  for (let t = 0; t < caras.length; t += 3) {
    const g = raiz(caras[t])
    cuenta.set(g, (cuenta.get(g) ?? 0) + 1)
  }
  let mayor = -1
  let mejor = 0
  for (const [g, n] of cuenta)
    if (n > mejor) {
      mejor = n
      mayor = g
    }
  caras = caras.filter((_, k) => raiz(caras[k - (k % 3)]) === mayor)

  // Numeración final.
  const nuevo = new Int32Array(N).fill(-1)
  const orden: number[] = []
  for (const i of caras)
    if (nuevo[i] < 0) {
      nuevo[i] = orden.length
      orden.push(i)
    }
  const n = orden.length
  const malla: MallaPlana = {
    n,
    u: Float64Array.from(orden, (i) => nuevoU[i]),
    v: Float64Array.from(orden, (i) => nuevoV[i]),
    clave: Int32Array.from(orden),
    caras: caras.map((i) => nuevo[i]),
    aristas: [],
    area: new Float64Array(n),
    borde: new Uint8Array(n),
    nu: new Float64Array(n),
    nv: new Float64Array(n),
    h,
  }
  for (const [key, cizalla] of aristas) {
    const a = nuevo[Math.floor(key / N)]
    const b = nuevo[key % N]
    if (a < 0 || b < 0) continue
    const l = Math.hypot(malla.u[a] - malla.u[b], malla.v[a] - malla.v[b])
    malla.aristas.push({ i: a, j: b, l, cizalla })
  }
  const usos2 = new Map<number, number>()
  for (let t = 0; t < malla.caras.length; t += 3) {
    const [a, b, c] = malla.caras.slice(t, t + 3)
    const area =
      0.5 *
      Math.abs(
        (malla.u[b] - malla.u[a]) * (malla.v[c] - malla.v[a]) -
          (malla.u[c] - malla.u[a]) * (malla.v[b] - malla.v[a]),
      )
    for (const i of [a, b, c]) malla.area[i] += area / 3
    for (let k = 0; k < 3; k++) {
      const p = malla.caras[t + k]
      const q = malla.caras[t + ((k + 1) % 3)]
      const key = Math.min(p, q) * n + Math.max(p, q)
      usos2.set(key, (usos2.get(key) ?? 0) + 1)
    }
  }
  for (const [key, k] of usos2)
    if (k === 1) {
      malla.borde[Math.floor(key / n)] = 1
      malla.borde[key % n] = 1
    }
  // La normal del borde: hacia donde `dentro` baja.
  const e = 0.3 * h
  for (let i = 0; i < n; i++) {
    if (!malla.borde[i]) continue
    const u = malla.u[i]
    const v = malla.v[i]
    const gu = plano.dentro(u + e, v) - plano.dentro(u - e, v)
    const gv = plano.dentro(u, v + e) - plano.dentro(u, v - e)
    const g = Math.hypot(gu, gv) || 1
    malla.nu[i] = -gu / g
    malla.nv[i] = -gv / g
  }
  return malla
}

/** Paso de la cuadrícula para que una pieza de esta área tenga unos `nudos`. */
export function pasoPara(plano: Plano, nudos: number) {
  const [u0, v0, u1, v1] = plano.caja
  let dentro = 0
  const M = 60
  for (let a = 0; a < M; a++)
    for (let b = 0; b < M; b++)
      if (plano.dentro(u0 + ((a + 0.5) / M) * (u1 - u0), v0 + ((b + 0.5) / M) * (v1 - v0)) > 0)
        dentro++
  const area = (dentro / (M * M)) * (u1 - u0) * (v1 - v0)
  return Math.min(Math.max(Math.sqrt(area / nudos), 1.2), 3)
}

/** El polígono como pieza: distancia con signo a su contorno. */
export function poligono(puntos: [number, number][]): Plano {
  let u0 = Infinity
  let v0 = Infinity
  let u1 = -Infinity
  let v1 = -Infinity
  for (const [u, v] of puntos) {
    u0 = Math.min(u0, u)
    v0 = Math.min(v0, v)
    u1 = Math.max(u1, u)
    v1 = Math.max(v1, v)
  }
  return {
    caja: [u0, v0, u1, v1],
    dentro: (u, v) => {
      let d = Infinity
      let cruza = false
      for (let k = 0; k < puntos.length; k++) {
        const [au, av] = puntos[k]
        const [bu, bv] = puntos[(k + 1) % puntos.length]
        const eu = bu - au
        const ev = bv - av
        const t = Math.min(Math.max(((u - au) * eu + (v - av) * ev) / (eu * eu + ev * ev), 0), 1)
        d = Math.min(d, Math.hypot(u - au - t * eu, v - av - t * ev))
        if (av > v !== bv > v && u < au + ((v - av) / (bv - av)) * eu) cruza = !cruza
      }
      return cruza ? d : -d
    },
  }
}

/**
 * Coloca una pieza alrededor del maniquí: lo que cabe en su mitad (delantera
 * o trasera) va pegado a ella, a `holgura` cm, siguiendo su contorno con la
 * misma longitud de arco que en el patrón. Lo que sobra a los lados sale
 * recto hacia fuera, plano: mangas, el vuelo de una falda, la holgura de una
 * camiseta en la cintura. Delantero y espalda se encuentran ahí, a 7 mm.
 */
export class Colocacion {
  private tablas = new Map<number, { s: Float64Array; x: Float64Array; z: Float64Array }>()
  constructor(
    private m: Maniqui,
    private holgura: number,
  ) {}

  private tabla(y: number, lado: number) {
    const clave = Math.round(Math.min(Math.max(y, Y_BAJO), Y_CUELLO)) * 2 + (lado > 0 ? 1 : 0)
    let t = this.tablas.get(clave)
    if (!t) {
      const sec = this.m.seccion(Math.floor(clave / 2), 180)
      const K = 64
      const s = new Float64Array(K + 1)
      const x = new Float64Array(K + 1)
      const z = new Float64Array(K + 1)
      for (let k = 0; k <= K; k++) {
        const phi = (k / K) * (Math.PI / 2)
        const theta = lado > 0 ? phi : Math.PI - phi
        const r = radioDelCasco(sec, theta) + this.holgura
        x[k] = r * Math.sin(theta)
        z[k] = r * Math.cos(theta)
        if (k) s[k] = s[k - 1] + Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1])
      }
      t = { s, x, z }
      this.tablas.set(clave, t)
    }
    return t
  }

  /** Media anchura (al costado) y media profundidad (al centro) del casco con holgura, cm. */
  semiejes(y: number): [number, number] {
    const t = this.tabla(y, 1)
    return [t.x[t.x.length - 1], t.z[0]]
  }

  /** Media vuelta (del centro al costado) a esa altura, en cm. */
  mitad(y: number, lado = 1) {
    const t = this.tabla(y, lado)
    return t.s[t.s.length - 1]
  }

  /**
   * Dónde va el punto (u, y) de la pieza. Lo que no cabe en la media vuelta
   * sale como un ala plana hacia el costado: así cuelga una manga.
   *
   * `ancho` es la media anchura de la tira central de la pieza a esa altura
   * (la que pasa por u = 0), si el punto es de ella. Por debajo de la axila,
   * lo que esa tira tiene de más no es una manga: es vuelo, y se reparte
   * alrededor del cuerpo, como una campana. Como alas, el vuelo de una falda
   * ancha caía en dos columnas arrugadas a los lados.
   */
  punto(u: number, y: number, lado: number, ancho?: number): [number, number, number] {
    const t = this.tabla(y, lado)
    const K = t.s.length - 1
    const signo = u < 0 ? -1 : 1
    const a = Math.abs(u)
    // Cuánto se separa del casco: la media vuelta crece d·π/2.
    const d =
      ancho === undefined
        ? 0
        : (suave((Y_AXILA - y) / 10) * Math.max(0, ancho - t.s[K])) / (Math.PI / 2)
    const fin = t.s[K] + (d * Math.PI) / 2
    if (a >= fin) {
      const sobra = a - fin
      // En el costado el casco mira hacia fuera: separarse d es sumarlo a x.
      return [signo * (t.x[K] + d + sobra), y, t.z[K] + lado * 0.35 * Math.min(1, sobra / 1.5)]
    }
    let k = 0
    const arco = (j: number) => t.s[j] + (d * j * Math.PI) / (2 * K)
    while (k < K - 1 && arco(k + 1) < a) k++
    const f = (a - arco(k)) / (arco(k + 1) - arco(k) || 1)
    const x = t.x[k] + (t.x[k + 1] - t.x[k]) * f
    const z = t.z[k] + (t.z[k + 1] - t.z[k]) * f
    const r = Math.hypot(x, z) || 1
    return [(signo * x * (r + d)) / r, y, (z * (r + d)) / r]
  }
}

/** Altura (cm) por debajo de la cual el ancho de más de la tira central es vuelo, no manga. */
export const Y_AXILA = 15
const suave = (t: number) => {
  const c = Math.min(Math.max(t, 0), 1)
  return c * c * (3 - 2 * c)
}

/**
 * La media anchura de la tira central de la pieza a la altura v, hacia el
 * lado de u, si (u, v) es de ella. La tira central es la que pasa por u = 0:
 * una manga que cuelga separada del cuerpo no es de ella.
 */
/** Un cuarto del perímetro de una elipse de semiejes a y b (Ramanujan). */
export function cuartoDeElipse(a: number, b: number) {
  return (Math.PI / 4) * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))
}

export function anchoCentral(plano: Plano) {
  const guardado = new Map<number, number>()
  return (u: number, v: number): number | undefined => {
    const signo = u < 0 ? -1 : 1
    const clave = Math.round(v * 4) * 2 + (signo > 0 ? 1 : 0)
    let ancho = guardado.get(clave)
    if (ancho === undefined) {
      ancho = 0
      const vv = Math.round(v * 4) / 4
      if (plano.dentro(0, vv) > 0) {
        while (ancho < 300 && plano.dentro(signo * (ancho + 0.25), vv) > 0) ancho += 0.25
      }
      guardado.set(clave, ancho)
    }
    return ancho > 0 && Math.abs(u) <= ancho + 1.5 ? ancho : undefined
  }
}

export type Clase = 'costura' | 'abierto' | 'alfiler'

/**
 * Qué es cada nudo del borde, mirando hacia dónde da (su normal) y si está
 * pegado al cuerpo o fuera de él (un «ala»: manga, vuelo):
 *
 * - Mira arriba, sobre el cuerpo: escote, o el borde de un palabra de honor,
 *   o la cintura de una falda. Abierto, y prendido con alfileres.
 * - Mira arriba, en un ala: hombro o parte de arriba de la manga. Costura.
 * - Mira abajo: bajo o puño, abierto. Salvo en un ala si mira además hacia
 *   dentro: es la costura de debajo de la manga.
 * - Mira a un lado: costado. Costura.
 */
export function clasificar(nu: number, nv: number, u: number, ala: boolean): Clase {
  if (nv > 0.45) return ala ? 'costura' : 'alfiler'
  if (nv < -0.45) return ala && nu * Math.sign(u) < -0.2 ? 'costura' : 'abierto'
  return 'costura'
}
