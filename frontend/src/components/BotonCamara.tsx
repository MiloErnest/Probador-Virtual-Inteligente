/**
 * «Hacer foto» con la cámara trasera del celular (Ep3-Hu10).
 *
 * Es un selector de archivo con `capture="environment"`: en el teléfono abre la
 * cámara de atrás directamente, sin pasar por la galería. En el computador no
 * aparece —no hay cámara trasera y el botón «Elegir archivo» ya basta—; se
 * decide por el tipo de puntero: táctil (`pointer: coarse`) o ratón.
 *
 * La foto NO tiene un camino propio: se mete en el campo de archivo de siempre
 * (`entrada`), así el formulario la valida, enseña su nombre y la sube igual,
 * con los mismos avisos que una foto elegida.
 */

import { useEffect, useId, useState, type RefObject } from 'react'

export default function BotonCamara({
  entrada,
  onFoto,
  texto = 'Hacer foto',
}: {
  /** El campo de archivo del formulario, donde entra la foto. */
  entrada: RefObject<HTMLInputElement>
  onFoto: (archivo: File) => void
  texto?: string
}) {
  const id = useId()
  const [tactil, setTactil] = useState(false)

  useEffect(() => {
    const consulta = window.matchMedia('(pointer: coarse)')
    setTactil(consulta.matches)
    const cambiar = (e: MediaQueryListEvent) => setTactil(e.matches)
    consulta.addEventListener('change', cambiar)
    return () => consulta.removeEventListener('change', cambiar)
  }, [])

  if (!tactil) return null

  return (
    <div>
      <input
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const foto = e.target.files?.[0]
          if (!foto) return
          if (entrada.current) {
            const datos = new DataTransfer()
            datos.items.add(foto)
            entrada.current.files = datos.files
          }
          onFoto(foto)
          e.target.value = ''
        }}
      />
      <label htmlFor={id} className="btn-ghost w-full cursor-pointer">
        <span aria-hidden>📷</span> {texto}
      </label>
    </div>
  )
}
