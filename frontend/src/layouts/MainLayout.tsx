import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import MenuAccesibilidad from '@/accesibilidad/MenuAccesibilidad'
import Navbar from '@/components/Navbar'

/**
 * El título de la pestaña de cada pantalla (Ep14-Hu2). Es lo primero que
 * anuncia un lector de pantalla al cambiar de página, y con un título igual en
 * todas no hay forma de saber dónde se está.
 */
function tituloDe(ruta: string): string {
  if (ruta.startsWith('/taller/')) return 'Probar telas en una prenda'
  const titulos: Record<string, string> = {
    '/': 'Inicio',
    '/telas': 'Telas',
    '/entrar': 'Entrar',
    '/registro': 'Crear cuenta',
    '/verificar-correo': 'Verificar el correo',
    '/taller': 'Mi taller',
    '/bocetos': 'Bocetos',
    '/probador': 'Probador',
    '/perfil': 'Perfil',
    // Las dos del visor 3D salían «Probador Virtual · Probador Virtual»: sin
    // título propio, el lector de pantalla no distingue una de otra (Ep14-Hu9).
    '/3d': 'Visor de telas en 3D',
    '/3d/comparar': 'Comparar telas en 3D',
  }
  return titulos[ruta] ?? 'Probador Virtual'
}

export default function MainLayout() {
  const { pathname } = useLocation()
  const contenido = useRef<HTMLElement>(null)
  const rutaAnterior = useRef(pathname)

  useEffect(() => {
    document.title = `${tituloDe(pathname)} · Probador Virtual`
    // Al cambiar de pantalla, el foco va al contenido nuevo (Ep14-Hu1). Sin
    // esto se queda en el enlace del menú que se pulsó, y quien usa teclado o
    // lector de pantalla tiene que volver a recorrer la cabecera entera. Al
    // ABRIR la aplicación no: el foco tiene que empezar arriba, donde está
    // «Saltar al contenido». Se compara con la ruta anterior y no con una
    // bandera de «primera vez», porque en desarrollo React ejecuta el efecto
    // dos veces al montar y la bandera movía el foco igual.
    if (rutaAnterior.current === pathname) return
    rutaAnterior.current = pathname
    contenido.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      {/* Lo primero que alcanza el tabulador (Ep14-Hu1): no se ve hasta que
          recibe el foco, y salta la cabecera entera. */}
      <a href="#contenido" className="saltar">
        Saltar al contenido
      </a>

      <Navbar />

      <main
        id="contenido"
        ref={contenido}
        tabIndex={-1}
        key={pathname}
        className="flex-1 animate-entrar pb-20 pt-10 outline-none sm:pt-16"
      >
        <Outlet />
      </main>

      <footer className="sobre-negro mt-auto bg-ink text-paper">
        <div className="wrap flex flex-col gap-6 py-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-display text-2xl leading-none">Probador Virtual</p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-paper/60">
              Proyecto universitario. Las telas se prueban en este servidor. Para el probador, tu
              foto se envía a un modelo abierto en Hugging Face, y del resultado solo se toma la
              prenda.
            </p>
          </div>
          <p className="text-[11px] uppercase tracking-rotulo text-paper/60">
            Vestidor inteligente
          </p>
        </div>
      </footer>

      <MenuAccesibilidad />
    </div>
  )
}
