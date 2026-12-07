import * as T from 'three'
import type { Caida } from '@/services/endpoints'

export const prendas = ['camiseta', 'falda', 'vestido'] as const
export type Prenda = (typeof prendas)[number]
// El anillo de pecho del torso (altura 35) tiene 96 segmentos, radio 18 y
// profundidad 0,69. Su perímetro medido en las coordenadas de la malla es:
const pechoBaseCm = 96.35565
// Contornos representativos de las tallas de referencia documentadas en el informe.
export const tallas = { S: 88.9 / pechoBaseCm, M: 93.98 / pechoBaseCm, L: 101.6 / pechoBaseCm }
export type Talla = keyof typeof tallas
type Perfil = [altura: number, radio: number][]

// Medidas aproximadas de una base de exhibición, en centímetros.
const torso: Perfil = [
  [0, 15],
  [9, 19],
  [21, 14],
  [35, 18],
  [45, 20],
  [49, 17],
  [51, 6],
]
const falda: Perfil = [
  [-35, 29],
  [-18, 25],
  [4, 21],
  [12, 19],
  [20, 15],
]
const camiseta: Perfil = [
  [4, 21],
  [9, 21],
  [18, 18],
  [34, 19],
  [45, 21],
  [48, 19],
  [50, 15],
  [51, 7],
]

function superficie(perfil: Perfil, escala: number, profundidad: number, ancho: number) {
  const xyz: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const segmentos = 96
  let distanciaVertical = 0
  const contornos: number[] = []
  perfil.forEach(([y, r], fila) => {
    if (fila)
      distanciaVertical += Math.hypot(
        y - perfil[fila - 1][0],
        (r - perfil[fila - 1][1]) * profundidad,
      )
    let arco = 0,
      anteriorX = 0,
      anteriorZ = 0
    for (let j = 0; j <= segmentos; j++) {
      const fase = ((j / segmentos) * 2 - 1) * Math.PI
      const x = escala * r * Math.sin(fase),
        z = escala * r * profundidad * Math.cos(fase)
      if (j) arco += Math.hypot(x - anteriorX, z - anteriorZ)
      xyz.push(x, y * escala, z)
      uv.push(arco, distanciaVertical * escala)
      anteriorX = x
      anteriorZ = z
      if (fila && j) {
        const d = fila * (segmentos + 1) + j,
          a = d - segmentos - 2
        indices.push(a, a + 1, d, a, d, d - 1)
      }
    }
    contornos.push(arco)
  })
  // Las dos orillas deben diferir en el MISMO número entero de repeticiones
  // a cada altura; si varía por fila, la interpolación abre la costura.
  const vueltas = Math.round(Math.max(...contornos) / ancho)
  contornos.forEach((arco, fila) => {
    const inicioFila = 2 * fila * (segmentos + 1)
    // Centrar el hilo en el delantero evita sesgar el cuadro al variar el contorno.
    for (let i = inicioFila; i < inicioFila + 2 * (segmentos + 1); i += 2) {
      const centrado = uv[i] - arco / 2
      const espalda = Math.max(0, (4 * Math.abs(centrado)) / arco - 1)
      const ajuste = (vueltas * ancho - arco) / 2
      uv[i] = centrado + Math.sign(centrado) * espalda * ajuste
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  // Las UV se abren en la espalda, pero la luz debe cruzar la unión.
  const normales = g.getAttribute('normal')
  const normal = new T.Vector3()
  const otra = new T.Vector3()
  for (let fila = 0; fila < perfil.length; fila++) {
    const a = fila * (segmentos + 1)
    const b = a + segmentos
    normal.fromBufferAttribute(normales, a).add(otra.fromBufferAttribute(normales, b)).normalize()
    normales.setXYZ(a, normal.x, normal.y, normal.z)
    normales.setXYZ(b, normal.x, normal.y, normal.z)
  }
  return g
}

export function modelo(
  prenda: Prenda,
  talla: Talla,
  tejido: T.Material,
  regla: boolean,
  ancho: number,
  caida?: Caida,
) {
  const grupo = new T.Group()
  const base = new T.MeshStandardMaterial({ color: 0xbcb6af, roughness: 0.85 })
  if (caida) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(caida.vertices.flat(), 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(caida.uv.flat(), 2))
    g.setIndex(caida.indices)
    g.computeVertexNormals()
    grupo.add(new T.Mesh(g, tejido))
    const disco = new T.Mesh(new T.CylinderGeometry(9, 9, 1, 72), base)
    disco.position.y = -0.53
    grupo.add(disco)
    return grupo
  }
  const k = tallas[talla]
  function pieza(perfil: Perfil, material: T.Material, profundidad = 0.69) {
    const m = new T.Mesh(superficie(perfil, k, profundidad, ancho), material)
    grupo.add(m)
    return m
  }
  pieza([[-1, 0.2], ...torso], base)
  pieza(
    [
      [50, 5],
      [58, 5],
      [58.5, 4.8],
      [58.5, 0.05],
    ],
    base,
    0.9,
  )
  const perfil: Perfil =
    prenda === 'camiseta'
      ? camiseta
      : prenda === 'falda'
        ? falda
        : [...falda.slice(0, -1), [20, 16], ...camiseta.filter(([y]) => y > 20)]
  pieza(perfil, tejido)
  if (prenda !== 'falda') {
    for (const lado of [-1, 1]) {
      const manga = pieza(
        [
          [-13, 6.8],
          [-5, 7.6],
          [0, 7],
          [3, 5],
          [5, 1.2],
        ],
        tejido,
        1.05,
      )
      manga.rotation.z = lado * 0.58
      manga.position.set(lado * 16 * k, 43 * k, 0)
    }
  }
  const poste = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 50, 20), base)
  poste.position.y = -24
  grupo.add(poste)
  if (regla) {
    // Diez segmentos de un centímetro sobre el frente de la pieza.
    const [y, r] = perfil[1]
    const puntos: T.Vector3[] = []
    const punto = (x: number, dy: number) =>
      new T.Vector3(x, y * k + dy, 0.69 * Math.sqrt((r * k) ** 2 - x * x) + 0.35)
    for (let i = 0; i <= 10; i++) {
      const x = i - 5
      puntos.push(punto(x, 0), punto(x, i % 5 === 0 ? 1.4 : 0.75))
      if (i < 10) puntos.push(punto(x, 0), punto(x + 1, 0))
    }
    const linea = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(puntos),
      new T.LineBasicMaterial({ color: 0x111111, depthTest: true }),
    )
    linea.renderOrder = 2
    grupo.add(linea)
  }
  return grupo
}
