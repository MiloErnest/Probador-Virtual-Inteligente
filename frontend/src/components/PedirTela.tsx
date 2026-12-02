/**
 * «Pedir esta tela» bajo una prueba terminada (Ep9-Hu5).
 *
 * Un botón que abre, en el sitio, los metros y una nota. El pedido lo registra
 * el servidor con la referencia de la tela y la prueba de la que sale; aquí
 * solo se piden los metros. Se valida en español antes de enviar: el error en
 * inglés de la API no debe llegar a la pantalla.
 */

import { type FormEvent, useId, useState } from 'react'
import { Link } from 'react-router-dom'

import { createOrder } from '@/services/endpoints'
import type { FabricOrder } from '@/types'

const METROS_MAXIMOS = 1000

function leerMetros(texto: string): number | null {
  const valor = Number(texto.replace(',', '.'))
  return Number.isFinite(valor) ? valor : null
}

export function formatearMetros(metros: number): string {
  return `${metros.toLocaleString('es', { maximumFractionDigits: 2 })} m`
}

export default function PedirTela({
  trialId,
  telaNombre,
  className,
}: {
  trialId: number
  telaNombre: string
  className?: string
}) {
  const id = useId()
  const [abierto, setAbierto] = useState(false)
  const [metros, setMetros] = useState('')
  const [nota, setNota] = useState('')
  const [fallo, setFallo] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [hecho, setHecho] = useState<FabricOrder | null>(null)

  async function pedir(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const valor = leerMetros(metros)
    if (valor === null || valor <= 0) {
      setFallo('Escribe cuántos metros, por ejemplo 2,5.')
      return
    }
    if (valor > METROS_MAXIMOS) {
      setFallo(`Como mucho ${METROS_MAXIMOS} metros por pedido.`)
      return
    }
    setEnviando(true)
    setFallo(null)
    try {
      const pedido = await createOrder({ trialId, meters: valor, notes: nota.trim() })
      setHecho(pedido)
      setAbierto(false)
      setMetros('')
      setNota('')
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo hacer el pedido.')
    } finally {
      setEnviando(false)
    }
  }

  if (!abierto) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            setHecho(null)
            setAbierto(true)
          }}
          className={className}
        >
          Pedir esta tela
        </button>
        {hecho && (
          <p role="status" className="basis-full text-[11px] leading-relaxed text-ink-80">
            Pedido n.º {hecho.id}: {formatearMetros(hecho.meters)} de {hecho.fabric_name}
            {hecho.fabric_reference && ` (ref. ${hecho.fabric_reference})`}. Está en{' '}
            <Link to="/perfil#pedidos" className="underline underline-offset-4">
              tus pedidos
            </Link>
            .
          </p>
        )}
      </>
    )
  }

  return (
    <form
      onSubmit={pedir}
      noValidate
      aria-label={`Pedir ${telaNombre}`}
      className="basis-full space-y-2 rounded border border-ink-20 p-2"
    >
      <div className="flex items-center gap-2">
        <label htmlFor={`${id}-metros`} className="text-[11px] text-ink-80">
          Metros
        </label>
        <input
          id={`${id}-metros`}
          inputMode="decimal"
          autoFocus
          value={metros}
          onChange={(e) => setMetros(e.target.value)}
          placeholder="2,5"
          aria-invalid={fallo !== null}
          aria-describedby={fallo ? `${id}-fallo` : undefined}
          className="w-20 rounded border border-ink-20 bg-paper px-2 py-1 text-[12px] focus:border-ink focus:outline-none"
        />
      </div>
      <label htmlFor={`${id}-nota`} className="block text-[11px] text-ink-80">
        Nota para la tienda (opcional)
      </label>
      <textarea
        id={`${id}-nota`}
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        maxLength={500}
        rows={2}
        className="w-full rounded border border-ink-20 bg-paper p-2 text-[12px] leading-relaxed focus:border-ink focus:outline-none"
      />
      {fallo && (
        <p id={`${id}-fallo`} role="alert" className="text-[11px] text-ink">
          {fallo}
        </p>
      )}
      <div className="flex items-center gap-3 text-[11px]">
        <button
          type="submit"
          disabled={enviando}
          className="accion text-ink underline underline-offset-4"
        >
          {enviando ? 'Pidiendo…' : 'Hacer el pedido'}
        </button>
        <button
          type="button"
          onClick={() => {
            setAbierto(false)
            setFallo(null)
          }}
          className="accion text-ink-60 underline underline-offset-4"
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}
