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
  fetchTrial,
  updateMyFabric,
  type Caida,
} from '@/services/endpoints'
import { CATEGORY_LABELS, type Fabric, type GarmentUpload, type Trial } from '@/types'
import Escenario, { type PrendaDelTaller } from './Escenario'
import { IconoPrenda, Opciones, Paso, Tarjeta } from './Controles'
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
  /** Al comparar, qué tela cambia la muestra que se toque: la 1 o la 2. */
  const [hueco, setHueco] = useState(0)
  const [ensayo, setEnsayo] = useState(false)
  const [resultado, setResultado] = useState<{ id: number; malla?: Caida; error?: string }>()
  // Pruebas de tela del taller (`?pruebas=12` o `?pruebas=12,15` al comparar):
  // su prenda, su tela y la imagen que salió, puesta sobre la forma.
  const idsPruebas = parametros.get('pruebas') ?? ''
  const [pruebas, setPruebas] = useState<{ ids: string; lista?: Trial[]; error?: string }>()
  const conPruebas = pruebas?.ids === idsPruebas && pruebas.lista?.length ? pruebas.lista : null
  const valorPrenda = conPruebas
    ? 'taller-' + conPruebas[0].garment_upload_id
    : (parametros.get('prenda') ?? 'camiseta')
  const base = prendas.find((p) => p === valorPrenda)
  const idTaller = Number(/^taller-(\d+)$/.exec(valorPrenda)?.[1] ?? 0)
  const prenda = base ?? (idTaller ? valorPrenda : 'camiseta')
  const [delTaller, setDelTaller] = useState<GarmentUpload[]>([])
  const [silueta, setSilueta] = useState<{ id: number; silueta?: Silueta; error?: string }>()
  const elegida = delTaller.find((g) => g.id === idTaller)
  const colocar =
    COLOCAR.find((c) => c === parametros.get('colocar')) ?? elegida?.shape_category ?? 'full'
  // Con qué se viste: la tela elegida, la foto de la prenda o la imagen de la prueba.
  const vestir =
    parametros.get('foto') === '1'
      ? 'foto'
      : parametros.get('foto') === 'prueba' || (conPruebas && !parametros.get('foto'))
        ? conPruebas
          ? 'prueba'
          : 'tela'
        : 'tela'
  // Tal como es (la forma desde la foto) o cosida y con caída simulada.
  const fiel = parametros.get('forma') !== 'caida'
  const talla = (Object.keys(tallas).find((t) => t === parametros.get('talla')) ?? 'M') as Talla
  const clave = comparar ? 'telas' : 'tela'
  const ids = conPruebas ? conPruebas.map((p) => p.fabric_id).join(',') : parametros.get(clave)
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
    if (!idsPruebas || !user) return
    const ac = new AbortController()
    const lista = idsPruebas
      .split(',')
      .map(Number)
      .filter((n) => n > 0)
      .slice(0, comparar ? 2 : 1)
    Promise.all(lista.map((id) => fetchTrial(id, ac.signal)))
      .then((t) => {
        if (ac.signal.aborted) return
        const hechas = t.filter((x) => x.status === 'completed' && x.output_image_url)
        setPruebas(
          hechas.length && hechas.every((x) => x.garment_upload_id === hechas[0].garment_upload_id)
            ? { ids: idsPruebas, lista: hechas }
            : { ids: idsPruebas, error: 'Esas pruebas de tela no están disponibles.' },
        )
      })
      .catch((e) => !ac.signal.aborted && setPruebas({ ids: idsPruebas, error: e.message }))
    return () => ac.abort()
  }, [idsPruebas, user, comparar])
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
      fiel,
      imagen: elegida.image_url,
      fotos: Array.from({ length: comparar ? 2 : 1 }, (_, i) =>
        vestir === 'foto'
          ? elegida.image_url
          : vestir === 'prueba'
            ? (conPruebas?.[i]?.output_image_url ?? null)
            : null,
      ),
    }
  }, [base, elegida, silueta, colocar, fiel, vestir, conPruebas, comparar])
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
  /** Fuera de las pruebas: lo que elige quien mira manda sobre el enlace. */
  function sinPruebas(p: URLSearchParams) {
    if (!conPruebas) return
    p.delete('pruebas')
    p.set('prenda', valorPrenda)
    p.set(clave, conPruebas.map((x) => x.fabric_id).join(','))
    if (p.get('foto') === 'prueba') p.delete('foto')
  }
  function guardar(k: string, v: string) {
    const p = new URLSearchParams(parametros)
    if (k === clave || k === 'prenda' || (k === 'foto' && v !== 'prueba')) sinPruebas(p)
    p.set(k, v)
    cambiar(p, { replace: true })
  }
  function enlace(ruta: string, clave: string, valor: string) {
    const p = new URLSearchParams(parametros)
    sinPruebas(p)
    p.delete('tela')
    p.delete('telas')
    p.set('talla', talla)
    p.set('prenda', prenda)
    p.set(clave, valor)
    return `${ruta}?${p}`
  }
  const malla = resultado?.id === primera?.id ? resultado?.malla : undefined
  const errorCaida = resultado?.id === primera?.id ? resultado?.error : undefined
  const enUso = telas[comparar ? hueco : 0]
  function elegirPrenda(valor: string) {
    const p = new URLSearchParams(parametros)
    sinPruebas(p)
    p.set('prenda', valor)
    p.delete('colocar')
    cambiar(p, { replace: true })
  }
  function elegirTela(id: number) {
    const nuevos = telas.map((x) => x?.id ?? 0)
    nuevos[comparar ? hueco : 0] = id
    guardar(clave, nuevos.join(','))
  }
  const pildora = (activa: boolean) =>
    'rounded-full px-4 py-1.5 text-sm transition ' +
    (activa ? 'bg-ink font-medium text-paper' : 'hover:bg-ink-5')
  return (
    <section className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-titulo">
            {comparar ? 'Comparar dos telas en 3D' : 'Visor de telas en 3D'}
          </h1>
          <p className="text-ink-60">
            Elige una prenda y {comparar ? 'dos telas' : 'una tela'}, y gírala arrastrándola.
          </p>
        </div>
        {!cargando && !fallo && catalogo.length > 0 && (
          <nav
            aria-label="Modo del visor"
            className="flex gap-1 rounded-full border border-ink-20 p-1"
          >
            {comparar ? (
              <Link className={pildora(false)} to={enlace('/3d', 'tela', String(primera?.id))}>
                Una tela
              </Link>
            ) : (
              <span aria-current="page" className={pildora(true)}>
                Una tela
              </span>
            )}
            {comparar ? (
              <span aria-current="page" className={pildora(true)}>
                Comparar dos
              </span>
            ) : (
              <Link
                className={pildora(false)}
                to={enlace(
                  '/3d/comparar',
                  'telas',
                  `${primera?.id},${(catalogo.find((t) => t.id !== primera?.id) ?? primera)?.id}`,
                )}
              >
                Comparar dos
              </Link>
            )}
          </nav>
        )}
      </header>
      {cargando ? (
        <p role="status">Cargando telas…</p>
      ) : fallo ? (
        <p role="alert">{fallo}</p>
      ) : catalogo.length === 0 ? (
        <p>Aún no hay telas con mosaico.</p>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <div className="space-y-5">
            <Paso
              numero={1}
              titulo="La prenda"
              ayuda={
                user ? (
                  delTaller.length > 0 ? (
                    'Una prenda base o una de tu taller.'
                  ) : (
                    <>
                      Las prendas y bocetos que subas en{' '}
                      <Link to="/taller" className="underline">
                        Mi taller
                      </Link>{' '}
                      aparecerán aquí.
                    </>
                  )
                ) : (
                  <>
                    <Link to="/entrar" className="underline">
                      Entra con tu cuenta
                    </Link>{' '}
                    para ver aquí las prendas y bocetos de tu taller.
                  </>
                )
              }
            >
              <fieldset>
                <legend className="sr-only">Prenda</legend>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-3">
                  {prendas.map((p) => (
                    <Tarjeta
                      key={p}
                      nombre="prenda"
                      valor={p}
                      elegida={prenda === p}
                      onElegir={() => elegirPrenda(p)}
                      etiqueta={p[0].toUpperCase() + p.slice(1)}
                      nota="Base"
                      imagen={<IconoPrenda prenda={p} />}
                    />
                  ))}
                  {delTaller.map((g) => (
                    <Tarjeta
                      key={g.id}
                      nombre="prenda"
                      valor={'taller-' + g.id}
                      elegida={prenda === 'taller-' + g.id}
                      onElegir={() => elegirPrenda('taller-' + g.id)}
                      etiqueta={g.name}
                      nota={g.kind === 'sketch' ? 'Boceto' : 'Foto'}
                      imagen={
                        g.image_url ? (
                          <img
                            src={g.image_url}
                            alt=""

                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <IconoPrenda prenda="vestido" />
                        )
                      }
                    />
                  ))}
                </div>
              </fieldset>
              {idTaller > 0 && !elegida && (
                <p role="status">Esa prenda del taller no está disponible. Elige otra.</p>
              )}
            </Paso>
            <Paso
              numero={2}
              titulo={comparar ? 'Las dos telas' : 'La tela'}
              ayuda={
                comparar
                  ? 'Elige cuál cambias, Tela 1 o Tela 2, y toca una muestra.'
                  : 'Toca una muestra para ponérsela a la prenda.'
              }
            >
              {conPruebas && (
                <p className="rounded-lg bg-bone p-3 text-sm">
                  {conPruebas.length > 1 ? 'Pruebas de tela n.º ' : 'Prueba de tela n.º '}
                  {conPruebas.map((t) => t.id).join(' y ')}, tal como salieron en el taller. Si
                  eliges otra tela o prenda, dejas de ver la prueba.
                </p>
              )}
              {idsPruebas && !user && (
                <p role="status">Entra con tu cuenta para ver tus pruebas de tela en 3D.</p>
              )}
              {pruebas?.ids === idsPruebas && pruebas.error && <p role="status">{pruebas.error}</p>}
              {comparar && (
                <fieldset>
                  <legend className="sr-only">Qué tela cambias</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {telas.map((t, i) => (
                      <label
                        key={i}
                        className={
                          'flex cursor-pointer items-center gap-2 rounded-lg border-2 p-2 transition ' +
                          'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ' +
                          (hueco === i ? 'border-ink' : 'border-ink-10 hover:border-ink-40')
                        }
                      >
                        <input
                          type="radio"
                          className="sr-only"
                          name="hueco"
                          checked={hueco === i}
                          onChange={() => setHueco(i)}
                        />
                        <span className="h-10 w-10 shrink-0 overflow-hidden rounded bg-bone">
                          {t?.texture_url && (
                            <img
                              src={t.texture_url}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          )}
                        </span>
                        <span className="min-w-0 text-sm">
                          <span className="block font-medium">
                            {hueco === i && <span aria-hidden="true">✓ </span>}
                            Tela {i + 1}
                          </span>
                          <span className="block truncate text-ink-60">
                            {t?.name ?? 'Sin elegir'}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {[false, true].map((propia) => {
                const grupo = catalogo.filter((x) => Boolean(x.own) === propia)
                return (
                  grupo.length > 0 && (
                    <fieldset key={String(propia)} className="space-y-2">
                      <legend className="text-sm font-medium">
                        {propia ? 'Mis telas' : 'Catálogo'}
                      </legend>
                      <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-5">
                        {grupo.map((x) => {
                          const hueco2 = comparar ? telas.findIndex((t) => t?.id === x.id) : -1
                          return (
                            <Tarjeta
                              key={x.id}
                              cuadrada
                              nombre={'tela-' + (comparar ? hueco : 0)}
                              valor={String(x.id)}
                              elegida={enUso?.id === x.id}
                              onElegir={() => elegirTela(x.id)}
                              etiqueta={x.name}
                              nota={hueco2 >= 0 ? String(hueco2 + 1) : undefined}
                              imagen={
                                x.texture_url ? (
                                  <img
                                    src={x.texture_url}
                                    alt=""

                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <span
                                    className="h-full w-full"
                                    style={{ background: x.color_hex ?? undefined }}
                                  />
                                )
                              }
                            />
                          )
                        })}
                      </div>
                    </fieldset>
                  )
                )
              })}
              <p className="text-sm">
                {comparar ? `Tela ${hueco + 1}: ` : 'Elegida: '}
                <strong>{enUso?.name ?? 'ninguna'}</strong>
              </p>
            </Paso>
            <Paso numero={3} titulo="Cómo verla">
              {elegida && (
                <>
                  <Opciones
                    leyenda="Vestida con"
                    nombre="vestir"
                    valor={vestir}
                    opciones={[
                      {
                        valor: 'tela' as const,
                        texto: comparar ? 'Las telas elegidas' : 'La tela elegida',
                        detalle: 'La tela a su tamaño real, con las sombras y pliegues de la foto.',
                      },
                      {
                        valor: 'foto' as const,
                        texto: 'Su foto',
                        detalle: 'La foto de la prenda, sin cambiar nada.',
                      },
                      ...(conPruebas
                        ? [
                            {
                              valor: 'prueba' as const,
                              texto: conPruebas.length > 1 ? 'Las pruebas' : 'La prueba',
                              detalle: 'La imagen que salió en la prueba de tela.',
                            },
                          ]
                        : []),
                    ]}
                    onCambiar={(v) =>
                      guardar('foto', { tela: '0', foto: '1', prueba: 'prueba' }[v])
                    }
                  />
                  <Opciones
                    leyenda="Forma"
                    nombre="forma"
                    valor={fiel ? 'fiel' : 'caida'}
                    opciones={[
                      {
                        valor: 'fiel',
                        texto: 'Tal como es',
                        detalle:
                          'Su forma sale de la foto o del boceto: se ve como la prenda. No se simula la caída.',
                      },
                      {
                        valor: 'caida',
                        texto: 'Con caída simulada',
                        detalle:
                          'Se corta en piezas, se cose y cae con el peso de la tela. Es una aproximación: la forma puede alejarse de la prenda.',
                      },
                    ]}
                    onCambiar={(v) => guardar('forma', v)}
                  />
                  <Opciones
                    leyenda="Se coloca como"
                    nombre="colocar"
                    valor={colocar}
                    opciones={COLOCAR.map((c) => ({ valor: c, texto: CATEGORY_LABELS[c] }))}
                    onCambiar={(v) => guardar('colocar', v)}
                  />
                </>
              )}
              <Opciones
                leyenda="Talla aproximada del maniquí"
                nombre="talla"
                valor={talla}
                opciones={(Object.keys(tallas) as Talla[]).map((t) => ({ valor: t, texto: t }))}
                onCambiar={(v) => guardar('talla', v)}
              />
            </Paso>
            {visibles.length === telas.length && (
              <Paso numero={4} titulo="Medir (opcional)">
                <div className="flex flex-wrap gap-2">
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
                      {ensayo ? 'Volver a la prenda' : 'Estimar la caída de la tela'}
                    </button>
                  )}
                </div>
                {!comparar && primera && (primera.own || user?.is_admin) && (
                  <Calibracion
                    key={primera.id}
                    tela={primera}
                    onGuardar={(ficha) =>
                      setCatalogo((actual) => actual.map((t) => (t.id === ficha.id ? ficha : t)))
                    }
                  />
                )}
              </Paso>
            )}
          </div>
          <div className="order-first space-y-4 lg:sticky lg:top-20 lg:order-none">
            {visibles.length !== telas.length ? (
              <p role="status">La tela del enlace no está disponible. Elige otra en el paso 2.</p>
            ) : (
              <>
                {ensayo && (
                  <div className="space-y-2">
                    <h2 className="text-xl font-semibold">Caída sobre un disco</h2>
                    <p>
                      Es una estimación. Se usa el gramaje de la ficha y una rigidez aproximada
                      según el tipo de tejido. Para medirla se necesita un ensayo de flexión en
                      voladizo (ASTM D1388) o un ensayo de Cusick en laboratorio.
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
                {idTaller > 0 && !elegida && !ensayo && (
                  <p className="flex h-[520px] items-center justify-center rounded-xl border border-dashed border-ink-20 p-6 text-center text-ink-60">
                    {user
                      ? 'Esa prenda del taller no está disponible. Elige otra en el paso 1.'
                      : 'Entra con tu cuenta para ver las prendas de tu taller, o elige una prenda base en el paso 1.'}
                  </p>
                )}
                {elegida && !prendaEscena && !ensayo && (
                  <p role="status">
                    {silueta?.id === elegida.id && silueta.error
                      ? silueta.error
                      : 'Preparando la prenda…'}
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
                <details className="text-sm text-ink-60">
                  <summary className="cursor-pointer font-medium text-ink">
                    Qué estás viendo
                  </summary>
                  <ul className="mt-2 space-y-1">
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
                            !(elegida && fiel) &&
                            ` · Cae con la rigidez de referencia de ${f.referencia} (longitud de flexión ${f.longitudFlexionCm.toLocaleString('es')} cm)` +
                              (f.punto ? ', y cede como un tejido de punto' : '')}
                        </li>
                      )
                    })}
                  </ul>
                  {!ensayo && elegida && fiel && (
                    <p className="mt-2">
                      La prenda se ve tal como es: de frente, su foto (o la de la prueba) sin
                      cambiar nada; su volumen sale de su silueta, ajustada al maniquí, y se
                      redondea lejos del cuerpo. Con una tela elegida, la tela se tiende a su tamaño
                      con las sombras y los pliegues de la foto, como en las pruebas de tela.
                    </p>
                  )}
                  {!ensayo && !(elegida && fiel) && (
                    <p className="mt-2">
                      La tela se simula con su peso real (el gramaje de la ficha) y una rigidez
                      aproximada según el tipo de tejido, ajustada para que pase el ensayo de
                      voladizo de Peirce. No se resuelve el choque de la tela consigo misma.{' '}
                      {base === 'falda' || base === 'vestido'
                        ? 'La prenda va prendida al maniquí por el escote, o por la cintura si es una falda.'
                        : 'La prenda se corta en dos piezas planas, delantero y espalda, que se cosen por los costados y los hombros y se prenden por el escote o la cintura.'}
                      {elegida &&
                        ' Su forma sale de la silueta de la prenda y su tamaño, de ajustarla al maniquí: la foto no dice cuánto mide.'}
                    </p>
                  )}
                </details>
              </>
            )}
          </div>
        </div>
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
