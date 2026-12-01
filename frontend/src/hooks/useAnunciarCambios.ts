import { useEffect, useRef } from 'react'

import { useAnunciar } from '@/components/Anunciador'

interface ConEstado {
  id: number
  status: string
  error_message?: string | null
}

const EN_CURSO = new Set(['pending', 'processing'])
const LISTO = new Set(['completed', 'ready'])

/**
 * Anuncia al lector de pantalla los CAMBIOS de estado de una lista (Ep14-Hu3):
 * una prueba que empieza, que termina o que falla. No anuncia nada en la
 * primera carga —lo que ya estaba no es noticia— ni cada vez que la pantalla
 * vuelve a consultar sin que nada cambie.
 *
 * `nombre` dice de qué se trata: «La prueba con Vichy rojo», «El boceto Vestido».
 */
export function useAnunciarCambios<T extends ConEstado>(
  elementos: T[] | null | undefined,
  nombre: (elemento: T) => string,
): void {
  const anunciar = useAnunciar()
  const antes = useRef<Map<number, string> | null>(null)

  useEffect(() => {
    if (!elementos) return
    const previo = antes.current
    antes.current = new Map(elementos.map((e) => [e.id, e.status]))
    if (previo === null) return

    for (const e of elementos) {
      const estabaEn = previo.get(e.id)
      if (estabaEn === e.status) continue
      if (LISTO.has(e.status) && estabaEn !== undefined) {
        anunciar(`${nombre(e)}: lista.`)
      } else if (e.status === 'failed') {
        anunciar(`${nombre(e)}: no se ha podido. ${e.error_message ?? ''}`.trim(), true)
      } else if (estabaEn === undefined && EN_CURSO.has(e.status)) {
        anunciar(`${nombre(e)}: en marcha.`)
      }
    }
  }, [elementos, nombre, anunciar])
}
