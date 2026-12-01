import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import { aplicar, leer } from '@/accesibilidad/preferencias'
import App from '@/App'
import '@/index.css'

// Las preferencias del menú de accesibilidad, ANTES de pintar: si no, la
// página aparece un instante sin el contraste o el tamaño que se pidió.
aplicar(leer())

const container = document.getElementById('root')
if (!container) throw new Error('No se encontró el elemento #root en index.html')

// La aplicación instalable (PWA) solo registra su service worker en la versión
// compilada: en desarrollo, un archivo guardado taparía los cambios recién
// hechos. Ver public/sw.js para lo que guarda y lo que no.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Sin service worker la aplicación funciona igual; solo no se instala.
    })
  })
}

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
