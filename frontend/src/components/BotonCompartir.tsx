/**
 * «Compartir» una prueba desde el celular (Ep9-Hu10).
 *
 * Abre el menú de compartir del teléfono (WhatsApp, correo, Drive…) con la
 * IMAGEN, no con un enlace: el enlace exigiría la sesión de quien lo manda. La
 * imagen sale del mismo endpoint que «Descargar», que le pone nombre (prenda,
 * tela y fecha) y la sirve tal como la generó el motor, sin metadatos de la
 * cuenta.
 *
 * Solo aparece donde el navegador sabe compartir archivos (Web Share API con
 * `files`): en un computador sin esa capacidad ya está «Descargar» al lado. Si
 * compartir falla a medias, se descarga.
 */

import { useEffect, useState } from 'react'

function nombreDeArchivo(cabecera: string | null, porDefecto: string): string {
  const utf8 = cabecera?.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8) return decodeURIComponent(utf8[1])
  const simple = cabecera?.match(/filename="?([^";]+)"?/i)
  return simple ? simple[1] : porDefecto
}

export default function BotonCompartir({
  url,
  titulo,
  className = '',
}: {
  /** El endpoint de descarga de la prueba. */
  url: string
  /** «Camiseta blanca con Vichy rojo»: el texto que acompaña a la imagen. */
  titulo: string
  className?: string
}) {
  const [puede, setPuede] = useState(false)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    try {
      const prueba = new File([''], 'prueba.jpg', { type: 'image/jpeg' })
      setPuede(typeof navigator.canShare === 'function' && navigator.canShare({ files: [prueba] }))
    } catch {
      setPuede(false)
    }
  }, [])

  if (!puede) return null

  async function compartir() {
    setEnviando(true)
    let archivo: File | null = null
    try {
      const respuesta = await fetch(url, { credentials: 'include' })
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`)
      const datos = await respuesta.blob()
      const nombre = nombreDeArchivo(respuesta.headers.get('Content-Disposition'), 'prueba.jpg')
      archivo = new File([datos], nombre, { type: datos.type || 'image/jpeg' })
      await navigator.share({ files: [archivo], title: titulo, text: titulo })
    } catch (error) {
      // Cancelar el menú no es un error. Cualquier otra cosa: se descarga.
      if (error instanceof DOMException && error.name === 'AbortError') return
      const enlace = document.createElement('a')
      enlace.href = archivo ? URL.createObjectURL(archivo) : url
      enlace.download = archivo?.name ?? ''
      enlace.click()
    } finally {
      setEnviando(false)
    }
  }

  return (
    <button type="button" onClick={compartir} disabled={enviando} className={className}>
      {enviando ? 'Preparando…' : 'Compartir'}
    </button>
  )
}
