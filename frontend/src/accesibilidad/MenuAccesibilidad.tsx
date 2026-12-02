/**
 * Menú de accesibilidad: un botón fijo en todas las pantallas (y Ctrl+U) que
 * abre opciones para adaptar la página — contraste, tamaño y espaciado del
 * texto, enlaces resaltados, sin animaciones, sin imágenes, letra para
 * dislexia, cursor grande y guía de lectura.
 *
 * POR QUÉ PROPIO Y NO UN SERVICIO COMO USERWAY
 * --------------------------------------------
 * Esos menús se instalan pegando un script de un tercero que se descarga en
 * cada visita, pide una cuenta y recoge datos de uso. Este hace lo mismo sin
 * nada de fuera, encaja con el blanco y negro de la aplicación y funciona
 * también instalada y sin conexión. Y no SUSTITUYE la accesibilidad de base
 * (teclado, lector de pantalla, textos alternativos, Ep14-Hu1 a Hu8): la
 * complementa para quien quiere ajustar cómo ve la página.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import {
  POR_DEFECTO,
  aplicar,
  guardar,
  hayAlgoActivo,
  leer,
  type Preferencias,
} from './preferencias'

export default function MenuAccesibilidad() {
  const [abierto, setAbierto] = useState(false)
  const [p, setP] = useState<Preferencias>(leer)
  const boton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    aplicar(p)
    guardar(p)
  }, [p])

  const cerrar = useCallback(() => {
    setAbierto(false)
    boton.current?.focus()
  }, [])

  // Ctrl+U lo abre y lo cierra, como el de la universidad. Escape lo cierra.
  useEffect(() => {
    function alPulsar(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'u') {
        e.preventDefault()
        setAbierto((v) => !v)
      } else if (e.key === 'Escape' && abierto) {
        cerrar()
      }
    }
    document.addEventListener('keydown', alPulsar)
    return () => document.removeEventListener('keydown', alPulsar)
  }, [abierto, cerrar])

  // Al abrir, el foco entra en el panel: quien usa teclado o lector de
  // pantalla está ya dentro, sin buscarlo.
  useEffect(() => {
    if (abierto) panel.current?.querySelector<HTMLElement>('button')?.focus()
  }, [abierto])

  const cambiar = (cambios: Partial<Preferencias>) => setP((actual) => ({ ...actual, ...cambios }))
  const NIVELES_TEXTO = ['Normal', 'Grande', 'Más grande', 'Muy grande']
  const CONTRASTES = ['Normal', 'Alto', 'Invertido']

  return (
    <>
      {p.guiaDeLectura && <GuiaDeLectura />}

      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-controls="menu-accesibilidad"
        title="Menú de accesibilidad (Ctrl+U)"
        className="fixed bottom-4 left-4 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-paper shadow-alza transition hover:bg-ink-80 focus-visible:ring-offset-2"
      >
        <IconoPersona />
        <span className="sr-only">Menú de accesibilidad (Ctrl+U)</span>
        {hayAlgoActivo(p) && (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-ink bg-paper"
          />
        )}
      </button>

      {abierto && (
        <div
          ref={panel}
          id="menu-accesibilidad"
          role="dialog"
          aria-modal="false"
          aria-labelledby="titulo-menu-accesibilidad"
          className="fixed bottom-20 left-4 z-50 flex max-h-[calc(100dvh-6.5rem)] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-marco border border-ink bg-paper shadow-alza"
        >
          <div className="sobre-negro flex items-center justify-between gap-3 bg-ink px-4 py-3 text-paper">
            <h2 id="titulo-menu-accesibilidad" className="text-sm font-semibold">
              Menú de accesibilidad <span className="font-normal text-paper/70">(Ctrl+U)</span>
            </h2>
            <button
              type="button"
              onClick={cerrar}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-paper/40 text-lg leading-none hover:bg-paper hover:text-ink"
            >
              <span aria-hidden>×</span>
              <span className="sr-only">Cerrar el menú de accesibilidad</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 overflow-y-auto bg-bone p-3">
            <Opcion
              activa={p.contraste > 0}
              etiqueta="Contraste +"
              estado={CONTRASTES[p.contraste]}
              onClick={() =>
                cambiar({ contraste: ((p.contraste + 1) % 3) as Preferencias['contraste'] })
              }
              icono={
                <span className="block h-5 w-5 rounded-full border-2 border-current bg-[linear-gradient(90deg,currentColor_50%,transparent_50%)]" />
              }
            />
            <Opcion
              activa={p.texto > 0}
              etiqueta="Agrandar texto"
              estado={NIVELES_TEXTO[p.texto]}
              onClick={() => cambiar({ texto: ((p.texto + 1) % 4) as Preferencias['texto'] })}
              icono={<span className="font-display text-lg leading-none">tT</span>}
            />
            <Opcion
              activa={p.enlaces}
              etiqueta="Resaltar enlaces"
              onClick={() => cambiar({ enlaces: !p.enlaces })}
              icono={
                <span className="text-sm font-semibold underline decoration-2 underline-offset-4">
                  enlace
                </span>
              }
            />
            <Opcion
              activa={p.espaciado}
              etiqueta="Espaciado de texto"
              onClick={() => cambiar({ espaciado: !p.espaciado })}
              icono={<span className="text-sm tracking-[0.3em]">a b c</span>}
            />
            <Opcion
              activa={p.sinAnimaciones}
              etiqueta="Detener animaciones"
              onClick={() => cambiar({ sinAnimaciones: !p.sinAnimaciones })}
              icono={<span className="text-base font-bold leading-none">❚❚</span>}
            />
            <Opcion
              activa={p.sinImagenes}
              etiqueta="Ocultar imágenes"
              onClick={() => cambiar({ sinImagenes: !p.sinImagenes })}
              icono={
                <span className="relative block h-5 w-6 rounded-sm border-2 border-current">
                  <span className="absolute left-1/2 top-1/2 h-0.5 w-8 -translate-x-1/2 -translate-y-1/2 -rotate-[35deg] bg-current" />
                </span>
              }
            />
            <Opcion
              activa={p.dislexia}
              etiqueta="Letra para dislexia"
              onClick={() => cambiar({ dislexia: !p.dislexia })}
              icono={
                <span
                  className="text-lg font-bold leading-none"
                  style={{ fontFamily: 'Verdana, sans-serif' }}
                >
                  Df
                </span>
              }
            />
            <Opcion
              activa={p.cursorGrande}
              etiqueta="Cursor grande"
              onClick={() => cambiar({ cursorGrande: !p.cursorGrande })}
              icono={<span className="text-xl leading-none">➤</span>}
            />
            <Opcion
              activa={p.guiaDeLectura}
              etiqueta="Guía de lectura"
              onClick={() => cambiar({ guiaDeLectura: !p.guiaDeLectura })}
              icono={<span className="block h-1.5 w-7 rounded-full bg-current" />}
            />
            <button
              type="button"
              onClick={() => setP({ ...POR_DEFECTO })}
              disabled={!hayAlgoActivo(p)}
              className="flex min-h-[5.5rem] flex-col items-center justify-center gap-2 rounded border border-dashed border-ink-40 bg-paper px-2 py-3 text-center text-xs font-medium transition hover:border-ink disabled:opacity-40"
            >
              <span aria-hidden className="text-xl leading-none">
                ↺
              </span>
              Restablecer todo
            </button>
          </div>

          <p className="border-t border-ink-10 px-4 py-2.5 text-[11px] leading-snug text-ink-60">
            Se recuerda en este navegador. Para el lector de pantalla: Narrador (Ctrl+Windows+Enter)
            o NVDA.
          </p>
        </div>
      )}
    </>
  )
}

function Opcion({
  activa,
  etiqueta,
  estado,
  onClick,
  icono,
}: {
  activa: boolean
  etiqueta: string
  /** Para las que tienen niveles: dice en cuál está. */
  estado?: string
  onClick: () => void
  icono: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={`flex min-h-[5.5rem] flex-col items-center justify-center gap-2 rounded border-2 px-2 py-3 text-center text-xs font-medium transition ${
        activa
          ? 'border-ink bg-ink text-paper'
          : 'border-transparent bg-paper text-ink hover:border-ink-20'
      }`}
    >
      <span aria-hidden className="flex h-6 items-center">
        {icono}
      </span>
      <span>
        {etiqueta}
        {estado && (
          <span
            className={`mt-0.5 block text-[11px] font-normal ${activa ? 'text-paper/80' : 'text-ink-60'}`}
          >
            {estado}
          </span>
        )}
      </span>
      {/* La forma también lo dice, no solo el color invertido: una marca. */}
      {activa && (
        <span aria-hidden className="text-[11px]">
          ✓ Activado
        </span>
      )}
    </button>
  )
}

/** Una franja que sigue al ratón para no perder la línea al leer. */
function GuiaDeLectura() {
  const [y, setY] = useState<number | null>(null)
  useEffect(() => {
    const mover = (e: PointerEvent) => setY(e.clientY)
    window.addEventListener('pointermove', mover)
    return () => window.removeEventListener('pointermove', mover)
  }, [])
  if (y === null) return null
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 z-[60] h-10 border-y-2 border-ink bg-ink/5"
      style={{ top: y - 20 }}
    />
  )
}

function IconoPersona() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="h-7 w-7"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
    >
      <circle cx="12" cy="4.5" r="2" fill="currentColor" stroke="none" />
      <path d="M4 8.5c2.6.8 5.3 1.2 8 1.2s5.4-.4 8-1.2" strokeLinecap="round" />
      <path d="M12 9.7v5.3M12 15l-3.2 6M12 15l3.2 6" strokeLinecap="round" />
    </svg>
  )
}
