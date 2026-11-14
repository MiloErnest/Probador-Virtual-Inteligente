import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * UN SOLO ORIGEN: la página, la API y las imágenes salen del mismo sitio.
 *
 * El frontend pide `/api/...` y `/media/...` a su propio servidor, y este los
 * reenvía al backend. Sin esto, la página apuntaba a http://localhost:8000, y
 * desde un teléfono «localhost» es el teléfono: no cargaba nada.
 *
 * `xfwd` añade `X-Forwarded-For` con la dirección real de quien pide. Uvicorn
 * se fía de esa cabecera cuando viene de 127.0.0.1, que es este reenvío; sin
 * ella, el límite de intentos del login vería a todo el mundo como la misma
 * dirección.
 */
// 127.0.0.1 y no localhost: Node resuelve localhost primero a IPv6 (::1), y
// uvicorn solo escucha en IPv4.
const BACKEND = process.env.BACKEND_URL ?? 'http://127.0.0.1:8000'
const API_DEL_BACKEND = {
  '/api': { target: BACKEND, xfwd: true },
  '/media': { target: BACKEND, xfwd: true },
}

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Permite importar como "@/services/apiClient" en lugar de "../../services/apiClient".
      // Se usa import.meta.url y no __dirname porque package.json declara
      // "type": "module": en un módulo ESM __dirname no existe.
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: API_DEL_BACKEND,
  },
  // `vite preview` sirve la versión compilada, que es la única que registra el
  // service worker: es donde se comprueba que la aplicación se instala.
  preview: {
    // IPv4 explícito: con «localhost», Node escucha solo en [::1] y el túnel,
    // que llama a 127.0.0.1, recibía «conexión rechazada» (502). El navegador
    // de este equipo llega igual por http://localhost:4173.
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
    proxy: API_DEL_BACKEND,
    // El túnel https para instalarla en un teléfono (`.\tunel.ps1`) llega con
    // un nombre *.trycloudflare.com, y Vite rechaza los nombres que no conoce.
    // Solo en `preview` —la versión compilada—: el servidor de desarrollo no
    // se expone a internet.
    allowedHosts: ['.trycloudflare.com'],
  },
})
