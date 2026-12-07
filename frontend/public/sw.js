/*
 * Service worker de la aplicación instalable (PWA).
 *
 * QUÉ GUARDA Y QUÉ NO
 * -------------------
 * Solo el armazón de la aplicación: los archivos de /assets/ (llevan un hash
 * en el nombre, así que nunca cambian bajo la misma URL) y una página para
 * cuando no hay conexión.
 *
 * NUNCA la API ni las imágenes de /media/. La API depende de la sesión y de
 * los datos del momento: servir una respuesta guardada enseñaría el taller de
 * ayer, o el de otra cuenta que usó el mismo teléfono. Y las imágenes son las
 * prendas, telas y fotos de cada usuario: no tienen por qué quedarse en una
 * caché que no se borra al cerrar sesión.
 *
 * La página (index.html) va SIEMPRE primero a la red: si se sirviera guardada,
 * una versión nueva de la aplicación no llegaría hasta la recarga siguiente.
 */

const VERSION = 'probador-v2'
const SIN_CONEXION = '/sin-conexion.html'
// El ícono que muestra la página sin conexión. Se guardaba y no se servía:
// sin red, la página salía con la imagen rota (visto en un Android, 07/12/2026).
const ICONO = '/icons/icon-192.png'

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll([SIN_CONEXION, ICONO]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (evento) => {
  // Las cachés de versiones anteriores se borran: no se acumulan.
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request
  if (peticion.method !== 'GET') return

  const url = new URL(peticion.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) return

  if (peticion.mode === 'navigate') {
    evento.respondWith(fetch(peticion).catch(() => caches.match(SIN_CONEXION)))
    return
  }

  if (url.pathname === ICONO) {
    evento.respondWith(fetch(peticion).catch(() => caches.match(ICONO)))
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    evento.respondWith(
      caches.match(peticion).then(
        (guardada) =>
          guardada ||
          fetch(peticion).then((respuesta) => {
            if (respuesta.ok) {
              const copia = respuesta.clone()
              caches.open(VERSION).then((cache) => cache.put(peticion, copia))
            }
            return respuesta
          }),
      ),
    )
  }
})
