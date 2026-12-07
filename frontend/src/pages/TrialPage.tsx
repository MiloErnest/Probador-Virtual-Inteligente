/**
 * Probar telas sobre una prenda, y compararlas.
 *
 * ES LA PANTALLA DEL PRODUCTO
 * ---------------------------
 * Las otras existen para llegar aquí. El Product Vision Board pide cinco
 * cosas, y cuatro ocurren en esta pantalla: elegir tela del catálogo, ver la
 * prenda con ella, comparar opciones lado a lado, y el historial de pruebas.
 *
 * POR QUÉ LA COMPARACIÓN ES UNA REJILLA Y NO UN CARRUSEL
 * ------------------------------------------------------
 * Porque comparar es ver a la vez. Un carrusel obliga a recordar la anterior,
 * y decidir entre cuatro telas de memoria es justo lo que esta herramienta
 * viene a evitar.
 *
 * EL SONDEO
 * ---------
 * Crear una prueba responde 202: el resultado no viene en esa respuesta. Se
 * pregunta cada segundo y medio hasta que esté; casi siempre basta un sondeo.
 *
 * AQUÍ NO HAY IA
 * --------------
 * Las telas se prueban siempre con el retexturizado: exacto, gratis e igual
 * cada vez. Hubo un selector para pedir un acabado generativo, y se quitó: la
 * IA generativa se usa solo para convertir un boceto en prenda, en «Bocetos»,
 * antes de llegar a esta pantalla.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { EmptyBlock, ErrorBlock, LoadingBlock, Notice } from '@/components/StateBlocks'
import { useAncla } from '@/hooks/useAncla'
import BotonCompartir from '@/components/BotonCompartir'
import PedirTela from '@/components/PedirTela'
import { useAnunciarCambios } from '@/hooks/useAnunciarCambios'
import { useApi } from '@/hooks/useApi'
import {
  createTrial,
  deleteTrial,
  downloadUrls,
  repeatTrial,
  updateTrial,
  fetchFabricsToTry,
  fetchGarmentUpload,
  fetchTrials,
} from '@/services/endpoints'
import { GARMENT_KIND_LABELS, TRIAL_METHOD_LABELS, type Fabric, type Trial } from '@/types'

/** Cada cuánto se pregunta por una prueba en marcha. */
const SONDEO_MS = 1500
/** Cuándo dejar de esperar. Una prueba tarda segundos; esto es para un servidor colgado. */
const CORTE_MS = 150_000

export default function TrialPage() {
  const { id } = useParams()
  const prendaId = Number(id)

  const prendaFetcher = useCallback(
    (signal: AbortSignal) => fetchGarmentUpload(prendaId, signal),
    [prendaId],
  )
  const { data: prenda, loading, error } = useApi(prendaFetcher, [prendaId])

  // Se piden todas y se filtran aquí abajo: el retexturizado estampa el mosaico
  // de la tela, y una tela que aún no lo tiene no se puede probar.
  // Catálogo y mis telas: las del taller también se prueban (Ep6-Hu7). Las
  // retiradas vienen solo para que el historial siga sabiendo su nombre.
  const telasFetcher = useCallback((signal: AbortSignal) => fetchFabricsToTry(signal), [])
  const { data: telas } = useApi(telasFetcher)

  const pruebasFetcher = useCallback(
    (signal: AbortSignal) => fetchTrials({ garmentUploadId: prendaId, signal }),
    [prendaId],
  )
  const { data: pruebasIniciales } = useApi(pruebasFetcher, [prendaId])

  const [pruebas, setPruebas] = useState<Trial[]>([])
  const [fallo, setFallo] = useState<string | null>(null)
  const [lanzando, setLanzando] = useState<number | null>(null)

  useEffect(() => {
    if (pruebasIniciales) setPruebas(pruebasIniciales)
  }, [pruebasIniciales])

  // `/taller/4#comparar` lleva directo a la comparación, que va debajo de las
  // telas: se salta cuando las telas y las pruebas ya están pintadas.
  useAncla(Boolean(telas) && Boolean(pruebasIniciales))

  const enMarcha = useMemo(
    () => pruebas.some((p) => p.status === 'pending' || p.status === 'processing'),
    [pruebas],
  )

  // Sondeo. Se relanza la lista entera y no prueba a prueba: son pocas, y una
  // sola petición mantiene la rejilla coherente en lugar de ir actualizándose
  // a trozos.
  useEffect(() => {
    if (!enMarcha) return

    const empezado = Date.now()
    const controlador = new AbortController()
    let activo = true

    const temporizador = window.setInterval(async () => {
      if (Date.now() - empezado > CORTE_MS) {
        window.clearInterval(temporizador)
        if (activo) setFallo('Alguna prueba está tardando demasiado. Recarga la página.')
        return
      }
      try {
        const frescas = await fetchTrials({
          garmentUploadId: prendaId,
          signal: controlador.signal,
        })
        if (activo) setPruebas(frescas)
      } catch {
        // Un corte puntual de red no debe abortar el sondeo.
      }
    }, SONDEO_MS)

    return () => {
      activo = false
      controlador.abort()
      window.clearInterval(temporizador)
    }
  }, [enMarcha, prendaId])

  async function probar(tela: Fabric) {
    setFallo(null)
    setLanzando(tela.id)
    try {
      const prueba = await createTrial({
        garmentUploadId: prendaId,
        fabricId: tela.id,
      })
      setPruebas((actuales) => [prueba, ...actuales])
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo lanzar la prueba.')
    } finally {
      setLanzando(null)
    }
  }

  // Ep9-Hu6: una prueba antigua se repite con el motor de hoy. La antigua se
  // queda: la nueva entra la primera y se marca como la más reciente.
  async function repetir(trialId: number) {
    setFallo(null)
    try {
      const nueva = await repeatTrial(trialId)
      setPruebas((actuales) => [nueva, ...actuales])
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo repetir la prueba.')
    }
  }

  // Ep9-Hu7 y Hu8: elegir y anotar. La respuesta del servidor sustituye a la
  // prueba: lo que se ve es lo que quedó guardado.
  async function actualizar(trialId: number, cambios: { isFavorite?: boolean; notes?: string }) {
    try {
      const nueva = await updateTrial(trialId, cambios)
      setPruebas((actuales) => actuales.map((p) => (p.id === nueva.id ? nueva : p)))
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo guardar.')
    }
  }

  async function borrar(trialId: number) {
    try {
      await deleteTrial(trialId)
      setPruebas((actuales) => actuales.filter((p) => p.id !== trialId))
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo borrar.')
    }
  }

  const porId = useMemo(() => new Map((telas ?? []).map((t) => [t.id, t] as const)), [telas])

  // Ep14-Hu3: que el lector de pantalla diga cuándo termina o falla una prueba.
  useAnunciarCambios(
    pruebas,
    useCallback(
      (p: Trial) => `La prueba con ${porId.get(p.fabric_id)?.name ?? 'la tela'}`,
      [porId],
    ),
  )

  // La más reciente de cada tela, solo cuando hay más de una: es la que se
  // marca, para que al repetir una prueba se sepa cuál es cuál.
  const masRecientes = useMemo(() => {
    const ultima = new Map<number, Trial>()
    const cuantas = new Map<number, number>()
    for (const p of pruebas) {
      cuantas.set(p.fabric_id, (cuantas.get(p.fabric_id) ?? 0) + 1)
      const vista = ultima.get(p.fabric_id)
      if (
        !vista ||
        p.created_at > vista.created_at ||
        (p.created_at === vista.created_at && p.id > vista.id)
      ) {
        ultima.set(p.fabric_id, p)
      }
    }
    return new Set(
      [...ultima.entries()].filter(([tela]) => (cuantas.get(tela) ?? 0) > 1).map(([, p]) => p.id),
    )
  }, [pruebas])

  const telasVisibles = useMemo(
    () => (telas ?? []).filter((t) => t.texture_url && t.active),
    [telas],
  )

  const [soloElegidas, setSoloElegidas] = useState(false)
  // Ep14-Hu6: la comparación también como tabla, para quien no ve las imágenes.
  const [enTabla, setEnTabla] = useState(false)

  // Ep9-Hu11: en el celular, la comparación es un carrusel que se desliza
  // (una prueba por pantalla) y dice en cuál se está. Desde 640 px sigue la
  // cuadrícula lado a lado.
  const carrusel = useRef<HTMLDivElement | null>(null)
  const [diapositiva, setDiapositiva] = useState({ actual: 1, total: 0 })
  const medirCarrusel = useCallback(() => {
    const caja = carrusel.current
    if (!caja) return
    const hijos = [...caja.children] as HTMLElement[]
    const centro = caja.scrollLeft + caja.clientWidth / 2
    let actual = 0
    hijos.forEach((hijo, i) => {
      const suCentro = hijo.offsetLeft + hijo.offsetWidth / 2
      const mejor = hijos[actual]
      if (Math.abs(suCentro - centro) < Math.abs(mejor.offsetLeft + mejor.offsetWidth / 2 - centro))
        actual = i
    })
    setDiapositiva({ actual: actual + 1, total: hijos.length })
  }, [])
  const elegidas = pruebas.filter((p) => p.is_favorite).length
  const pruebasVisibles = soloElegidas ? pruebas.filter((p) => p.is_favorite) : pruebas
  // Las dos primeras pruebas hechas, de telas distintas, las elegidas antes:
  // en 3D se ven sobre la forma de ESTA prenda, con la imagen que salió.
  const pruebas3D = pruebasVisibles
    .filter((p) => p.status === 'completed' && p.output_image_url)
    .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite))
    .filter((p, i, todas) => todas.findIndex((q) => q.fabric_id === p.fabric_id) === i)
    .slice(0, 2)
    .map((p) => p.id)
  // Ep9-Hu9: la lámina admite hasta seis pruebas y prioriza las elegidas.
  const paraLaLamina = [...pruebasVisibles]
    .filter((p) => p.status === 'completed')
    .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite))
    .slice(0, 6)
    .map((p) => p.id)

  if (loading) return <LoadingBlock label="Cargando la prenda…" />

  if (error || !prenda) {
    return (
      <div className="wrap">
        <ErrorBlock
          title="No se pudo cargar la prenda"
          detail={error ?? 'No existe, o no es tuya.'}
          action={
            <Link to="/taller" className="btn-ghost">
              Volver al taller
            </Link>
          }
        />
      </div>
    )
  }

  const lista = prenda.status === 'ready'

  return (
    <div className="wrap space-y-10">
      <header>
        <Link to="/taller" className="rotulo hover:text-ink">
          ← Mi taller
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b border-ink-10 pb-6">
          <div>
            <h1 className="font-display text-titulo">{prenda.name}</h1>
            <p className="mt-2 text-sm text-ink-60">
              {GARMENT_KIND_LABELS[prenda.kind]}
              {prenda.kind === 'sketch' && ' · prenda generada con IA'}
            </p>
          </div>
          <p className="text-sm text-ink-60">
            {pruebas.length} {pruebas.length === 1 ? 'prueba' : 'pruebas'}
          </p>
        </div>
      </header>

      {fallo && <ErrorBlock title="Algo ha fallado" detail={fallo} />}

      {prenda.mask_warning && (
        <Notice title="El recorte de esta prenda no ha salido bien">
          <p>{prenda.mask_warning}</p>
        </Notice>
      )}

      {!lista && (
        <Notice title="Este boceto todavía no tiene su prenda">
          <p>
            Las telas se prueban sobre la prenda, no sobre el dibujo.{' '}
            {prenda.status === 'failed'
              ? (prenda.error_message ?? 'No se pudo generar.')
              : 'La IA la está generando: tarda alrededor de un minuto.'}
          </p>
          <p>
            <Link to="/bocetos" className="font-medium text-ink underline underline-offset-4">
              Ir a Bocetos
            </Link>
          </p>
        </Notice>
      )}

      {lista && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 className="rotulo">Elige una tela</h2>
            <p className="text-[11px] text-ink-60">
              En segundos, gratis, y siempre el mismo resultado.
            </p>
          </div>

          {telas === null ? (
            <LoadingBlock label="Cargando telas…" />
          ) : telasVisibles.length === 0 ? (
            <EmptyBlock
              title="No hay telas que se puedan probar"
              detail="Para estampar una tela hace falta su mosaico, y ninguna lo tiene cargado. Súbelo desde el catálogo."
            />
          ) : (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-8">
              {telasVisibles.map((tela) => (
                <li key={tela.id}>
                  <button
                    type="button"
                    onClick={() => probar(tela)}
                    disabled={lanzando !== null}
                    title={`${tela.name}${tela.composition ? ` · ${tela.composition}` : ''}`}
                    className="group block w-full text-left disabled:opacity-50"
                  >
                    <span
                      className="block aspect-square overflow-hidden rounded border border-ink-10 transition group-hover:border-ink"
                      style={{ backgroundColor: tela.color_hex ?? '#f7f7f5' }}
                    >
                      {tela.texture_url && (
                        <img
                          src={tela.texture_url}
                          alt={tela.accessible_description || tela.name}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </span>
                    <span className="mt-1.5 block truncate text-[11px] leading-tight text-ink-60">
                      {lanzando === tela.id
                        ? 'Lanzando…'
                        : tela.own
                          ? `${tela.name} · mía`
                          : tela.name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section id="comparar" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="rotulo">Comparar</h2>
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2 text-xs">
            {enMarcha && <span className="text-ink-60">Generando…</span>}
            {pruebas.length > 0 && (
              <button
                type="button"
                aria-pressed={enTabla}
                onClick={() => setEnTabla((v) => !v)}
                className="text-ink underline underline-offset-4"
              >
                {enTabla ? 'Ver las imágenes' : 'Ver como tabla'}
              </button>
            )}
            {elegidas > 0 && (
              <button
                type="button"
                aria-pressed={soloElegidas}
                onClick={() => setSoloElegidas((v) => !v)}
                className="text-ink underline underline-offset-4"
              >
                {soloElegidas ? 'Ver todas' : `Solo las elegidas (${elegidas})`}
              </button>
            )}
            {pruebas3D.length === 2 && (
              <Link className="btn-ghost" to={`/3d/comparar?pruebas=${pruebas3D.join(',')}`}>
                Ver estas telas en 3D
              </Link>
            )}
            {paraLaLamina.length > 0 && (
              <a
                href={downloadUrls.sheet(paraLaLamina)}
                download
                title="Una imagen con estas telas lado a lado y su nombre, para enviarla"
                className="btn-ghost"
              >
                Descargar lámina ({paraLaLamina.length})
              </a>
            )}
          </div>
        </div>

        {pruebas.length === 0 ? (
          <EmptyBlock
            title="Todavía no has probado ninguna tela"
            detail="Elige una arriba. La primera tarda menos de un segundo."
          />
        ) : enTabla ? (
          <TablaDeComparacion prenda={prenda.name} pruebas={pruebasVisibles} porId={porId} />
        ) : (
          <>
            <p className="text-xs text-ink-60 sm:hidden" aria-hidden>
              {diapositiva.total > 0 &&
                `${diapositiva.actual} de ${diapositiva.total} · desliza para ver la siguiente`}
            </p>
            <div
              ref={(caja) => {
                carrusel.current = caja
                if (caja && diapositiva.total !== caja.children.length)
                  window.requestAnimationFrame(medirCarrusel)
              }}
              onScroll={medirCarrusel}
              className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-2 [&>*]:w-[85%] [&>*]:shrink-0 [&>*]:snap-center sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 sm:[&>*]:w-auto lg:grid-cols-3 xl:grid-cols-4"
            >
              {/* En una prenda de boceto, el dibujo va antes que nada: es de
                donde salió todo lo demás. */}
              {prenda.sketch_url && (
                <figure className="space-y-2">
                  <div className="aspect-[4/5] overflow-hidden rounded border border-ink-10 bg-bone">
                    <img
                      src={prenda.sketch_url}
                      alt={`Boceto de ${prenda.name}`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <figcaption className="text-xs font-medium">Tu boceto</figcaption>
                </figure>
              )}

              {/* La prenda original va la primera, como referencia. Comparar
                cuatro telas sin ver de qué se partía no dice nada. */}
              {lista && (
                <figure className="space-y-2">
                  <div className="aspect-[4/5] overflow-hidden rounded border border-ink bg-bone">
                    {prenda.image_url && (
                      <img
                        src={prenda.image_url}
                        alt={
                          prenda.kind === 'sketch'
                            ? `Prenda generada por la IA a partir del boceto ${prenda.name}, sin tela probada`
                            : `${prenda.name}, la prenda original, sin tela probada`
                        }
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <figcaption className="text-xs font-medium">
                    {prenda.kind === 'sketch' ? 'Prenda generada' : 'Original'}
                  </figcaption>
                </figure>
              )}

              {pruebasVisibles.map((prueba) => (
                <ResultadoDePrueba
                  key={prueba.id}
                  prueba={prueba}
                  tela={porId.get(prueba.fabric_id)}
                  prendaNombre={prenda.name}
                  masReciente={masRecientes.has(prueba.id)}
                  onRepetir={repetir}
                  onBorrar={borrar}
                  onActualizar={actualizar}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}

/**
 * La comparación como tabla (Ep14-Hu6): lo mismo que las imágenes lado a
 * lado, para quien no las ve. La tela es el encabezado de cada fila, así el
 * lector la repite al moverse por las columnas.
 */
function TablaDeComparacion({
  prenda,
  pruebas,
  porId,
}: {
  prenda: string
  pruebas: Trial[]
  porId: Map<number, Fabric>
}) {
  const ESTADO: Record<Trial['status'], string> = {
    pending: 'En cola',
    processing: 'Generándose',
    completed: 'Lista',
    failed: 'Falló',
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <caption className="mb-3 text-left text-xs text-ink-60">
          Telas probadas en {prenda}: {pruebas.length} {pruebas.length === 1 ? 'prueba' : 'pruebas'}
        </caption>
        <thead>
          <tr className="border-b border-ink text-[11px] uppercase tracking-rotulo text-ink-60">
            <th scope="col" className="py-2 pr-4 font-semibold">
              Tela
            </th>
            <th scope="col" className="py-2 pr-4 font-semibold">
              Cómo es
            </th>
            <th scope="col" className="py-2 pr-4 font-semibold">
              Precio
            </th>
            <th scope="col" className="py-2 pr-4 font-semibold">
              Elegida
            </th>
            <th scope="col" className="py-2 pr-4 font-semibold">
              Nota
            </th>
            <th scope="col" className="py-2 font-semibold">
              Estado
            </th>
          </tr>
        </thead>
        <tbody>
          {pruebas.map((prueba) => {
            const tela = porId.get(prueba.fabric_id)
            return (
              <tr key={prueba.id} className="border-b border-ink-10 align-top">
                <th scope="row" className="py-3 pr-4 font-medium">
                  {tela?.name ?? 'Tela retirada'}
                </th>
                <td className="py-3 pr-4 text-ink-80">
                  {tela ? tela.accessible_description.replace(`${tela.name}: `, '') : '—'}
                </td>
                <td className="py-3 pr-4 tabular-nums">
                  {tela?.price_per_meter != null
                    ? `${tela.price_per_meter.toFixed(2)} ${tela.currency} / m`
                    : 'Sin precio'}
                </td>
                <td className="py-3 pr-4">{prueba.is_favorite ? '★ Sí' : 'No'}</td>
                <td className="py-3 pr-4 text-ink-80">{prueba.notes || 'Sin nota'}</td>
                <td className="py-3">
                  {ESTADO[prueba.status]}
                  {prueba.status === 'failed' && prueba.error_message
                    ? `: ${prueba.error_message}`
                    : ''}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function ResultadoDePrueba({
  prueba,
  tela,
  prendaNombre,
  masReciente,
  onRepetir,
  onBorrar,
  onActualizar,
}: {
  prueba: Trial
  tela: Fabric | undefined
  /** Para decir qué muestra la imagen: la prenda y la tela (Ep14-Hu5). */
  prendaNombre: string
  masReciente: boolean
  onRepetir: (id: number) => void
  onBorrar: (id: number) => void
  onActualizar: (id: number, cambios: { isFavorite?: boolean; notes?: string }) => void
}) {
  const enCurso = prueba.status === 'pending' || prueba.status === 'processing'
  const [nota, setNota] = useState(prueba.notes ?? '')
  const [editandoNota, setEditandoNota] = useState(false)

  return (
    <figure className="space-y-2">
      <div className="relative aspect-[4/5] overflow-hidden rounded border border-ink-10 bg-bone">
        {prueba.output_image_url && (
          <img
            src={prueba.output_image_url}
            alt={`${prendaNombre} con ${tela?.accessible_description ?? 'la tela probada'}`}
            className="h-full w-full object-contain"
          />
        )}

        {masReciente && (
          <span className="pill absolute left-2 top-2 bg-paper/90 backdrop-blur">Más reciente</span>
        )}
        {prueba.is_favorite && (
          <span className="pill absolute right-2 top-2 border-ink bg-ink text-paper">
            ★ Elegida
          </span>
        )}
        {/* En el carrusel del celular (Ep9-Hu11), el nombre de la tela va sobre
            la imagen: deslizando, el pie queda lejos. */}
        {tela && (
          <span
            aria-hidden
            className="pill absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate border-ink-20 bg-paper/90 text-ink backdrop-blur sm:hidden"
          >
            {tela.name}
          </span>
        )}

        {enCurso && (
          <div className="absolute inset-0 flex items-center justify-center bg-paper/70 backdrop-blur-sm">
            <span className="h-4 w-4 animate-spin rounded-full border border-ink-20 border-t-ink" />
          </div>
        )}

        {prueba.status === 'failed' && (
          <div className="absolute inset-0 flex items-center p-4">
            <p className="text-xs leading-relaxed text-ink-80">
              {prueba.error_message ?? 'No se pudo generar.'}
            </p>
          </div>
        )}
      </div>

      <figcaption className="space-y-1">
        <p className="truncate text-xs font-medium">{tela?.name ?? `Tela ${prueba.fabric_id}`}</p>
        <p className="flex flex-wrap gap-x-2 text-[11px] text-ink-60">
          <span>{TRIAL_METHOD_LABELS[prueba.method]}</span>
          {prueba.duration_ms !== null && <span>{prueba.duration_ms} ms</span>}
          {/* Los tokens solo aparecen cuando los hay: que el motor gratis no
              enseñe un «0 tokens» es intencionado, porque la diferencia entre
              gratis y barato es la que hay que ver de un vistazo. */}
          {prueba.tokens_used !== null && <span>{prueba.tokens_used} tokens</span>}
        </p>
        <p className="text-[11px] text-ink-60">
          <time dateTime={prueba.created_at}>
            {new Date(prueba.created_at).toLocaleString('es', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </time>
        </p>

        {tela?.price_per_meter != null && (
          <p className="text-[11px] text-ink-60">
            {tela.price_per_meter.toFixed(2)} {tela.currency}/m
            {tela.reference && ` · ${tela.reference}`}
          </p>
        )}

        {prueba.notice && (
          <p className="text-[11px] leading-relaxed text-ink-80">{prueba.notice}</p>
        )}

        {/* Ep9-Hu8: la nota, para no depender de la memoria. */}
        {editandoNota ? (
          <form
            className="space-y-1"
            onSubmit={(e) => {
              e.preventDefault()
              onActualizar(prueba.id, { notes: nota })
              setEditandoNota(false)
            }}
          >
            <textarea
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              maxLength={500}
              rows={3}
              autoFocus
              aria-label={`Nota de la prueba con ${tela?.name ?? 'esta tela'}`}
              placeholder="Para quién es, qué le pareció…"
              className="w-full rounded border border-ink-20 bg-paper p-2 text-[12px] leading-relaxed focus:border-ink focus:outline-none"
            />
            <div className="flex items-center gap-3 text-[11px]">
              <button type="submit" className="text-ink underline underline-offset-4">
                Guardar nota
              </button>
              <button
                type="button"
                onClick={() => {
                  setNota(prueba.notes ?? '')
                  setEditandoNota(false)
                }}
                className="text-ink-60 underline underline-offset-4"
              >
                Cancelar
              </button>
              <span className="ml-auto text-ink-60">{nota.length}/500</span>
            </div>
          </form>
        ) : (
          prueba.notes && (
            <p className="whitespace-pre-line border-l border-ink-20 pl-2 text-[11px] leading-relaxed text-ink-80">
              {prueba.notes}
            </p>
          )
        )}

        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {/* Ep9-Hu7: elegirla entre las que se comparan. */}
          {prueba.status === 'completed' && (
            <button
              type="button"
              aria-pressed={prueba.is_favorite}
              onClick={() => onActualizar(prueba.id, { isFavorite: !prueba.is_favorite })}
              className="accion text-[11px] text-ink underline underline-offset-4"
            >
              {prueba.is_favorite ? '★ Quitar de elegidas' : '☆ Elegir'}
            </button>
          )}
          {!editandoNota && (
            <button
              type="button"
              onClick={() => setEditandoNota(true)}
              className="accion text-[11px] text-ink underline underline-offset-4"
            >
              {prueba.notes ? 'Editar nota' : 'Anotar'}
            </button>
          )}
          {prueba.status === 'completed' && (
            <a
              href={downloadUrls.trial(prueba.id)}
              download
              className="accion text-[11px] text-ink underline underline-offset-4"
            >
              Descargar
            </a>
          )}
          {prueba.status === 'completed' && (
            <BotonCompartir
              url={downloadUrls.trial(prueba.id)}
              titulo={`${prendaNombre} con ${tela?.name ?? 'la tela probada'}`}
              className="accion text-[11px] text-ink underline underline-offset-4"
            />
          )}
          {/* Ep9-Hu5: la que ha convencido, pedida con su referencia. */}
          {prueba.status === 'completed' && (
            <PedirTela
              trialId={prueba.id}
              telaNombre={tela?.name ?? 'esta tela'}
              className="accion text-[11px] text-ink underline underline-offset-4"
            />
          )}
        </div>

        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {/* A la persona va ESTA imagen, la que se está viendo: el probador
              recorta la prenda de ella en vez de volver a generarla. */}
          {prueba.status === 'completed' && prueba.output_image_url && (
            <Link
              to={`/3d?pruebas=${prueba.id}`}
              className="accion text-[11px] text-ink underline underline-offset-4"
            >
              Verla en 3D
            </Link>
          )}
          {prueba.status === 'completed' && (
            <Link
              to={`/probador?prueba=${prueba.id}`}
              className="accion text-[11px] text-ink underline underline-offset-4"
            >
              Probármela
            </Link>
          )}
          {!enCurso && (
            <button
              type="button"
              onClick={() => onRepetir(prueba.id)}
              title="Otra prueba con la misma prenda y la misma tela, con el motor de hoy. Esta se conserva."
              className="accion text-[11px] text-ink underline underline-offset-4"
            >
              Repetir con el motor de hoy
            </button>
          )}
          <button
            type="button"
            onClick={() => onBorrar(prueba.id)}
            className="accion text-[11px] text-ink-60 underline underline-offset-4 hover:text-ink"
          >
            Quitar
          </button>
        </div>
      </figcaption>
    </figure>
  )
}
