/**
 * Lo que la pantalla cambia sola, dicho en voz alta (Ep14-Hu3).
 *
 * Una prueba de tela, un boceto o una prueba sobre persona terminan mientras
 * la pantalla consulta en silencio. Quien la ve, lo ve; quien usa un lector de
 * pantalla no se enteraba. `anunciar()` deja el texto en una región
 * `aria-live` invisible y el lector lo lee sin mover el foco.
 *
 * Solo se anuncian CAMBIOS (empieza, termina, falla), nunca cada consulta:
 * un lector que repite «procesando» cada dos segundos es peor que ninguno.
 * Los fallos van en la región «assertive», que interrumpe; lo demás, en la
 * «polite», que espera a que el lector termine lo que estaba diciendo.
 */

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type Anunciar = (texto: string, urgente?: boolean) => void

const Contexto = createContext<Anunciar>(() => {})

export function useAnunciar(): Anunciar {
  return useContext(Contexto)
}

export function Anunciador({ children }: { children: ReactNode }) {
  const [educado, setEducado] = useState('')
  const [urgente, setUrgente] = useState('')
  const vuelta = useRef(0)

  const anunciar = useCallback<Anunciar>((texto, esUrgente = false) => {
    // El mismo texto dos veces seguidas no se vuelve a leer si la región no
    // cambia: se vacía y se escribe en el siguiente ciclo.
    const poner = esUrgente ? setUrgente : setEducado
    poner('')
    vuelta.current += 1
    const esta = vuelta.current
    window.setTimeout(() => {
      if (esta === vuelta.current) poner(texto)
    }, 60)
  }, [])

  return (
    <Contexto.Provider value={anunciar}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {educado}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {urgente}
      </div>
    </Contexto.Provider>
  )
}
