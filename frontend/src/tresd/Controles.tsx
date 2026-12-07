import type { ReactNode } from 'react'

/**
 * Las piezas del panel del visor 3D. Todo son botones de opción de verdad
 * (`input type="radio"` dentro de su etiqueta): se recorren con las flechas,
 * los lectores de pantalla dicen cuál está elegida, y lo elegido se distingue
 * por FORMA (relleno de tinta y una marca), nunca por un color.
 */

/** Un paso numerado del panel: «1 · La prenda». */
export function Paso({
  numero,
  titulo,
  ayuda,
  children,
}: {
  numero: number
  titulo: string
  ayuda?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-3 border-t border-ink-10 pt-5 first:border-t-0 first:pt-0">
      <h2 className="flex items-center gap-3 text-base font-semibold">
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-sm text-paper"
        >
          {numero}
        </span>
        <span>
          <span className="sr-only">Paso {numero}: </span>
          {titulo}
        </span>
      </h2>
      {ayuda && <p className="text-sm text-ink-60">{ayuda}</p>}
      {children}
    </section>
  )
}

export type Opcion<V extends string> = {
  valor: V
  texto: string
  detalle?: string
  /** Un símbolo delante, que no se lee en voz alta. */
  simbolo?: string
}

/** Un grupo de opciones excluyentes, en píldoras. Sustituye a los desplegables. */
export function Opciones<V extends string>({
  leyenda,
  nombre,
  valor,
  opciones,
  onCambiar,
}: {
  leyenda: string
  nombre: string
  valor: V
  opciones: Opcion<V>[]
  onCambiar: (v: V) => void
}) {
  const elegida = opciones.find((o) => o.valor === valor)
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{leyenda}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <label
            key={o.valor}
            className={
              'cursor-pointer select-none rounded-full border px-4 py-2 text-sm transition ' +
              'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ' +
              (o.valor === valor
                ? 'border-ink bg-ink font-medium text-paper'
                : 'border-ink-20 hover:border-ink')
            }
          >
            <input
              type="radio"
              className="sr-only"
              name={nombre}
              value={o.valor}
              checked={o.valor === valor}
              onChange={() => onCambiar(o.valor)}
            />
            {o.valor === valor && <span aria-hidden="true">✓ </span>}
            {o.simbolo && <span aria-hidden="true">{o.simbolo} </span>}
            {o.texto}
          </label>
        ))}
      </div>
      {elegida?.detalle && <p className="text-sm text-ink-60">{elegida.detalle}</p>}
    </fieldset>
  )
}

/** Una tarjeta elegible con su imagen: una prenda o una tela. */
export function Tarjeta({
  nombre,
  valor,
  elegida,
  onElegir,
  etiqueta,
  imagen,
  nota,
  cuadrada = false,
}: {
  nombre: string
  valor: string
  elegida: boolean
  onElegir: () => void
  etiqueta: string
  imagen: ReactNode
  nota?: string
  cuadrada?: boolean
}) {
  return (
    <label
      title={etiqueta}
      className={
        'group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border-2 bg-paper transition ' +
        'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ' +
        (elegida ? 'border-ink' : 'border-ink-10 hover:border-ink-40')
      }
    >
      <input
        type="radio"
        className="sr-only"
        name={nombre}
        value={valor}
        aria-label={nota ? `${etiqueta} (${nota})` : etiqueta}
        checked={elegida}
        onChange={onElegir}
      />
      <span
        className={
          'flex items-center justify-center overflow-hidden bg-bone ' +
          (cuadrada ? 'aspect-square' : 'aspect-[3/4]')
        }
      >
        {imagen}
      </span>
      {!cuadrada && (
        <span className="block truncate px-2 py-1.5 text-xs font-medium">{etiqueta}</span>
      )}
      {cuadrada && <span className="sr-only">{etiqueta}</span>}
      {nota && (
        <span className="absolute left-1 top-1 rounded bg-paper px-1.5 py-0.5 text-[11px] font-medium">
          {nota}
        </span>
      )}
      {elegida && (
        <span
          aria-hidden="true"
          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs text-paper"
        >
          ✓
        </span>
      )}
    </label>
  )
}

/** El dibujo de una prenda base, en línea: camiseta, falda o vestido. */
export function IconoPrenda({ prenda }: { prenda: string }) {
  const trazo = {
    camiseta:
      'M30 14 L42 10 Q50 16 58 10 L70 14 L84 30 L74 38 L68 32 L68 88 L32 88 L32 32 L26 38 L16 30 Z',
    falda: 'M34 16 L66 16 L68 24 L84 86 Q50 94 16 86 L32 24 Z',
    vestido:
      'M38 8 L44 8 Q50 16 56 8 L62 8 L64 30 Q60 38 62 44 L80 90 Q50 98 20 90 L38 44 Q40 38 36 30 Z',
  }[prenda]
  return (
    <svg viewBox="0 0 100 100" className="h-3/4 w-3/4" aria-hidden="true">
      <path d={trazo} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  )
}

/** Un botón cuadrado con un símbolo, para girar y acercar la vista. */
export function BotonIcono({
  texto,
  simbolo,
  onClick,
}: {
  texto: string
  simbolo: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={texto}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-ink-20 bg-paper text-lg transition hover:border-ink hover:bg-ink hover:text-paper"
    >
      <span aria-hidden="true">{simbolo}</span>
      <span className="sr-only">{texto}</span>
    </button>
  )
}
