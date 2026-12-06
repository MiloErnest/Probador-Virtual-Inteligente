/**
 * El probador: tu foto, con una prenda de tu taller puesta.
 *
 * NO ES UN FLUJO APARTE
 * ---------------------
 * La prenda sale del taller: una prueba de tela —y entonces se usa la imagen
 * que ya se generó, no una nueva— o una prenda subida tal cual. Subir una
 * prenda nueva desde aquí usa el mismo `POST /garment-uploads` del taller, con
 * su recorte, y queda en el taller para probarle telas después.
 *
 * Antes esta pantalla era una cámara en vivo con su propio catálogo de ropa.
 * Se retiró: lo que se pedía era ver a una persona real, en su postura, con la
 * prenda que ha elegido para su tela.
 *
 * LO QUE SE DICE ANTES DE SUBIR LA FOTO
 * -------------------------------------
 * Que la foto sale del servidor hacia Hugging Face, y que del resultado solo se
 * toma la prenda. Lo primero porque es una foto de una persona; lo segundo
 * porque es la garantía que hace útil el resultado.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { EmptyBlock, ErrorBlock, LoadingBlock, Notice } from '@/components/StateBlocks'
import { useAncla } from '@/hooks/useAncla'
import BotonCompartir from '@/components/BotonCompartir'
import { useAnunciarCambios } from '@/hooks/useAnunciarCambios'
import { useApi } from '@/hooks/useApi'
import {
  createTryOn,
  deletePersonPhoto,
  deleteTryOn,
  downloadUrls,
  fetchFabricsToTry,
  fetchGarmentUploads,
  fetchPersonPhotos,
  fetchTrials,
  fetchTryOns,
  uploadGarment,
  uploadPersonPhoto,
} from '@/services/endpoints'
import {
  CATEGORY_LABELS,
  type GarmentCategory,
  type GarmentUpload,
  type PersonPhoto,
  type Trial,
  type TryOn,
} from '@/types'

/** Cada cuánto se pregunta por una prueba en marcha. */
/**
 * El modelo que vistió a la persona, con su nombre de verdad (Ep11-Hu27). La
 * prueba guarda el identificador del proveedor; uno que no esté aquí se
 * enseña tal cual, nunca se oculta.
 */
const NOMBRES_DE_MODELO: Record<string, string> = {
  'fashn-vton-1.5': 'FASHN VTON 1.5',
}

function nombreDelModelo(proveedor: string): string {
  return NOMBRES_DE_MODELO[proveedor] ?? proveedor
}

const SONDEO_MS = 2000
/** Por encima del corte del modelo en el backend (240 s) más el análisis. */
const CORTE_MS = 300_000

/** La prenda elegida: de una prueba de tela, o subida tal cual. */
type Eleccion = { tipo: 'prueba'; id: number } | { tipo: 'prenda'; id: number }

export default function ProbadorPage() {
  const [params] = useSearchParams()

  const fotosFetcher = useCallback((signal: AbortSignal) => fetchPersonPhotos(signal), [])
  const fotos = useApi(fotosFetcher)
  const prendasFetcher = useCallback((signal: AbortSignal) => fetchGarmentUploads(signal), [])
  const prendas = useApi(prendasFetcher)
  const pruebasTelaFetcher = useCallback((signal: AbortSignal) => fetchTrials({ signal }), [])
  const pruebasTela = useApi(pruebasTelaFetcher)
  const telasFetcher = useCallback((signal: AbortSignal) => fetchFabricsToTry(signal), [])
  const telas = useApi(telasFetcher)
  const probadasFetcher = useCallback((signal: AbortSignal) => fetchTryOns(signal), [])
  const probadasIniciales = useApi(probadasFetcher)

  // `/probador#autorizacion`, `#parte-del-cuerpo` y `#tus-pruebas` llegan a su sección cuando ya
  // ha cargado lo que va encima (fotos, prendas y pruebas).
  useAncla(!fotos.loading && !prendas.loading && !probadasIniciales.loading)

  const [foto, setFoto] = useState<number | null>(null)
  const [eleccion, setEleccion] = useState<Eleccion | null>(() => {
    const prueba = Number(params.get('prueba'))
    const prenda = Number(params.get('prenda'))
    if (prueba) return { tipo: 'prueba', id: prueba }
    if (prenda) return { tipo: 'prenda', id: prenda }
    return null
  })
  const [categoria, setCategoria] = useState<GarmentCategory>('top')
  // `?parte=top|bottom|full` elige la parte del cuerpo de entrada, en vez de la
  // que propone la forma; solo la primera vez. Sirve para enlazar a una prueba
  // concreta (y para enseñar el aviso de Ep11-Hu20 sin tocar nada).
  const parteDeLaUrl = useRef<string | null>(params.get('parte'))
  const [probadas, setProbadas] = useState<TryOn[]>([])
  // Ep14-Hu3: que el lector de pantalla diga cuándo termina o falla una prueba.
  useAnunciarCambios(
    probadas,
    useCallback(() => 'La prueba en tu foto', []),
  )
  const [fallo, setFallo] = useState<string | null>(null)
  const [lanzando, setLanzando] = useState(false)

  useEffect(() => {
    if (probadasIniciales.data) setProbadas(probadasIniciales.data)
  }, [probadasIniciales.data])

  // La foto más reciente, elegida de entrada: casi siempre es la que se quiere.
  useEffect(() => {
    if (foto === null && fotos.data && fotos.data.length > 0) setFoto(fotos.data[0].id)
  }, [fotos.data, foto])

  const prendaPorId = useMemo(
    () => new Map((prendas.data ?? []).map((p) => [p.id, p] as const)),
    [prendas.data],
  )
  const nombreDeTela = useMemo(
    () => new Map((telas.data ?? []).map((t) => [t.id, t.name] as const)),
    [telas.data],
  )
  const conTela = useMemo(
    () => (pruebasTela.data ?? []).filter((p) => p.status === 'completed' && p.output_image_url),
    [pruebasTela.data],
  )

  // Qué lleva puesto cada resultado, dicho con palabras (Ep14-Hu5): el texto
  // alternativo decía solo «Con la prenda puesta».
  const queLlevaPuesto = useCallback(
    (probada: TryOn): string => {
      const prueba = (pruebasTela.data ?? []).find((p) => p.id === probada.fabric_trial_id)
      const prenda = prendaPorId.get(prueba?.garment_upload_id ?? probada.garment_upload_id ?? -1)
      const tela = prueba ? nombreDeTela.get(prueba.fabric_id) : undefined
      const nombre = prenda?.name ?? 'la prenda'
      return tela ? `${nombre} con ${tela}` : nombre
    },
    [pruebasTela.data, prendaPorId, nombreDeTela],
  )

  const prendaElegida = useMemo(() => {
    if (!eleccion) return undefined
    return eleccion.tipo === 'prenda'
      ? prendaPorId.get(eleccion.id)
      : prendaPorId.get(conTela.find((p) => p.id === eleccion.id)?.garment_upload_id ?? -1)
  }, [eleccion, prendaPorId, conTela])

  // Al elegir prenda se propone la categoría por su FORMA (Ep11-Hu19): el
  // servidor la mide en el recorte. El nombre solo decide si la forma no lo
  // tiene claro: las prendas se llaman como su archivo («d5ac79….jpg»). Es
  // una propuesta: se ve y se cambia con un toque.
  useEffect(() => {
    if (!prendaElegida) return
    const parte = parteDeLaUrl.current
    parteDeLaUrl.current = null
    if (parte && parte in CATEGORY_LABELS) {
      setCategoria(parte as GarmentCategory)
      return
    }
    setCategoria(prendaElegida.shape_category ?? adivinarCategoria(prendaElegida.name))
  }, [prendaElegida])

  // Ep11-Hu20: si la categoría elegida no es la que dice la forma, se avisa
  // ANTES de gastar una prueba de la cuota. No bloquea.
  const formaDistinta =
    prendaElegida?.shape_category && prendaElegida.shape_category !== categoria
      ? prendaElegida.shape_category
      : null

  const enMarcha = probadas.some((p) => p.status === 'pending' || p.status === 'processing')

  useEffect(() => {
    if (!enMarcha) return
    const empezado = Date.now()
    const controlador = new AbortController()
    let activo = true
    const temporizador = window.setInterval(async () => {
      if (Date.now() - empezado > CORTE_MS) {
        window.clearInterval(temporizador)
        if (activo) setFallo('La prueba está tardando demasiado. Recarga la página en un rato.')
        return
      }
      try {
        const frescas = await fetchTryOns(controlador.signal)
        if (activo) setProbadas(frescas)
      } catch {
        // Un corte puntual de red no debe abortar el sondeo.
      }
    }, SONDEO_MS)
    return () => {
      activo = false
      controlador.abort()
      window.clearInterval(temporizador)
    }
  }, [enMarcha])

  async function probar() {
    if (foto === null || eleccion === null) return
    setFallo(null)
    setLanzando(true)
    try {
      const nueva = await createTryOn({
        personPhotoId: foto,
        category: categoria,
        ...(eleccion.tipo === 'prueba'
          ? { fabricTrialId: eleccion.id }
          : { garmentUploadId: eleccion.id }),
      })
      setProbadas((actuales) => [nueva, ...actuales])
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo lanzar la prueba.')
    } finally {
      setLanzando(false)
    }
  }

  /**
   * La misma foto con la misma prenda, otra vez. El servidor usa otra semilla
   * para cada prueba, así que sale otra variante: sirve cuando el modelo se ha
   * inventado algo —un cordón, un collar— que no está en la prenda.
   */
  async function otraVariante(probada: TryOn) {
    setFallo(null)
    try {
      const nueva = await createTryOn({
        personPhotoId: probada.person_photo_id,
        category: probada.category,
        ...(probada.fabric_trial_id !== null
          ? { fabricTrialId: probada.fabric_trial_id }
          : { garmentUploadId: probada.garment_upload_id ?? undefined }),
      })
      setProbadas((actuales) => [nueva, ...actuales])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo lanzar la prueba.')
    }
  }

  async function borrarProbada(id: number) {
    try {
      await deleteTryOn(id)
      setProbadas((actuales) => actuales.filter((p) => p.id !== id))
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo borrar.')
    }
  }

  async function borrarFoto(id: number) {
    try {
      await deletePersonPhoto(id)
      if (foto === id) setFoto(null)
      setProbadas((actuales) => actuales.filter((p) => p.person_photo_id !== id))
      fotos.reload()
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo borrar la foto.')
    }
  }

  const listo = foto !== null && eleccion !== null

  return (
    <div className="wrap space-y-12">
      <header>
        <p className="rotulo">Probador</p>
        <div className="mt-4 border-b border-ink-10 pb-6">
          <h1 className="font-display text-titulo">Pruébatela</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-60">
            Sube una foto tuya y elige una prenda de tu taller, con la tela que escogiste. La prenda
            es exactamente la de tu prueba de tela: no se vuelve a dibujar. Da igual la postura: de
            pie, sentada, de lado.
          </p>
        </div>
      </header>

      <Notice title="Qué pasa con tu foto">
        <p>
          Se guarda sin metadatos: ni la ubicación ni el teléfono. Para vestirte se envía a{' '}
          <strong className="font-medium">FASHN VTON</strong>, un modelo abierto que corre en
          Hugging Face.
        </p>
        <p>
          Del resultado solo se toma la prenda, y la piel que la prenda nueva destapa o tapa. Tu
          cara, tu pelo, el resto de tu ropa y el fondo son los de tu foto original, píxel a píxel.
          Es gratis, con un número limitado de pruebas al día, y tarda alrededor de medio minuto.
        </p>
      </Notice>

      {fallo && <ErrorBlock title="Algo ha fallado" detail={fallo} />}

      <section className="space-y-4">
        <h2 className="rotulo">1 · Tu foto</h2>
        <ElegirFoto
          fotos={fotos.data}
          cargando={fotos.loading}
          error={fotos.error}
          elegida={foto}
          onElegir={setFoto}
          onBorrar={borrarFoto}
          onSubida={(nueva) => {
            setFoto(nueva.id)
            fotos.reload()
          }}
          onFallo={setFallo}
        />
      </section>

      <section className="space-y-4">
        <h2 className="rotulo">2 · La prenda</h2>
        <ElegirPrenda
          conTela={conTela}
          prendas={prendas.data}
          cargando={prendas.loading || pruebasTela.loading}
          nombreDeTela={nombreDeTela}
          prendaPorId={prendaPorId}
          elegida={eleccion}
          onElegir={setEleccion}
          onSubida={(nueva) => {
            setEleccion({ tipo: 'prenda', id: nueva.id })
            prendas.reload()
          }}
          onFallo={setFallo}
        />
      </section>

      <section id="parte-del-cuerpo" className="scroll-mt-28 space-y-4">
        <h2 className="rotulo">3 · Qué parte del cuerpo cubre</h2>
        <div role="radiogroup" className="flex flex-wrap gap-2">
          {(Object.keys(CATEGORY_LABELS) as GarmentCategory[]).map((valor) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={categoria === valor}
              onClick={() => setCategoria(valor)}
              className={`rounded-full border px-4 py-1.5 text-sm transition ${
                categoria === valor
                  ? 'border-ink bg-ink text-paper'
                  : 'border-ink-20 text-ink-60 hover:border-ink hover:text-ink'
              }`}
            >
              {CATEGORY_LABELS[valor]}
            </button>
          ))}
        </div>
        <p className="text-xs text-ink-60">
          Decide qué ropa de tu foto se cambia: una camisa no toca el pantalón; un vestido sustituye
          las dos.
          {prendaElegida?.shape_category && !formaDistinta && (
            <> Propuesta por la forma de la prenda.</>
          )}
        </p>
        {formaDistinta && (
          <div
            role="alert"
            className="max-w-2xl border-l-2 border-ink pl-4 text-sm leading-relaxed"
          >
            <p className="font-medium">
              Por su forma, esta prenda parece «{CATEGORY_LABELS[formaDistinta]}».
            </p>
            <p className="text-ink-80">
              {AVISO_DE_CATEGORIA[categoria][formaDistinta]} Puedes probarla igual, pero gastará una
              prueba de tu cuota.{' '}
              <button
                type="button"
                className="underline underline-offset-4"
                onClick={() => setCategoria(formaDistinta)}
              >
                Usar «{CATEGORY_LABELS[formaDistinta]}»
              </button>
            </p>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t border-ink-10 pt-6">
        <button
          type="button"
          className="btn-primary"
          disabled={!listo || lanzando}
          onClick={probar}
        >
          {lanzando ? 'Enviando…' : 'Probármela'}
        </button>
        {!listo && (
          <p className="text-sm text-ink-60">
            {foto === null ? 'Falta tu foto.' : 'Falta elegir la prenda.'}
          </p>
        )}
      </div>

      <section id="tus-pruebas" className="scroll-mt-28 space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="rotulo">Tus pruebas</h2>
          {enMarcha && (
            <span className="text-xs text-ink-60">Vistiendo… (alrededor de medio minuto)</span>
          )}
        </div>
        {probadasIniciales.loading ? (
          <LoadingBlock label="Cargando tus pruebas…" />
        ) : probadas.length === 0 ? (
          <EmptyBlock
            title="Todavía no te has probado nada"
            detail="Elige tu foto y una prenda arriba. El resultado aparece aquí, junto a tu foto original."
          />
        ) : (
          <ul className="space-y-8">
            {probadas.map((probada) => (
              <ResultadoDePrueba
                key={probada.id}
                probada={probada}
                llevaPuesto={queLlevaPuesto(probada)}
                onBorrar={borrarProbada}
                onOtraVariante={otraVariante}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Qué pasará si se prueba con una categoría que no es la de su forma (Ep11-Hu20). */
const AVISO_DE_CATEGORIA: Record<GarmentCategory, Partial<Record<GarmentCategory, string>>> = {
  top: {
    full: 'Probada como parte de arriba, el modelo solo ve tu torso: el vestido saldrá cortado a la altura de una blusa.',
    bottom: 'Probada como parte de arriba, el modelo la pondrá en tu torso.',
  },
  bottom: {
    top: 'Probada como parte de abajo, el modelo la pondrá en tus piernas.',
    full: 'Probada como parte de abajo, el vestido sustituirá solo tu pantalón o tu falda, y tu camiseta se quedará.',
  },
  full: {
    top: 'Probada como vestido, se cambiará también tu pantalón o tu falda, y el modelo puede alargarla.',
    bottom: 'Probada como vestido, se cambiará también tu camiseta.',
  },
}

/** Propone la categoría por el nombre de la prenda, si la forma no lo dice. */
function adivinarCategoria(nombre: string): GarmentCategory {
  const texto = nombre.toLowerCase()
  if (/vestido|mono\b|enterizo|jumpsuit|dress/.test(texto)) return 'full'
  if (/pantal|falda|vaquero|jean|short|bermuda|skirt/.test(texto)) return 'bottom'
  return 'top'
}

function ElegirFoto({
  fotos,
  cargando,
  error,
  elegida,
  onElegir,
  onBorrar,
  onSubida,
  onFallo,
}: {
  fotos: PersonPhoto[] | null
  cargando: boolean
  error: string | null
  elegida: number | null
  onElegir: (id: number) => void
  onBorrar: (id: number) => void
  onSubida: (foto: PersonPhoto) => void
  onFallo: (mensaje: string) => void
}) {
  const entrada = useRef<HTMLInputElement | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  // Ep5-Hu8: la autorización es previa y expresa, y se pide cada vez.
  const [autorizo, setAutorizo] = useState(false)

  async function subir(archivo: File | undefined) {
    if (!archivo) return
    setSubiendo(true)
    try {
      onSubida(await uploadPersonPhoto(archivo, autorizo))
      setAutorizo(false)
    } catch (causa) {
      onFallo(causa instanceof Error ? causa.message : 'No se pudo subir la foto.')
    } finally {
      setSubiendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  if (cargando && !fotos) return <LoadingBlock label="Cargando tus fotos…" />
  if (error) return <ErrorBlock title="No se pudieron cargar tus fotos" detail={error} />

  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
        <li>
          <button
            type="button"
            onClick={() => entrada.current?.click()}
            disabled={subiendo || !autorizo}
            title={autorizo ? undefined : 'Primero marca la autorización de abajo'}
            className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded border border-dashed border-ink-20 text-center text-xs text-ink-60 transition hover:border-ink hover:text-ink disabled:opacity-40"
          >
            <span className="text-2xl leading-none">+</span>
            {subiendo ? 'Subiendo…' : autorizo ? 'Subir una foto' : 'Autoriza abajo para subir'}
          </button>
          <input
            ref={entrada}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => subir(e.target.files?.[0])}
          />
        </li>
        {(fotos ?? []).map((f) => (
          <li key={f.id} className="space-y-1">
            <button
              type="button"
              aria-pressed={elegida === f.id}
              onClick={() => onElegir(f.id)}
              className={`block aspect-[3/4] w-full overflow-hidden rounded border-2 transition ${
                elegida === f.id ? 'border-ink' : 'border-transparent hover:border-ink-20'
              }`}
            >
              {f.image_url && (
                <img src={f.image_url} alt="Tu foto" className="h-full w-full object-cover" />
              )}
            </button>
            <div className="flex items-center justify-between px-0.5 text-[11px]">
              <span className={elegida === f.id ? 'font-medium' : 'text-ink-60'}>
                {elegida === f.id ? 'Elegida' : ' '}
              </span>
              <button
                type="button"
                onClick={() => onBorrar(f.id)}
                className="text-ink-60 underline underline-offset-4 hover:text-ink"
              >
                Borrar
              </button>
            </div>
          </li>
        ))}
      </ul>
      <label
        id="autorizacion"
        className="flex max-w-2xl scroll-mt-28 items-start gap-3 text-xs leading-relaxed text-ink-80"
      >
        <input
          type="checkbox"
          checked={autorizo}
          onChange={(e) => setAutorizo(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-black"
        />
        <span>
          <strong className="font-medium">Autorizo el tratamiento de mi foto</strong> para probarme
          prendas: se guarda en este servidor sin metadatos, se envía a Hugging Face (FASHN VTON)
          solo para vestirme, y la puedo borrar cuando quiera con el botón «Borrar», que borra
          también sus pruebas. Ley 1581 de 2012.
        </span>
      </label>
      <p className="text-xs leading-relaxed text-ink-60">
        De cuerpo entero o de medio cuerpo, con la ropa que te quieras cambiar a la vista.
      </p>
    </div>
  )
}

function ElegirPrenda({
  conTela,
  prendas,
  cargando,
  nombreDeTela,
  prendaPorId,
  elegida,
  onElegir,
  onSubida,
  onFallo,
}: {
  conTela: Trial[]
  prendas: GarmentUpload[] | null
  cargando: boolean
  nombreDeTela: Map<number, string>
  prendaPorId: Map<number, GarmentUpload>
  elegida: Eleccion | null
  onElegir: (e: Eleccion) => void
  onSubida: (prenda: GarmentUpload) => void
  onFallo: (mensaje: string) => void
}) {
  const [pestana, setPestana] = useState<'tela' | 'tal-cual'>(
    elegida?.tipo === 'prenda' ? 'tal-cual' : 'tela',
  )
  const entrada = useRef<HTMLInputElement | null>(null)
  const [subiendo, setSubiendo] = useState(false)

  async function subir(archivo: File | undefined) {
    if (!archivo) return
    setSubiendo(true)
    try {
      // El mismo alta que en el taller: se recorta y se queda allí para
      // probarle telas después.
      const nombre = archivo.name.replace(/\.[a-z0-9]+$/i, '')
      onSubida(await uploadGarment(nombre, 'photo', archivo))
      setPestana('tal-cual')
    } catch (causa) {
      onFallo(causa instanceof Error ? causa.message : 'No se pudo subir la prenda.')
    } finally {
      setSubiendo(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  if (cargando && !prendas) return <LoadingBlock label="Cargando tu taller…" />

  const esta = (e: Eleccion) => elegida?.tipo === e.tipo && elegida.id === e.id

  return (
    <div className="space-y-4">
      <div role="tablist" className="inline-flex rounded border border-ink p-0.5">
        {(
          [
            ['tela', `Con tela (${conTela.length})`],
            ['tal-cual', `Tal cual (${prendas?.length ?? 0})`],
          ] as const
        ).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={pestana === valor}
            onClick={() => setPestana(valor)}
            className={`rounded-sm px-3 py-1.5 text-xs font-medium transition ${
              pestana === valor ? 'bg-ink text-paper' : 'text-ink-60 hover:text-ink'
            }`}
          >
            {texto}
          </button>
        ))}
      </div>

      {pestana === 'tela' ? (
        conTela.length === 0 ? (
          <EmptyBlock
            title="Aún no has probado telas"
            detail="Prueba una tela sobre una prenda en tu taller y aparecerá aquí, tal como salió."
            action={
              <Link to="/taller" className="btn-ghost">
                Ir a mi taller
              </Link>
            }
          />
        ) : (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
            {conTela.map((p) => (
              <Miniatura
                key={p.id}
                imagen={p.output_image_url}
                titulo={nombreDeTela.get(p.fabric_id) ?? `Tela ${p.fabric_id}`}
                detalle={prendaPorId.get(p.garment_upload_id)?.name}
                elegida={esta({ tipo: 'prueba', id: p.id })}
                onElegir={() => onElegir({ tipo: 'prueba', id: p.id })}
              />
            ))}
          </ul>
        )
      ) : (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
          <li>
            <button
              type="button"
              onClick={() => entrada.current?.click()}
              disabled={subiendo}
              className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 rounded border border-dashed border-ink-20 px-2 text-center text-xs text-ink-60 transition hover:border-ink hover:text-ink disabled:opacity-50"
            >
              <span className="text-2xl leading-none">+</span>
              {subiendo ? 'Subiendo y recortando…' : 'Subir una prenda'}
            </button>
            <input
              ref={entrada}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => subir(e.target.files?.[0])}
            />
          </li>
          {/* Un boceto sin prenda generada todavía no se puede poner. */}
          {(prendas ?? [])
            .filter((p) => p.status === 'ready')
            .map((p) => (
              <Miniatura
                key={p.id}
                imagen={p.image_url}
                titulo={p.name}
                detalle={p.kind === 'sketch' ? 'De boceto' : undefined}
                elegida={esta({ tipo: 'prenda', id: p.id })}
                onElegir={() => onElegir({ tipo: 'prenda', id: p.id })}
              />
            ))}
        </ul>
      )}
    </div>
  )
}

function Miniatura({
  imagen,
  titulo,
  detalle,
  elegida,
  onElegir,
}: {
  imagen: string | null
  titulo: string
  detalle?: string
  elegida: boolean
  onElegir: () => void
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={elegida}
        onClick={onElegir}
        title={detalle ? `${titulo} · ${detalle}` : titulo}
        className="group block w-full text-left"
      >
        <span
          className={`block aspect-[3/4] overflow-hidden rounded border-2 bg-bone transition ${
            elegida ? 'border-ink' : 'border-transparent group-hover:border-ink-20'
          }`}
        >
          {imagen && (
            <img
              src={imagen}
              alt={titulo}
              loading="lazy"
              className="h-full w-full object-contain"
            />
          )}
        </span>
        <span
          className={`mt-1 block truncate text-[11px] ${elegida ? 'font-medium' : 'text-ink-60'}`}
        >
          {elegida ? `✓ ${titulo}` : titulo}
        </span>
        {detalle && <span className="block truncate text-[10px] text-ink-60">{detalle}</span>}
      </button>
    </li>
  )
}

function ResultadoDePrueba({
  probada,
  llevaPuesto,
  onBorrar,
  onOtraVariante,
}: {
  probada: TryOn
  /** «Camiseta blanca con Vichy rojo»: para los textos alternativos (Ep14-Hu5). */
  llevaPuesto: string
  onBorrar: (id: number) => void
  onOtraVariante: (probada: TryOn) => void
}) {
  const enCurso = probada.status === 'pending' || probada.status === 'processing'
  // Si se borró la prueba de tela o la prenda de origen, ya no hay con qué repetir.
  const repetible =
    !enCurso && (probada.fabric_trial_id !== null || probada.garment_upload_id !== null)

  const [verZona, setVerZona] = useState(false)
  const terminada = probada.status === 'completed' && probada.output_image_url

  return (
    <li className="grid gap-4 border-b border-ink-10 pb-8 sm:grid-cols-[1fr_1fr_140px]">
      <figure className="space-y-2">
        <div className="aspect-[3/4] overflow-hidden rounded border border-ink-10 bg-bone">
          {probada.person_image_url && (
            <img
              src={probada.person_image_url}
              alt="Tu foto, antes de probarte la prenda"
              className="h-full w-full object-contain"
            />
          )}
        </div>
        <figcaption className="text-xs text-ink-60">Tu foto</figcaption>
      </figure>

      <figure className="space-y-2">
        <div className="relative aspect-[3/4] overflow-hidden rounded border border-ink bg-bone">
          {terminada && probada.person_image_url ? (
            <Comparador
              antes={probada.person_image_url}
              despues={probada.output_image_url!}
              zona={verZona ? probada.zone_image_url : null}
              llevaPuesto={llevaPuesto}
            />
          ) : (
            probada.output_image_url && (
              <img
                src={probada.output_image_url}
                alt={`Tu foto con ${llevaPuesto} puesta`}
                className="h-full w-full object-contain"
              />
            )
          )}
          {enCurso && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper/70 backdrop-blur-sm">
              <span className="h-4 w-4 animate-spin rounded-full border border-ink-20 border-t-ink" />
              <span className="text-xs text-ink-60">Vistiendo…</span>
            </div>
          )}
          {probada.status === 'failed' && (
            <div className="absolute inset-0 flex items-center p-5">
              <p className="break-words text-sm leading-relaxed text-ink-80">
                <strong className="block font-medium">No se ha podido.</strong>
                {probada.error_message ?? 'Error desconocido.'}
              </p>
            </div>
          )}
        </div>
        <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
          <span className="font-medium">
            Con la prenda puesta{terminada ? ' · desliza para comparar' : ''}
          </span>
          {terminada && probada.zone_image_url && (
            <button
              type="button"
              aria-pressed={verZona}
              onClick={() => setVerZona((v) => !v)}
              className="text-ink-60 underline underline-offset-4 hover:text-ink"
            >
              {verZona ? 'Ocultar lo que tomó el modelo' : 'Ver lo que tomó el modelo'}
            </button>
          )}
        </figcaption>
      </figure>

      <div className="space-y-3">
        <div className="aspect-[3/4] overflow-hidden rounded border border-ink-10 bg-white">
          {probada.garment_image_url && (
            <img
              src={probada.garment_image_url}
              alt={`La prenda que se envió al modelo: ${llevaPuesto}`}
              className="h-full w-full object-contain"
            />
          )}
        </div>
        <div className="space-y-1 text-[11px] text-ink-60">
          <p className="font-medium text-ink">La prenda, tal cual se envió</p>
          <p>{CATEGORY_LABELS[probada.category]}</p>
          {probada.provider && <p>Modelo: {nombreDelModelo(probada.provider)}</p>}
          {probada.duration_ms !== null && <p>{(probada.duration_ms / 1000).toFixed(0)} s</p>}
          {probada.edited_fraction !== null && (
            <p>
              Del modelo: {(probada.edited_fraction * 100).toFixed(0)}% de la foto. El resto es tu
              foto.
            </p>
          )}
          {probada.discarded_fraction !== null && probada.discarded_fraction >= 0.01 && (
            <p>
              Deshecho: el modelo cambió un {(probada.discarded_fraction * 100).toFixed(0)}% fuera
              de la prenda (fondo, manos); ahí está tu foto original.
            </p>
          )}
        </div>
        {probada.notice && (
          <p className="break-words text-[11px] leading-relaxed text-ink-80">{probada.notice}</p>
        )}
        {repetible && (
          <p className="text-[11px] leading-relaxed text-ink-60">
            ¿Algo que no está en tu prenda? Pide otra variante: el modelo la vuelve a generar de
            otra forma. Gasta una prueba de tu cuota.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {terminada && (
            <a
              href={downloadUrls.tryOn(probada.id)}
              download
              className="accion text-[11px] text-ink underline underline-offset-4"
            >
              Descargar
            </a>
          )}
          {terminada && (
            <BotonCompartir
              url={downloadUrls.tryOn(probada.id)}
              titulo={`Mi prueba: ${llevaPuesto}`}
              className="accion text-[11px] text-ink underline underline-offset-4"
            />
          )}
          {repetible && (
            <button
              type="button"
              onClick={() => onOtraVariante(probada)}
              className="text-[11px] text-ink underline underline-offset-4"
            >
              Otra variante
            </button>
          )}
          <button
            type="button"
            onClick={() => onBorrar(probada.id)}
            className="text-[11px] text-ink-60 underline underline-offset-4 hover:text-ink"
          >
            Quitar
          </button>
        </div>
      </div>
    </li>
  )
}

/**
 * La foto y el resultado, uno encima del otro, con una línea que se desliza
 * (Ep11-Hu22). Los dos tienen el mismo tamaño en píxeles —el resultado ES la
 * foto con la prenda—, así que con `object-contain` en la misma caja quedan
 * alineados. Es un `input range`: ratón, dedo y teclado (flechas) sin código
 * propio para cada uno.
 *
 * `zona` (Ep11-Hu25): lo que viene del modelo, rayado encima. Se usa la zona
 * como MÁSCARA de un rayado en tinta: forma, no color, como el resto de la
 * interfaz.
 */
function Comparador({
  antes,
  despues,
  zona,
  llevaPuesto,
}: {
  antes: string
  despues: string
  zona: string | null
  llevaPuesto: string
}) {
  const [corte, setCorte] = useState(50)
  const mascara = zona
    ? {
        WebkitMaskImage: `url(${zona})`,
        maskImage: `url(${zona})`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        maskMode: 'luminance' as const,
      }
    : undefined
  return (
    <div className="absolute inset-0 select-none">
      <img
        src={despues}
        alt={`Tu foto con ${llevaPuesto} puesta`}
        className="absolute inset-0 h-full w-full object-contain"
      />
      <img
        src={antes}
        alt="Tu foto, para comparar"
        className="absolute inset-0 h-full w-full object-contain"
        style={{ clipPath: `inset(0 ${100 - corte}% 0 0)` }}
      />
      {zona && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            ...mascara,
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(0,0,0,0.75) 0 3px, rgba(255,255,255,0.35) 3px 7px)',
          }}
        />
      )}
      {/* El control va ANTES que la línea y los rótulos para que estos, con
          `peer-focus-visible`, puedan reaccionar a su foco (Ep14-Hu8): el
          control es invisible, y sin esto no se veía cuándo tenía el foco.
          Encima quedan solo cosas que no reciben el ratón. */}
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={corte}
        onChange={(e) => setCorte(Number(e.target.value))}
        aria-label="Comparar tu foto con el resultado"
        aria-valuetext={
          corte <= 0
            ? 'Se ve solo el resultado'
            : corte >= 100
              ? 'Se ve solo tu foto'
              : `${corte}% de tu foto a la izquierda, ${100 - corte}% del resultado a la derecha`
        }
        className="peer absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 w-px bg-paper shadow-[0_0_0_1px_rgba(0,0,0,0.6)] peer-focus-visible:w-1 peer-focus-visible:bg-ink peer-focus-visible:shadow-[0_0_0_2px_#fff]"
        style={{ left: `${corte}%` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-sm peer-focus-visible:ring-2 peer-focus-visible:ring-inset peer-focus-visible:ring-ink"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2 top-2 rounded-sm bg-paper/85 px-1.5 py-0.5 text-[10px]"
      >
        Tu foto
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-2 rounded-sm bg-paper/85 px-1.5 py-0.5 text-[10px]"
      >
        Con la prenda
      </span>
    </div>
  )
}
