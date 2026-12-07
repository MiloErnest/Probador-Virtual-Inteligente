import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Fabric } from '@/types'
import type { Caida } from '@/services/endpoints'
import { useAnunciar } from '@/components/Anunciador'
import { Y_SUELO } from './maniqui'
import {
  caidaEstatica,
  maniquiDeTalla,
  prenda as construirPrenda,
  prendaDeSilueta,
  reglaDelEnsayo,
  type Colocar,
  type Pieza,
  type Prenda,
  type Silueta,
  type Talla,
} from './modelos'
import { fisicaDe } from './tela'

const acciones = [
  'Girar a la izquierda',
  'Girar a la derecha',
  'Inclinar hacia arriba',
  'Inclinar hacia abajo',
  'Acercar',
  'Alejar',
  'Restablecer la vista',
]
/** Una prenda del taller: su silueta, dónde va y, si se pide, su foto encima. */
export type PrendaDelTaller = {
  id: number
  nombre: string
  silueta: Silueta
  colocar: Colocar
  foto: string | null
}
type Props = {
  telas: Fabric[]
  prenda: Prenda | PrendaDelTaller
  talla: Talla
  regla: boolean
  caida?: Caida
}
type Estado = 'preparando' | 'cayendo' | 'reposo' | 'pausa'

/** Velocidad del viento (m/s): una brisa. */
const VIENTO = 2.5
/** De dónde sopla (radianes alrededor del eje vertical; ver `Tela.vientoDesde`). */
export const VIENTOS = {
  frente: { texto: 'De frente', desde: 0 },
  izquierda: { texto: 'Desde la izquierda', desde: -Math.PI / 2 },
  derecha: { texto: 'Desde la derecha', desde: Math.PI / 2 },
  atras: { texto: 'Desde atrás', desde: Math.PI },
  remolino: { texto: 'Cambiante, en remolino', desde: null },
} as const
type Viento = keyof typeof VIENTOS
/** Por debajo de esto (m por cuadro, lo que más se mueve) la tela está quieta. */
const QUIETA = 0.0005
/** Tiempo máximo de caída antes de darla por asentada (s). */
const TIEMPO_MAXIMO = 8

/** Cómo refleja la luz cada tela: la seda brilla, el denim no. */
function acabado(referencia: string) {
  if (referencia === 'seda') return { roughness: 0.5, sheen: 0.9 }
  if (referencia === 'denim' || referencia === 'lona') return { roughness: 0.95, sheen: 0.1 }
  return { roughness: 0.85, sheen: 0.35 }
}

export default function Escenario({ telas, prenda, talla, regla, caida }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null)
  const ejecutar = useRef<(i: number) => void>(() => {})
  const fisica = useRef({
    soltar: () => {},
    viento: (_: Viento | null) => {},
    pausar: (_: boolean) => {},
  })
  const [fallo, setFallo] = useState('')
  const [motor, setMotor] = useState<T.WebGLRenderer | null>(null)
  const [estado, setEstado] = useState<Estado>('preparando')
  const [viento, setViento] = useState<Viento | null>(null)
  const [pausa, setPausa] = useState(false)
  const opciones = useRef({ viento: viento !== null, pausa })
  opciones.current = { viento: viento !== null, pausa }
  const direccion = useRef<Viento | null>(viento)
  direccion.current = viento
  const sinWebGL = !motor
  const anunciar = useAnunciar()
  const vista = useRef<{ pos: T.Vector3; modo: boolean } | null>(null)

  useEffect(() => {
    const canvas = lienzo.current!
    let renderer: T.WebGLRenderer
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true })
    } catch {
      const msg = 'El navegador no pudo iniciar WebGL. Puedes consultar la ficha de la tela.'
      setFallo(msg)
      anunciar(msg, true)
      return
    }
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFSoftShadowMap
    renderer.toneMapping = T.ACESFilmicToneMapping
    setMotor(renderer)
    return () => renderer.dispose()
  }, [anunciar])

  useEffect(() => {
    if (!motor) return
    const renderer = motor
    const canvas = renderer.domElement
    setFallo('')
    let activo = true
    // La del sistema o la del menú de accesibilidad propio («Detener animaciones»).
    const quietoPorPreferencia =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('a11y-sin-animaciones')
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setScissorTest(true)
    renderer.setClearColor(0xf1efec)
    const entorno = new T.PMREMGenerator(renderer)
    const luzAmbiente = entorno.fromScene(new RoomEnvironment(), 0.04).texture
    entorno.dispose()

    const cam = new T.PerspectiveCamera(34, 1, 1, 1400)
    const control = new OrbitControls(cam, canvas)
    control.enablePan = false
    control.minPolarAngle = 0.12
    control.maxPolarAngle = Math.PI * 0.83
    const forma =
      typeof prenda === 'string'
        ? prenda
        : ({ top: 'camiseta', full: 'vestido', bottom: 'pantalon' } as const)[prenda.colocar]
    const encuadre = caida
      ? { y: 0, d: 0 }
      : {
          camiseta: { y: 12, d: 150 },
          falda: { y: -12, d: 200 },
          vestido: { y: -18, d: 245 },
          pantalon: { y: -40, d: 260 },
        }[forma]
    control.target.set(0, encuadre.y, 0)
    const inicial = caida
      ? new T.Vector3(18, 28, 37)
      : new T.Vector3(0, encuadre.y + 10, encuadre.d)
    cam.position.copy(inicial)
    control.minDistance = caida ? 20 : 45
    control.maxDistance = caida ? 110 : 380
    if (vista.current?.modo === Boolean(caida))
      cam.position.copy(vista.current.pos).add(control.target)
    control.update()

    const escenas: T.Scene[] = []
    const texturas: T.Texture[] = []
    const piezas: Pieza[] = []
    const reglas: T.LineSegments[] = []
    let anchoPrevio = 0
    let altoPrevio = 0
    function pintar() {
      if (!activo) return
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      if (w !== anchoPrevio || h !== altoPrevio) {
        renderer.setSize(w, h, false)
        anchoPrevio = w
        altoPrevio = h
      }
      const vertical = window.matchMedia('(max-width: 639px)').matches
      escenas.forEach((escena, i) => {
        const n = escenas.length
        const x = vertical ? 0 : Math.round((i * w) / n)
        const y = vertical ? Math.round(((n - 1 - i) * h) / n) : 0
        const ancho = vertical ? w : Math.round(((i + 1) * w) / n) - x
        const alto = vertical ? Math.round(((n - i) * h) / n) - y : h
        cam.aspect = ancho / alto
        cam.updateProjectionMatrix()
        renderer.setViewport(x, y, ancho, alto)
        renderer.setScissor(x, y, ancho, alto)
        renderer.render(escena, cam)
      })
    }

    // Una escena por tela: el mismo maniquí, la misma luz, la misma prenda.
    const materiales = telas.map((tela) => {
      const escena = new T.Scene()
      escena.environment = luzAmbiente
      escena.environmentIntensity = 0.35
      const luz = new T.DirectionalLight(0xffffff, 2.8)
      luz.position.set(-70, 130, 110)
      luz.castShadow = true
      luz.shadow.mapSize.set(1024, 1024)
      Object.assign(luz.shadow.camera, {
        left: -80,
        right: 80,
        top: 90,
        bottom: -140,
        near: 10,
        far: 450,
      })
      luz.shadow.bias = -0.0004
      luz.shadow.normalBias = 0.4
      escena.add(luz, new T.HemisphereLight(0xffffff, 0xb5aaa1, 0.35))
      const suelo = new T.Mesh(
        new T.PlaneGeometry(600, 600),
        new T.ShadowMaterial({ opacity: 0.16 }),
      )
      suelo.rotation.x = -Math.PI / 2
      suelo.position.y = caida ? -25 : Y_SUELO
      suelo.receiveShadow = true
      escena.add(suelo)
      const { referencia } = fisicaDe(tela)
      const material = new T.MeshPhysicalMaterial({
        color: tela.color_hex || '#eeeeee',
        side: T.DoubleSide,
        sheenColor: new T.Color(0xffffff),
        sheenRoughness: 0.55,
        ...acabado(referencia),
      })
      escenas.push(escena)
      const foto = typeof prenda === 'string' ? null : prenda.foto
      if (foto) {
        // La foto de la prenda encima (segundas coordenadas); la tela solo pone la física.
        const tex = new T.TextureLoader().load(foto, (t) => {
          if (!activo) return
          t.colorSpace = T.SRGBColorSpace
          t.channel = 1
          t.anisotropy = renderer.capabilities.getMaxAnisotropy()
          material.map = t
          material.color.set(0xffffff)
          material.needsUpdate = true
          pintar()
        })
        texturas.push(tex)
      } else if (tela.texture_url) {
        const tex = new T.TextureLoader().load(
          tela.texture_url,
          (t) => {
            if (!activo) return
            t.wrapS = t.wrapT = T.RepeatWrapping
            t.colorSpace = T.SRGBColorSpace
            t.anisotropy = renderer.capabilities.getMaxAnisotropy()
            // Las UV están en cm del patrón: el mosaico se estampa a su tamaño.
            const cm = tela.tile_width_cm || 8
            t.repeat.set(1 / cm, t.image.width / (t.image.height * cm))
            material.map = t
            material.color.set(0xffffff)
            material.needsUpdate = true
            pintar()
            anunciar('Mosaico cargado: ' + tela.name)
          },
          undefined,
          () => {
            if (activo) {
              const msg = 'No se pudo cargar el mosaico de ' + tela.name
              setFallo(msg)
              anunciar(msg, true)
            }
          },
        )
        texturas.push(tex)
      }
      return material
    })

    // La simulación: un paso de 1/60 s por cuadro mientras la tela se mueva.
    let raf = 0
    let quietos = 0
    let tiempo = 0
    let enReposo = false
    function avanzar() {
      let movimiento = 0
      for (const p of piezas) movimiento = Math.max(movimiento, p.tela.paso(1 / 60))
      tiempo += 1 / 60
      quietos = movimiento < QUIETA ? quietos + 1 : 0
      return !opciones.current.viento && (quietos > 30 || tiempo > TIEMPO_MAXIMO)
    }
    function dibujarTela() {
      piezas.forEach((p, i) => {
        p.actualizar()
        if (reglas[i]) reglas[i].geometry.setFromPoints(p.regla())
      })
      pintar()
    }
    function reposo() {
      if (!enReposo) {
        enReposo = true
        setEstado('reposo')
      }
    }
    function cuadro() {
      raf = 0
      if (!activo || opciones.current.pausa) return
      const quieta = avanzar()
      dibujarTela()
      if (quieta) reposo()
      else raf = requestAnimationFrame(cuadro)
    }
    let espera = 0
    /** Con «reducir movimiento», la caída se calcula sin enseñarla, a trozos para no bloquear. */
    function asentarSinMostrar() {
      espera = 0
      if (!activo) return
      const fin = performance.now() + 30
      let quieta = false
      while (!quieta && performance.now() < fin) quieta = avanzar()
      if (quieta) {
        dibujarTela()
        reposo()
      } else espera = window.setTimeout(asentarSinMostrar, 0)
    }
    function despertar() {
      enReposo = false
      quietos = 0
      tiempo = 0
      setEstado(opciones.current.pausa ? 'pausa' : 'cayendo')
      if (opciones.current.pausa) return
      // El viento se ve siempre (lo pide quien lo pulsa); sin él, con «reducir
      // movimiento», se calcula sin enseñarlo. Si ya va por el camino que toca,
      // sigue; si no, se cambia: con viento la tela nunca se queda quieta, y el
      // cálculo a escondidas no acabaría nunca.
      const sinMostrar = quietoPorPreferencia && !opciones.current.viento
      if (sinMostrar ? espera : raf) return
      cancelAnimationFrame(raf)
      clearTimeout(espera)
      raf = espera = 0
      if (sinMostrar) espera = window.setTimeout(asentarSinMostrar, 0)
      else raf = requestAnimationFrame(cuadro)
    }

    // Construir lleva unas décimas (calibrar cada tela con su voladizo):
    // se deja pintar antes el aviso de «preparando».
    setEstado(caida ? 'reposo' : 'preparando')
    const construir = window.setTimeout(() => {
      if (!activo) return
      escenas.forEach((escena, i) => {
        if (caida) {
          escena.add(caidaEstatica(caida, materiales[i]))
          if (regla) escena.add(linea(reglaDelEnsayo()))
          return
        }
        const m = maniquiDeTalla(talla)
        escena.add(m.malla())
        const pieza =
          typeof prenda === 'string'
            ? construirPrenda(prenda, talla, fisicaDe(telas[i]))
            : prendaDeSilueta(
                prenda.silueta,
                prenda.colocar,
                talla,
                fisicaDe(telas[i]),
                Boolean(prenda.foto),
              )
        soplar(pieza)
        const malla = new T.Mesh(pieza.geometria, materiales[i])
        malla.castShadow = malla.receiveShadow = true
        escena.add(malla)
        piezas.push(pieza)
        if (regla) {
          const l = linea(pieza.regla())
          reglas.push(l)
          escena.add(l)
        }
      })
      dibujarTela()
      if (!caida) despertar()
    }, 30)

    function soplar(p: Pieza) {
      const d = direccion.current
      p.tela.viento = d ? VIENTO : 0
      p.tela.vientoDesde = d ? VIENTOS[d].desde : 0
    }

    fisica.current = {
      soltar: () => {
        if (!piezas.length) return
        // A su sitio de partida, guardado al construirla: no se vuelve a construir.
        piezas.forEach((p) => {
          p.tela.x.set(p.inicio)
          p.tela.previa.set(p.inicio)
          p.tela.v.fill(0)
        })
        dibujarTela()
        despertar()
      },
      viento: () => {
        piezas.forEach(soplar)
        // Al quitarlo, la cuenta hasta el reposo empieza de nuevo.
        if (piezas.length) despertar()
      },
      pausar: (si) => {
        if (si) {
          cancelAnimationFrame(raf)
          clearTimeout(espera)
          raf = espera = 0
          if (!enReposo) setEstado('pausa')
        } else if (!enReposo || opciones.current.viento) despertar()
      },
    }

    ejecutar.current = (i) => {
      const v = new T.Spherical().setFromVector3(cam.position.clone().sub(control.target))
      if (i === 0 || i === 1) v.theta += ((i === 0 ? -1 : 1) * Math.PI) / 12
      if (i === 2 || i === 3)
        v.phi = T.MathUtils.clamp(
          v.phi + (i === 2 ? -1 : 1) * 0.15,
          control.minPolarAngle,
          control.maxPolarAngle,
        )
      if (i === 4 || i === 5)
        v.radius = T.MathUtils.clamp(
          v.radius * (i === 4 ? 0.85 : 1 / 0.85),
          control.minDistance,
          control.maxDistance,
        )
      cam.position.setFromSpherical(v).add(control.target)
      if (i === 6) cam.position.copy(inicial)
      control.update()
    }
    canvas.addEventListener('webglcontextrestored', pintar)
    control.addEventListener('change', pintar)
    const observer = new ResizeObserver(pintar)
    observer.observe(canvas)
    pintar()
    return () => {
      activo = false
      clearTimeout(construir)
      clearTimeout(espera)
      cancelAnimationFrame(raf)
      fisica.current = { soltar: () => {}, viento: () => {}, pausar: () => {} }
      vista.current = { pos: cam.position.clone().sub(control.target), modo: Boolean(caida) }
      observer.disconnect()
      control.dispose()
      ejecutar.current = () => {}
      const usados = new Set<T.Material>()
      escenas.forEach((e) =>
        e.traverse((o) => {
          if (o instanceof T.Mesh || o instanceof T.LineSegments) {
            o.geometry.dispose()
            usados.add(o.material)
          }
        }),
      )
      materiales.forEach((m) => usados.add(m))
      usados.forEach((m) => m.dispose())
      texturas.forEach((t) => t.dispose())
      luzAmbiente.dispose()
      canvas.removeEventListener('webglcontextrestored', pintar)
    }
  }, [motor, telas, prenda, talla, regla, caida, anunciar])

  useEffect(() => {
    if (estado === 'reposo' && !caida) anunciar('La tela ya cayó y está en reposo.')
  }, [estado, caida, anunciar])

  const doble = telas.length === 2
  return (
    <div className="space-y-3">
      <div hidden={sinWebGL} className="relative overflow-hidden rounded-xl border border-ink-20">
        <canvas
          data-tela=""
          ref={lienzo}
          role="img"
          tabIndex={0}
          aria-label={
            (caida
              ? 'Caída de la tela sobre un disco'
              : (typeof prenda === 'string' ? prenda : prenda.nombre) +
                ' en talla ' +
                talla +
                ' sobre un maniquí de modista') +
            '. ' +
            telas.map((t) => t.name + '. ' + t.accessible_description).join('. ')
          }
          className={
            'block w-full touch-none focus-visible:outline-offset-[-4px] ' +
            (doble ? 'h-[640px] sm:h-[520px]' : 'h-[520px]')
          }
          onKeyDown={(e) => {
            const mapa: Record<string, number> = {
              ArrowLeft: 0,
              ArrowRight: 1,
              ArrowUp: 2,
              ArrowDown: 3,
              '+': 4,
              '=': 4,
              '-': 5,
              Home: 6,
            }
            if (e.key in mapa) {
              e.preventDefault()
              ejecutar.current(mapa[e.key])
            }
          }}
        />
        {telas.map((t, i) => (
          <span
            key={i}
            className={
              'pointer-events-none absolute rounded bg-white px-2 py-1 text-sm ' +
              (i === 0 ? 'left-3 top-3' : 'left-3 top-[52%] sm:left-[52%] sm:top-3')
            }
          >
            {t.name}
          </span>
        ))}
        {!caida && (
          <p
            role="status"
            className="pointer-events-none absolute bottom-3 left-3 rounded bg-white px-2 py-1 text-sm"
          >
            {
              {
                preparando: 'Preparando la tela…',
                cayendo: viento
                  ? 'Viento: ' + VIENTOS[viento].texto.toLocaleLowerCase('es')
                  : 'La tela está cayendo…',
                reposo: 'En reposo',
                pausa: 'En pausa',
              }[estado]
            }
          </p>
        )}
      </div>
      {fallo && <p role="alert">{fallo}</p>}
      <div hidden={sinWebGL} className={sinWebGL ? 'hidden' : 'flex flex-wrap gap-2'}>
        {acciones.map((accion, i) => (
          <button
            key={accion}
            type="button"
            className="btn-ghost"
            onClick={() => ejecutar.current(i)}
          >
            {accion}
          </button>
        ))}
      </div>
      {!caida && (
        <div hidden={sinWebGL} className={sinWebGL ? 'hidden' : 'flex flex-wrap gap-2'}>
          <button
            type="button"
            className="btn-ghost"
            disabled={estado === 'preparando'}
            onClick={() => {
              // Soltarla es querer verla caer: si estaba en pausa, sigue.
              if (pausa) {
                opciones.current.pausa = false
                setPausa(false)
              }
              fisica.current.soltar()
            }}
          >
            Soltar la tela otra vez
          </button>
          <label className="flex items-center gap-2">
            Viento
            <select
              className="campo"
              value={viento ?? ''}
              disabled={estado === 'preparando'}
              onChange={(e) => {
                const nuevo = (e.target.value || null) as Viento | null
                opciones.current.viento = nuevo !== null
                direccion.current = nuevo
                setViento(nuevo)
                fisica.current.viento(nuevo)
              }}
            >
              <option value="">Sin viento</option>
              {(Object.keys(VIENTOS) as Viento[]).map((k) => (
                <option key={k} value={k}>
                  {VIENTOS[k].texto}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn-ghost"
            aria-pressed={pausa}
            disabled={estado === 'preparando'}
            onClick={() => {
              opciones.current.pausa = !pausa
              setPausa(!pausa)
              fisica.current.pausar(!pausa)
            }}
          >
            {pausa ? 'Reanudar' : 'Pausar'}
          </button>
        </div>
      )}
    </div>
  )
}

function linea(puntos: T.Vector3[]) {
  const l = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(puntos),
    new T.LineBasicMaterial({ color: 0x111111 }),
  )
  l.renderOrder = 2
  return l
}
