/**
 * «Entrar con Google» (Ep5-Hu5), en Entrar y en Crear cuenta.
 *
 * Es un enlace, no un botón con JavaScript: el flujo es el de redirección web,
 * y quien lo lleva es el servidor (`/api/auth/google/start`). Solo se enseña
 * si el servidor tiene configurado el cliente de Google; si no, no hay nada
 * que pulsar que luego falle.
 */

import { useEffect, useState } from 'react'

import { API_BASE_URL, API_PREFIX } from '@/config'
import { fetchGoogleDisponible } from '@/services/endpoints'

/** Lo que significa cada motivo con el que el servidor devuelve a /entrar. */
export function mensajeDeGoogle(motivo: string | null): string | null {
  switch (motivo) {
    case null:
      return null
    case 'cancelado':
      return 'Cancelaste la entrada con Google. Puedes volver a intentarlo o entrar con tu contraseña.'
    case 'sin-verificar':
      return 'Google no tiene verificado el correo de esa cuenta. Verifícalo en Google o usa otra cuenta.'
    case 'desactivada':
      return 'Esa cuenta está desactivada.'
    case 'estado':
      return 'La entrada con Google caducó o no empezó en esta página. Vuelve a pulsar «Entrar con Google».'
    default:
      return 'No se pudo entrar con Google. Vuelve a intentarlo dentro de un momento.'
  }
}

export default function EntrarConGoogle({ texto = 'Entrar con Google' }: { texto?: string }) {
  const [disponible, setDisponible] = useState(false)

  useEffect(() => {
    const control = new AbortController()
    fetchGoogleDisponible(control.signal)
      .then((r) => setDisponible(r.disponible))
      .catch(() => setDisponible(false))
    return () => control.abort()
  }, [])

  if (!disponible) return null
  return (
    <div className="mt-6 space-y-4">
      <p className="flex items-center gap-3 text-xs text-ink-60" aria-hidden="true">
        <span className="h-px flex-1 bg-ink/20" />o<span className="h-px flex-1 bg-ink/20" />
      </p>
      <a href={`${API_BASE_URL}${API_PREFIX}/auth/google/start`} className="btn-ghost w-full">
        {texto}
      </a>
    </div>
  )
}
