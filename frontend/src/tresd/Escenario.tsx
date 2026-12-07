import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Fabric } from '@/types'
import type { Caida } from '@/services/endpoints'
import { useAnunciar } from '@/components/Anunciador'
import { modelo, type Prenda, type Talla } from './modelos'

const acciones = [
  'Girar a la izquierda',
  'Girar a la derecha',
  'Inclinar hacia arriba',
  'Inclinar hacia abajo',
  'Acercar',
  'Alejar',
  'Restablecer la vista',
]
type Props = { telas: Fabric[]; prenda: Prenda; talla: Talla; regla: boolean; caida?: Caida }

export default function Escenario({ telas, prenda, talla, regla, caida }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null)
  const ejecutar = useRef<(i: number) => void>(() => {})
  const [fallo, setFallo] = useState('')
  const [motor, setMotor] = useState<T.WebGLRenderer | null>(null)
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
    setMotor(renderer)
    return () => renderer.dispose()
  }, [anunciar])
  useEffect(() => {
    if (!motor) return
    const renderer = motor
    const canvas = renderer.domElement
    setFallo('')
    let activo = true
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setScissorTest(true)
    renderer.setClearColor(0xf1efec)
    const cam = new T.PerspectiveCamera(34, 1, 0.1, 1400)
    const control = new OrbitControls(cam, canvas)
    control.enablePan = false
    control.minPolarAngle = 0.12
    control.maxPolarAngle = Math.PI * 0.83
    const centro = caida ? 0 : prenda === 'camiseta' ? 25 : 10
    control.target.set(0, centro, 0)
    const inicial = caida
      ? new T.Vector3(18, 28, 37)
      : new T.Vector3(0, centro + 8, prenda === 'camiseta' ? 130 : 178)
    cam.position.copy(inicial)
    control.minDistance = caida ? 20 : 45
    control.maxDistance = caida ? 110 : 350
    if (vista.current?.modo === Boolean(caida))
      cam.position.copy(vista.current.pos).add(control.target)
    control.update()
    const escenas: T.Scene[] = []
    const texturas: T.Texture[] = []
    let anchoPrevio = 0,
      altoPrevio = 0
    function pintar() {
      if (!activo) return
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      if (w !== anchoPrevio || h !== altoPrevio) {
        renderer.setSize(w, h, false)
        anchoPrevio = w
        altoPrevio = h
      }
      const vertical = window.matchMedia('(max-width: 639px)').matches
      escenas.forEach((escena, i) => {
        const n = escenas.length
        const x = vertical ? 0 : Math.round((i * w) / n),
          y = vertical ? Math.round(((n - 1 - i) * h) / n) : 0
        const ancho = vertical ? w : Math.round(((i + 1) * w) / n) - x
        const alto = vertical ? Math.round(((n - i) * h) / n) - y : h
        cam.aspect = ancho / alto
        cam.updateProjectionMatrix()
        renderer.setViewport(x, y, ancho, alto)
        renderer.setScissor(x, y, ancho, alto)
        renderer.render(escena, cam)
      })
    }
    telas.forEach((tela) => {
      const escena = new T.Scene()
      const luz = new T.DirectionalLight(0xffffff, 2)
      luz.position.set(-45, 70, 50)
      escena.add(luz, new T.HemisphereLight(0xffffff, 0xb5aaa1, 1.8))
      const material = new T.MeshStandardMaterial({
        color: tela.color_hex || '#eeeeee',
        side: T.DoubleSide,
        roughness: 0.84,
      })
      escena.add(modelo(prenda, talla, material, regla, tela.tile_width_cm || 8, caida))
      escenas.push(escena)
      if (tela.texture_url) {
        const tex = new T.TextureLoader().load(
          tela.texture_url,
          (t) => {
            if (!activo) return
            t.wrapS = t.wrapT = T.RepeatWrapping
            t.colorSpace = T.SRGBColorSpace
            t.anisotropy = renderer.capabilities.getMaxAnisotropy()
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
    })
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
      vista.current = { pos: cam.position.clone().sub(control.target), modo: Boolean(caida) }
      observer.disconnect()
      control.dispose()
      ejecutar.current = () => {}
      const materiales = new Set<T.Material>()
      escenas.forEach((e) =>
        e.traverse((o) => {
          if (o instanceof T.Mesh || o instanceof T.LineSegments) {
            o.geometry.dispose()
            materiales.add(o.material)
          }
        }),
      )
      materiales.forEach((m) => m.dispose())
      texturas.forEach((t) => t.dispose())
      canvas.removeEventListener('webglcontextrestored', pintar)
    }
  }, [motor, telas, prenda, talla, regla, caida, anunciar])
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
            (caida ? 'Caída de la tela' : prenda + ' en talla ' + talla) +
            '. ' +
            telas.map((t) => t.name + '. ' + t.accessible_description).join('. ')
          }
          className={
            'block w-full touch-none focus-visible:outline-offset-[-4px] ' +
            (doble ? 'h-[620px] sm:h-[440px]' : 'h-[420px]')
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
    </div>
  )
}
