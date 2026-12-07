import * as T from 'three'
import type { Caida } from '@/services/endpoints'
import { Maniqui, Y_PECHO, radioDelCasco } from './maniqui'
import { Tela, calibrar, type Fisica } from './tela'

/**
 * Las prendas como piezas de tela: una malla de partículas con su patrón.
 *
 * Cada pieza se coloca alrededor del maniquí y de ESA colocación salen las
 * longitudes de reposo: la tela no está estirada al empezar. Lo que la
 * física decide es la caída: los pliegues, el vuelo de la falda, la manga
 * vacía que cuelga junto al costado.
 *
 * Coordenadas de construcción en cm (como el maniquí); la física, en metros.
 * Las UV, en cm del patrón: el mosaico se estampa a su tamaño real.
 */

export const prendas = ['camiseta', 'falda', 'vestido'] as const
export type Prenda = (typeof prendas)[number]
/** Contorno de pecho de cada talla, en cm. La M es la del maniquí. */
export const tallas = { S: 88.9, M: 93.98, L: 101.6 }
export type Talla = keyof typeof tallas

type V3 = [number, number, number]
const COLUMNAS = 80

let pechoBase = 0
export function maniquiDeTalla(talla: Talla) {
  pechoBase ||= new Maniqui(1).contorno(Y_PECHO)
  return new Maniqui(tallas[talla] / pechoBase)
}

/** Ruido determinista: el mismo pliegue cada vez que se abre la misma prenda. */
function azar(semilla: number) {
  let s = semilla
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1
}

const resta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const largo = (a: V3) => Math.hypot(a[0], a[1], a[2])
const dist = (a: V3, b: V3) => largo(resta(a, b))

type Tubo = {
  /** Índice de partícula por fila y columna. */
  p: number[][]
  /** Arco desde el centro delantero, por fila y columna de dibujo (C + 1). */
  arco: number[][]
  /** Primer vértice de dibujo de la pieza. */
  base: number
}

/** Reúne partículas, restricciones y la malla que se dibuja. */
class Patron {
  pos: number[] = []
  grosor: number[] = []
  fija: boolean[] = []
  area: number[] = []
  dist: { i: number; j: number; l: number; ancho: number; cizalla: boolean }[] = []
  costuras: { s: number; m: number[]; w: number[] }[] = []
  vertice: number[] = []
  uv: number[] = []
  caras: number[] = []

  punto(i: number): V3 {
    return [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]]
  }

  /**
   * Un tubo cerrado: filas de arriba abajo, columnas alrededor.
   * `uvDe` recibe la fila, el arco desde el centro delantero (cm), lo bajado
   * por la pieza (cm) y el punto, y da las coordenadas del patrón.
   */
  tubo(
    filas: V3[][],
    grosor: number,
    uvDe: (f: number, arco: number, bajada: number, p: V3) => [number, number],
    fija: (f: number) => boolean = () => false,
  ): Tubo {
    const R = filas.length
    const C = filas[0].length
    const p = filas.map((fila, f) =>
      fila.map((q) => {
        this.pos.push(...q)
        this.grosor.push(grosor)
        this.fija.push(fija(f))
        this.area.push(0)
        return this.pos.length / 3 - 1
      }),
    )
    // Lo bajado por la pieza, columna a columna, y su media por fila.
    const bajada = filas.map(() => new Array<number>(C).fill(0))
    for (let f = 1; f < R; f++)
      for (let c = 0; c < C; c++)
        bajada[f][c] = bajada[f - 1][c] + dist(filas[f][c], filas[f - 1][c])
    const media = bajada.map((b) => b.reduce((a, x) => a + x, 0) / C)
    // El arco desde el centro delantero, con la columna C repetida para cerrar la costura.
    const centro = C / 2
    const arco = filas.map((fila) => {
      const a = new Array<number>(C + 1).fill(0)
      for (let c = centro + 1; c <= C; c++) a[c] = a[c - 1] + dist(fila[c % C], fila[c - 1])
      for (let c = centro - 1; c >= 0; c--) a[c] = a[c + 1] - dist(fila[c + 1], fila[c])
      return a
    })
    const base = this.vertice.length
    for (let f = 0; f < R; f++)
      for (let c = 0; c <= C; c++) {
        this.vertice.push(p[f][c % C])
        this.uv.push(...uvDe(f, arco[f][c], media[f], filas[f][c % C]))
        if (f && c) {
          const d = base + f * (C + 1) + c
          const a = d - C - 2
          this.caras.push(a, d, a + 1, a, d - 1, d)
        }
      }
    // Área de cada partícula: un cuarto de cada cuadrilátero que toca.
    for (let f = 1; f < R; f++)
      for (let c = 0; c < C; c++) {
        const q = [p[f - 1][c], p[f - 1][(c + 1) % C], p[f][(c + 1) % C], p[f][c]]
        const d1 = resta(this.punto(q[2]), this.punto(q[0]))
        const d2 = resta(this.punto(q[3]), this.punto(q[1]))
        const a =
          0.5 *
          largo([
            d1[1] * d2[2] - d1[2] * d2[1],
            d1[2] * d2[0] - d1[0] * d2[2],
            d1[0] * d2[1] - d1[1] * d2[0],
          ])
        for (const i of q) this.area[i] += a / 4
      }
    const separacionVertical = (f: number, c: number) => {
      const arriba = f > 0 ? dist(filas[f][c], filas[f - 1][c]) : 0
      const abajo = f < R - 1 ? dist(filas[f][c], filas[f + 1][c]) : 0
      return f > 0 && f < R - 1 ? (arriba + abajo) / 2 : arriba + abajo
    }
    const separacionHorizontal = (f: number, c: number) =>
      (dist(filas[f][c], filas[f][(c + 1) % C]) + dist(filas[f][c], filas[f][(c + C - 1) % C])) / 2
    for (let f = 0; f < R; f++)
      for (let c = 0; c < C; c++) {
        const i = p[f][c]
        const derecha = p[f][(c + 1) % C]
        this.unir(i, derecha, separacionVertical(f, c), false)
        if (f < R - 1) {
          this.unir(i, p[f + 1][c], separacionHorizontal(f, c), false)
          const ancho = separacionHorizontal(f, c)
          this.unir(i, p[f + 1][(c + 1) % C], ancho, true)
          this.unir(derecha, p[f + 1][c], ancho, true)
        }
      }
    return { p, arco, base }
  }

  unir(i: number, j: number, ancho: number, cizalla: boolean) {
    if (this.fija[i] && this.fija[j]) return
    this.dist.push({
      i,
      j,
      l: dist(this.punto(i), this.punto(j)) / 100,
      ancho: ancho / 100,
      cizalla,
    })
  }

  /** Une la partícula s al punto de otra pieza que interpolan m con pesos w. */
  coser(s: number, m: number[], w: number[]) {
    this.costuras.push({ s, m, w })
  }

  crear(fisica: Fisica): Tela {
    const masas = this.area.map((a, i) => (this.fija[i] ? 0 : (a / 1e4) * fisica.densidad))
    const tela = new Tela(
      this.pos.map((v) => v / 100),
      masas,
      this.grosor.map((g) => g / 100),
      this.area.map((a) => a / 1e4),
      this.dist.map((d) => [
        d.i,
        d.j,
        d.l,
        d.l / ((d.cizalla ? fisica.cizalla : fisica.traccion) * Math.max(d.ancho, 1e-4)),
      ]),
      this.caras.map((v) => this.vertice[v]),
      fisica.flexion,
    )
    for (const c of this.costuras) tela.coser(c.s, c.m, c.w)
    return tela
  }

  geometria(): T.BufferGeometry {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.vertice.length * 3), 3))
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.vertice.length * 3), 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.caras)
    return g
  }
}

/** Lo que el escenario necesita de una prenda ya construida. */
export type Pieza = {
  tela: Tela
  geometria: T.BufferGeometry
  /** Copia las partículas a la malla y recalcula las normales (también para el viento). */
  actualizar(): void
  /** La regla de 10 cm, cosida a la tela: segmentos en cm. */
  regla(): T.Vector3[]
}

function terminar(patron: Patron, tela: Tela, regla: () => T.Vector3[]): Pieza {
  const geometria = patron.geometria()
  const posicion = geometria.getAttribute('position') as T.BufferAttribute
  const normal = geometria.getAttribute('normal') as T.BufferAttribute
  const mapa = Int32Array.from(patron.vertice)
  const x = tela.x
  const n = tela.normal
  const actualizar = () => {
    // Las partículas en metros; la malla, en cm, como el maniquí.
    const P = posicion.array as Float32Array
    const N = normal.array as Float32Array
    for (let v = 0; v < mapa.length; v++) {
      const b = mapa[v] * 3
      P[v * 3] = x[b] * 100
      P[v * 3 + 1] = x[b + 1] * 100
      P[v * 3 + 2] = x[b + 2] * 100
      N[v * 3] = n[b]
      N[v * 3 + 1] = n[b + 1]
      N[v * 3 + 2] = n[b + 2]
    }
    posicion.needsUpdate = true
    normal.needsUpdate = true
    geometria.computeBoundingSphere()
  }
  actualizar()
  return { tela, geometria, actualizar, regla }
}

/**
 * La regla va COSIDA a la tela: sus marcas están a 1 cm medido sobre la
 * fila, así que sigue midiendo 10 cm de tela aunque la fila se ondule.
 */
function reglaCosida(tubo: Tubo, fila: number, tela: Tela) {
  const p = tubo.p[fila]
  const abajo = tubo.p[Math.min(fila + 1, tubo.p.length - 1)]
  const arco = tubo.arco[fila]
  const C = p.length
  const x = tela.x
  const n = tela.normal
  const en = (i: number) => new T.Vector3(x[i * 3], x[i * 3 + 1], x[i * 3 + 2]).multiplyScalar(100)
  const nor = (i: number) => new T.Vector3(n[i * 3], n[i * 3 + 1], n[i * 3 + 2])
  return () => {
    const puntos: T.Vector3[] = []
    const marca = (a: number) => {
      let c = 0
      while (c < C - 1 && arco[c + 1] < a) c++
      const t = (a - arco[c]) / (arco[c + 1] - arco[c])
      const i = p[c % C]
      const j = p[(c + 1) % C]
      const pos = en(i).lerp(en(j), t)
      const normal = nor(i).lerp(nor(j), t).normalize()
      // Hacia fuera: la normal que se aleja del eje del maniquí.
      if (normal.x * pos.x + normal.z * pos.z < 0) normal.negate()
      const baja = en(abajo[c % C])
        .lerp(en(abajo[(c + 1) % C]), t)
        .sub(pos)
        .normalize()
      return { pos: pos.addScaledVector(normal, 0.35), baja }
    }
    let previo: T.Vector3 | null = null
    for (let k = 0; k <= 10; k++) {
      const { pos, baja } = marca(k - 5)
      puntos.push(pos.clone(), pos.clone().addScaledVector(baja, k % 5 === 0 ? 1.4 : 0.75))
      if (previo) puntos.push(previo, pos.clone())
      previo = pos.clone()
    }
    return puntos
  }
}

/** Filas de un cuerpo ceñido (hasta `ceñido`) que bajo el pecho cae recto, como una camiseta. */
function cuerpo(m: Maniqui, alturas: number[], holgura: number, recto: boolean): V3[][] {
  const columnas = Array.from(
    { length: COLUMNAS },
    (_, c) => -Math.PI + (2 * Math.PI * c) / COLUMNAS,
  )
  // El tubo recto: la mayor sección del pecho, vista desde fuera.
  const torax = columnas.map((t) => {
    let r = 0
    for (let y = 8; y <= 24; y += 2) r = Math.max(r, radioDelCasco(m.seccion(y, 180), t))
    return r
  })
  return alturas.map((y) => {
    const seccion = m.seccion(y, 240)
    const s = Math.min(Math.max((y - 20) / 8, 0), 1)
    const ceñido = s * s * (3 - 2 * s)
    return columnas.map((t, c) => {
      const pegado = radioDelCasco(seccion, t) + 0.5
      let r = recto ? ceñido * pegado + (1 - ceñido) * (torax[c] + holgura) : pegado
      r = Math.max(r, pegado)
      return [r * Math.sin(t), y, r * Math.cos(t)]
    })
  })
}

/** Filas de una falda de medio vuelo que sale de la fila `cintura`. */
function vuelo(cintura: V3[], largoCm: number, paso: number, semilla: number): V3[][] {
  const sen = 0.5 // medio círculo: el patrón aplanado es medio anillo
  const cos = Math.sqrt(1 - sen * sen)
  const ruido = azar(semilla)
  const filas: V3[][] = []
  for (let s = paso; s <= largoCm + 1e-6; s += paso)
    filas.push(
      cintura.map((q) => {
        const r = Math.hypot(q[0], q[2])
        const d = s * sen + ruido() * 0.5 * (s / largoCm)
        return [q[0] + (q[0] / r) * d, q[1] - s * cos, q[2] + (q[2] / r) * d]
      }),
    )
  return filas
}

/** Las UV de una falda de vuelo, en su patrón de medio anillo, con el hilo recto en el centro. */
function uvDeVuelo(perimetro: number, vCintura: number, bajadaCintura: number) {
  const r0 = perimetro / (2 * Math.PI * 0.5)
  return (arco: number, bajada: number): [number, number] => {
    const r = r0 + (bajada - bajadaCintura)
    const psi = (arco / perimetro) * Math.PI
    return [r * Math.sin(psi), vCintura - (r * Math.cos(psi) - r0)]
  }
}

function alturasDe(desde: number, hasta: number) {
  const ys: number[] = []
  // Paso de 1 cm por los hombros (la tela gira deprisa) y de 2 cm por el cuerpo.
  for (let y = desde; y > hasta + 1e-6; y -= y > 30 ? 1 : 2) ys.push(y)
  // Sin una última fila pegada a la anterior: un cuadro muy estrecho es inestable.
  if (ys[ys.length - 1] - hasta < 1) ys.pop()
  ys.push(hasta)
  return ys
}

/**
 * Lo de arriba va prendido al maniquí con alfileres, como lo deja una modista:
 * el escote y la línea del hombro. Sin eso, el peso de la falda abría el
 * escote poco a poco (una dilatación uniforme es lo que peor corrige una
 * pasada de Gauss-Seidel) y el vestido acababa en el suelo.
 */
const prendida = (f: number) => f < 4

export function prenda(prenda: Prenda, talla: Talla, fisica: Fisica): Pieza {
  const m = maniquiDeTalla(talla)
  const patron = new Patron()
  const uvRecto = (_: number, arco: number, bajada: number): [number, number] => [arco, -bajada]
  let tubo: Tubo
  let filaRegla: number
  if (prenda === 'falda') {
    const pretina = cuerpo(m, [2, 0], 0, false)
    const filas = [...pretina, ...vuelo(pretina[1], 58, 2.2, 11)]
    const perimetro = pretina[1].reduce((a, q, c) => a + dist(q, pretina[1][(c + 1) % COLUMNAS]), 0)
    const uvFalda = uvDeVuelo(perimetro, -2, 2)
    tubo = patron.tubo(
      filas,
      0.8,
      (f, arco, bajada) => (f < 2 ? uvRecto(f, arco, bajada) : uvFalda(arco, bajada)),
      (f) => f < 2,
    )
    filaRegla = 10
  } else if (prenda === 'vestido') {
    const alturas = alturasDe(39.5, 0)
    const corpiño = cuerpo(m, alturas, 0, false)
    const cintura = corpiño[corpiño.length - 1]
    const filas = [...corpiño, ...vuelo(cintura, 66, 2.2, 23)]
    const perimetro = cintura.reduce((a, q, c) => a + dist(q, cintura[(c + 1) % COLUMNAS]), 0)
    let bajadaCintura = 0
    tubo = patron.tubo(
      filas,
      0.8,
      (f, arco, bajada) => {
        if (f < corpiño.length) {
          bajadaCintura = bajada
          return uvRecto(f, arco, bajada)
        }
        return uvDeVuelo(perimetro, -bajadaCintura, bajadaCintura)(arco, bajada)
      },
      prendida,
    )
    filaRegla = corpiño.length + 8
  } else {
    const alturas = alturasDe(40.5, -24)
    tubo = patron.tubo(cuerpo(m, alturas, 1.3, true), 0.8, uvRecto, prendida)
    filaRegla = alturas.findIndex((y) => y <= 0)
    for (const lado of [1, -1]) manga(patron, tubo, alturas, lado)
  }
  const tela = patron.crear(calibrar(fisica, 0.015))
  tela.maniqui = m
  return terminar(patron, tela, reglaCosida(tubo, filaRegla, tela))
}

/**
 * Una manga corta, cosida a la sisa: un óvalo en el costado del cuerpo. Sale
 * hacia fuera y hacia abajo y cae sola: en un maniquí sin brazos, una manga
 * vacía cuelga junto al costado.
 */
function manga(patron: Patron, cuerpoTubo: Tubo, alturas: number[], lado: number) {
  const Q = 24
  const centroY = 29
  const sisa: V3[] = []
  const pesos: { m: number[]; w: number[] }[] = []
  for (let q = 0; q < Q; q++) {
    const phi = (2 * Math.PI * q) / Q
    const theta = (lado * Math.PI) / 2 + 0.31 * Math.cos(phi)
    const y = centroY + 8 * Math.sin(phi)
    let f = 0
    while (f < alturas.length - 2 && alturas[f + 1] > y) f++
    const ty = (alturas[f] - y) / (alturas[f] - alturas[f + 1])
    const fc = ((theta + Math.PI) / (2 * Math.PI)) * COLUMNAS
    const c0 = Math.floor(fc)
    const tc = fc - c0
    const m = [
      cuerpoTubo.p[f][c0 % COLUMNAS],
      cuerpoTubo.p[f][(c0 + 1) % COLUMNAS],
      cuerpoTubo.p[f + 1][c0 % COLUMNAS],
      cuerpoTubo.p[f + 1][(c0 + 1) % COLUMNAS],
    ]
    const w = [(1 - tc) * (1 - ty), tc * (1 - ty), (1 - tc) * ty, tc * ty]
    const punto: V3 = [0, 0, 0]
    m.forEach((i, k) => {
      const p = patron.punto(i)
      for (let e = 0; e < 3; e++) punto[e] += w[k] * p[e]
    })
    sisa.push(punto)
    pesos.push({ m, w })
  }
  const centro = sisa.reduce<V3>(
    (a, q) => [a[0] + q[0] / Q, a[1] + q[1] / Q, a[2] + q[2] / Q],
    [0, 0, 0],
  )
  const perimetro = sisa.reduce((a, q, i) => a + dist(q, sisa[(i + 1) % Q]), 0)
  const d = new T.Vector3(lado, -0.9, 0).normalize()
  const e1 = new T.Vector3(0, 0, -lado)
  const e2 = new T.Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize()
  const filas: V3[][] = [sisa]
  const J = 9
  for (let j = 1; j <= J; j++) {
    const s = 1.5 + 2 * (j - 1)
    const radio = (perimetro / (2 * Math.PI)) * (1 - (0.12 * j) / J)
    const fila: V3[] = []
    for (let q = 0; q < Q; q++) {
      const phi = (2 * Math.PI * q) / Q
      const v = new T.Vector3(...centro)
        .addScaledVector(d, s)
        .addScaledVector(e1, radio * Math.cos(phi))
        .addScaledVector(e2, radio * Math.sin(phi))
      fila.push([v.x, v.y, v.z])
    }
    filas.push(fila)
  }
  const t = patron.tubo(filas, 2, (_, arco, bajada) => [arco, -bajada])
  t.p[0].forEach((s, q) => patron.coser(s, pesos[q].m, pesos[q].w))
}

/**
 * El ensayo de caída (Cusick) que calcula el backend (`app/tresd/caida.py`):
 * una malla fija sobre el disco de apoyo. No pasa por esta física: con la
 * malla de 1 cm que cabe en el navegador, el borde libre de la muestra
 * temblaba entre dos posiciones y el coeficiente dependía del
 * amortiguamiento (57 a 81 % en el mismo lino), así que no se publica.
 */
export function caidaEstatica(caida: Caida, tejido: T.Material) {
  const grupo = new T.Group()
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(caida.vertices.flat(), 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(caida.uv.flat(), 2))
  g.setIndex(caida.indices)
  g.computeVertexNormals()
  const tela = new T.Mesh(g, tejido)
  tela.castShadow = tela.receiveShadow = true
  const base = new T.MeshStandardMaterial({ color: 0xbcb6af, roughness: 0.85 })
  const disco = new T.Mesh(new T.CylinderGeometry(9, 9, 1, 72), base)
  disco.position.y = -0.53
  const pie = new T.Mesh(new T.CylinderGeometry(1, 1, 24, 24), base)
  pie.position.y = -13
  disco.castShadow = pie.castShadow = true
  grupo.add(tela, disco, pie)
  return grupo
}

/** La regla de 10 cm del ensayo: recta, sobre la tela apoyada en el disco. */
export function reglaDelEnsayo() {
  const puntos: T.Vector3[] = []
  for (let k = 0; k <= 10; k++) {
    const p = new T.Vector3(k - 5, 0.3, -4.5)
    puntos.push(p.clone(), p.clone().add(new T.Vector3(0, 0, k % 5 === 0 ? 1.4 : 0.75)))
    if (k) puntos.push(new T.Vector3(k - 6, 0.3, -4.5), p.clone())
  }
  return puntos
}
