import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { useAnunciar } from '@/components/Anunciador'
import {
  calibrarTelaCatalogo,
  fetchCaida,
  fetchCatalogoCompleto,
  fetchGarmentUploads,
  fetchMyFabrics,
  updateMyFabric,
  type Caida,
} from '@/services/endpoints'
import { CATEGORY_LABELS, type Fabric, type GarmentUpload } from '@/types'
import Escenario, { type PrendaDelTaller } from './Escenario'
import { prendas, tallas, type Colocar, type Prenda, type Silueta, type Talla } from './modelos'
import { cargarSilueta } from './silueta'
import { fisicaDe } from './tela'

const COLOCAR: Colocar[] = ['top', 'full', 'bottom']

export default function Taller3D({ comparar }: { comparar: boolean }) {
  const [parametros, cambiar] = useSearchParams()
  const { user } = useAuth()
  const anunciar = useAnunciar()
  const [catalogo, setCatalogo] = useState<Fabric[]>([])
  const [cargando, setCargando] = useState(true)
  const [fallo, setFallo] = useState('')
  const [regla, setRegla] = useState(false)
  const [ensayo, setEnsayo] = useState(false)
  const [resultado, setResultado] = useState<{ id: number; malla?: Caida; error?: string }>()
  const valorPrenda = parametros.get('prenda') ?? 'camiseta'
  const base = prendas.find((p) => p === valorPrenda)
  const idTaller = Number(/^taller-(\d+)$/.exec(valorPrenda)?.[1] ?? 0)
  const prenda = base ?? (idTaller ? valorPrenda : 'camiseta')
  const [delTaller, setDelTaller] = useState<GarmentUpload[]>([])
  const [silueta, setSilueta] = useState<{ id: number; silueta?: Silueta; error?: string }>()
  const elegida = delTaller.find((g) => g.id === idTaller)
  const colocar =
    COLOCAR.find((c) => c === parametros.get('colocar')) ?? elegida?.shape_category ?? 'full'
  const conFoto = parametros.get('foto') === '1'
  const talla = (Object.keys(tallas).find((t) => t === parametros.get('talla')) ?? 'M') as Talla
  const clave = comparar ? 'telas' : 'tela'
  const ids = parametros.get(clave)
  const telas = useMemo(() => {
    const seleccion = (ids || '').split(',').map(Number)
    return Array.from({ length: comparar ? 2 : 1 }, (_, i) =>
      seleccion[i] ? catalogo.find((t) => t.id === seleccion[i]) : (catalogo[i] ?? catalogo[0]),
    )
  }, [catalogo, ids, comparar])
  const visibles = useMemo(() => telas.filter((t): t is Fabric => Boolean(t)), [telas])
  const primera = telas[0]
  useEffect(() => {
    const ac = new AbortController()
    setCargando(true)
    setCatalogo([])
    setFallo('')
    async function cargar() {
      const [publicas, propias, prendasPropias] = await Promise.all([
        fetchCatalogoCompleto({ onlyProbable: true, signal: ac.signal }),
        user ? fetchMyFabrics({ signal: ac.signal }) : [],
        user ? fetchGarmentUploads(ac.signal) : [],
      ])
      if (!ac.signal.aborted) {
        setCatalogo([...publicas, ...propias.filter((t) => t.texture_url)])
        setDelTaller(prendasPropias.filter((g) => g.status === 'ready' && g.mask_url))
      }
    }
    cargar()
      .catch((e) => {
        if (!ac.signal.aborted) {
          setFallo(e.message)
          anunciar(e.message, true)
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) setCargando(false)
      })
    return () => ac.abort()
  }, [user, anunciar])
  useEffect(() => {
    if (!elegida?.mask_url) return
    const ac = new AbortController()
    const id = elegida.id
    cargarSilueta(elegida.mask_url, ac.signal)
      .then((s) => !ac.signal.aborted && setSilueta({ id, silueta: s }))
      .catch((e) => {
        if (ac.signal.aborted) return
        setSilueta({ id, error: e.message })
        anunciar(e.message, true)
      })
    return () => ac.abort()
  }, [elegida?.id, elegida?.mask_url, anunciar])
  const prendaEscena = useMemo((): Prenda | PrendaDelTaller | undefined => {
    if (base) return base
    if (!elegida || silueta?.id !== elegida.id || !silueta.silueta) return undefined
    return {
      id: elegida.id,
      nombre: elegida.name,
      silueta: silueta.silueta,
      colocar,
      foto: conFoto ? elegida.image_url : null,
    }
  }, [base, elegida, silueta, colocar, conFoto])
  useEffect(() => {
    if (!ensayo || !primera || comparar) return
    const ac = new AbortController()
    fetchCaida(primera.id, ac.signal)
      .then((malla) => {
        if (!ac.signal.aborted) {
          setResultado({ id: primera.id, malla })
          anunciar('Estimación de caída terminada.')
        }
      })
      .catch((e) => {
        if (!ac.signal.aborted) {
          setResultado({ id: primera.id, error: e.message })
          anunciar(e.message, true)
        }
      })
    return () => ac.abort()
  }, [ensayo, primera, comparar, anunciar])
  function guardar(k: string, v: string) {
    const p = new URLSearchParams(parametros)
    p.set(k, v)
    cambiar(p, { replace: true })
  }
  function enlace(ruta: string, clave: string, valor: string) {
    const p = new URLSearchParams(parametros)
    p.delete('tela')
    p.delete('telas')
    p.set('talla', talla)
    p.set('prenda', prenda)
    p.set(clave, valor)
    return `${ruta}?${p}`
  }
  const malla = resultado?.id === primera?.id ? resultado?.malla : undefined
  const errorCaida = resultado?.id === primera?.id ? resultado?.error : undefined
  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <header>
        <h1 className="font-display text-titulo">
          {comparar ? 'Comparar dos telas en 3D' : 'Visor de telas en 3D'}
        </h1>
      </header>
      {cargando ? (
        <p role="status">Cargando telas…</p>
      ) : fallo ? (
        <p role="alert">{fallo}</p>
      ) : catalogo.length === 0 ? (
        <p>Aún no hay telas con mosaico.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <label>
              Prenda
              <select
                aria-label="Prenda"
                className="campo block"
                value={prenda}
                onChange={(e) => {
                  const p = new URLSearchParams(parametros)
                  p.set('prenda', e.target.value)
                  p.delete('colocar')
                  cambiar(p, { replace: true })
                }}
              >
                <optgroup label="Prendas base">
                  {prendas.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </optgroup>
                {delTaller.length > 0 && (
                  <optgroup label="Del taller">
                    {delTaller.map((g) => (
                      <option key={g.id} value={'taller-' + g.id}>
                        {g.name + (g.kind === 'sketch' ? ' (boceto)' : '')}
                      </option>
                    ))}
                  </optgroup>
                )}
                {idTaller > 0 && !elegida && <option value={prenda}>Prenda no disponible</option>}
              </select>
            </label>
            {elegida && (
              <>
                <label>
                  Se coloca como
                  <select
                    className="campo block"
                    value={colocar}
                    onChange={(e) => guardar('colocar', e.target.value)}
                  >
                    {COLOCAR.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 self-center">
                  <input
                    type="checkbox"
                    checked={conFoto}
                    onChange={(e) => guardar('foto', e.target.checked ? '1' : '0')}
                  />
                  Con la foto de la prenda
                </label>
              </>
            )}
            <label>
              Talla aproximada
              <select
                aria-label="Talla aproximada"
                className="campo block"
                value={talla}
                onChange={(e) => guardar('talla', e.target.value)}
              >
                {Object.keys(tallas).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            {telas.map((t, i) => (
              <label key={i} className="min-w-0 max-w-full">
                {comparar ? 'Tela ' + (i + 1) : 'Tela'}
                <select
                  aria-label={comparar ? 'Tela ' + (i + 1) : 'Tela'}
                  className="campo block max-w-full"
                  value={t?.id ?? ''}
                  onChange={(e) => {
                    const nuevos = telas.map((x) => x?.id ?? 0)
                    nuevos[i] = Number(e.target.value)
                    guardar(clave, nuevos.join(','))
                  }}
                >
                  {!t && <option value="">Elige una tela disponible</option>}
                  {[false, true].map((propia) => {
                    const grupo = catalogo.filter((x) => Boolean(x.own) === propia)
                    return (
                      grupo.length > 0 && (
                        <optgroup key={String(propia)} label={propia ? 'Mis telas' : 'Catálogo'}>
                          {grupo.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name}
                            </option>
                          ))}
                        </optgroup>
                      )
                    )
                  })}
                </select>
              </label>
            ))}
          </div>
          {visibles.length !== telas.length ? (
            <p role="status">La tela del enlace no está disponible. Elige otra en el selector.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-3">
                {!ensayo && (
                  <button
                    type="button"
                    className="btn-ghost"
                    aria-pressed={regla}
                    onClick={() => setRegla(!regla)}
                  >
                    {regla ? 'Ocultar' : 'Mostrar'} regla de 10 cm
                  </button>
                )}
                {!comparar && (
                  <button
                    type="button"
                    className="btn-ghost"
                    aria-pressed={ensayo}
                    onClick={() => setEnsayo(!ensayo)}
                  >
                    {ensayo ? 'Volver a la prenda' : 'Estimar la caída'}
                  </button>
                )}
                <Link
                  className="btn-ghost"
                  to={
                    comparar
                      ? enlace('/3d', 'tela', String(primera?.id))
                      : enlace(
                          '/3d/comparar',
                          'telas',
                          `${primera?.id},${(catalogo.find((t) => t.id !== primera?.id) ?? primera)?.id}`,
                        )
                  }
                >
                  {comparar ? 'Ver una tela' : 'Comparar dos telas'}
                </Link>
              </div>
              {ensayo && (
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold">Caída sobre un disco</h2>
                  <p>
                    Es una estimación. Se usa el gramaje de la ficha y una rigidez aproximada según
                    el tipo de tejido. Para medirla se necesita un ensayo de flexión en voladizo
                    (ASTM D1388) o un ensayo de Cusick en laboratorio.
                  </p>
                  {malla ? (
                    <p>
                      <strong>
                        Coeficiente de caída: {malla.coefficient.toLocaleString('es')} %.
                      </strong>{' '}
                      Un valor bajo indica que la tela cae más. Un valor alto indica que conserva
                      más de su superficie extendida.
                    </p>
                  ) : (
                    <p role="status">{errorCaida || 'Calculando la caída…'}</p>
                  )}
                </div>
              )}
              {!user && !ensayo && (
                <p className="text-sm text-ink-60">
                  <Link to="/entrar" className="underline">
                    Entra con tu cuenta
                  </Link>{' '}
                  para ver aquí tus telas y las prendas y bocetos de tu taller.
                </p>
              )}
              {idTaller > 0 && !elegida && (
                <p role="status">Esa prenda del taller no está disponible. Elige otra.</p>
              )}
              {elegida && !prendaEscena && !ensayo && (
                <p role="status">
                  {silueta?.id === elegida.id && silueta.error
                    ? silueta.error
                    : 'Cortando las piezas de la prenda…'}
                </p>
              )}
              {elegida && colocar === 'bottom' && !ensayo && (
                <p className="text-sm text-ink-60">
                  El maniquí no tiene piernas: un pantalón cuelga de la cintura, con las perneras
                  vacías.
                </p>
              )}
              {(!ensayo || malla) && prendaEscena && (
                <Escenario
                  telas={visibles}
                  prenda={prendaEscena}
                  talla={talla}
                  regla={regla}
                  caida={ensayo ? malla : undefined}
                />
              )}
              {!comparar && primera && (primera.own || user?.is_admin) && (
                <Calibracion
                  key={primera.id}
                  tela={primera}
                  onGuardar={(ficha) =>
                    setCatalogo((actual) => actual.map((t) => (t.id === ficha.id ? ficha : t)))
                  }
                />
              )}
              <ul className="space-y-1 text-sm text-ink-60">
                {visibles.map((t, i) => {
                  const f = fisicaDe(t)
                  return (
                    <li key={i}>
                      {t.name} ·{' '}
                      {t.weight_gsm ? t.weight_gsm + ' g/m² · ' : 'sin gramaje en la ficha · '}
                      {t.tile_width_cm
                        ? `Ancho del mosaico: ${t.tile_width_cm.toLocaleString('es')} cm`
                        : 'Tamaño del estampado sin medir: escala aproximada'}
                      {!ensayo &&
                        ` · Cae con la rigidez de referencia de ${f.referencia} (longitud de flexión ${f.longitudFlexionCm.toLocaleString('es')} cm)` +
                          (f.punto ? ', y cede como un tejido de punto' : '')}
                    </li>
                  )
                })}
              </ul>
              {!ensayo && (
                <p className="text-sm text-ink-60">
                  La tela se simula con su peso real (el gramaje de la ficha) y una rigidez
                  aproximada según el tipo de tejido, ajustada para que pase el ensayo de voladizo
                  de Peirce. No se resuelve el choque de la tela consigo misma.{' '}
                  {base === 'falda' || base === 'vestido'
                    ? 'La prenda va prendida al maniquí por el escote, o por la cintura si es una falda.'
                    : 'La prenda se corta en dos piezas planas, delantero y espalda, que se cosen por los costados y los hombros y se prenden por el escote o la cintura.'}
                  {elegida &&
                    ' Su forma sale de la silueta de la prenda y su tamaño, de ajustarla al maniquí: la foto no dice cuánto mide.'}
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}

function Calibracion({ tela, onGuardar }: { tela: Fabric; onGuardar: (ficha: Fabric) => void }) {
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  return (
    <details className="text-sm">
      <summary className="cursor-pointer underline">Calibrar el estampado</summary>
      <form
        className="mt-3 flex flex-wrap items-end gap-3"
        onSubmit={async (evento) => {
          evento.preventDefault()
          const valor = new FormData(evento.currentTarget).get('ancho')
          const ancho = valor ? Number(valor) : null
          setGuardando(true)
          setMensaje('')
          try {
            const ficha = tela.own
              ? await updateMyFabric(tela.id, { tile_width_cm: ancho })
              : await calibrarTelaCatalogo(tela.id, ancho)
            onGuardar(ficha)
            setMensaje('Escala guardada.')
          } catch (error) {
            setMensaje(error instanceof Error ? error.message : 'No se pudo guardar la escala.')
          } finally {
            setGuardando(false)
          }
        }}
      >
        {tela.texture_url && (
          <img
            src={tela.texture_url}
            alt={`Una repetición completa de ${tela.name}`}
            className="h-20 w-20 object-contain"
          />
        )}
        <label>
          Ancho que ocupa este mosaico en la tela real (cm)
          <input
            name="ancho"
            type="number"
            min="0.0001"
            max="999999"
            step="0.0001"
            className="campo block"
            defaultValue={tela.tile_width_cm ?? ''}
          />
        </label>
        <button type="submit" disabled={guardando} className="btn-ghost">
          {guardando ? 'Guardando…' : 'Guardar escala'}
        </button>
      </form>
      <p role="status">{mensaje}</p>
    </details>
  )
}
