/**
 * Perfil del usuario autenticado.
 *
 * Enseña la cuenta y el estado del sistema. Lo segundo no es relleno: cuando
 * el taller no carga las prendas, lo primero que hay que saber es si el
 * backend responde y si la base de datos está levantada.
 */

import { type FormEvent, useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '@/auth/AuthContext'
import { ErrorBlock, LoadingBlock, Notice } from '@/components/StateBlocks'
import { useApi } from '@/hooks/useApi'
import { formatearMetros } from '@/components/PedirTela'
import { deleteAccount, fetchHealth, fetchOrders, resendVerification } from '@/services/endpoints'

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const fetcher = useCallback((signal: AbortSignal) => fetchHealth(signal), [])
  const { data, loading, error } = useApi(fetcher)

  // Ep5-Hu7: sin el correo confirmado no se generan prendas con IA.
  const [reenvio, setReenvio] = useState<{ ok: boolean; texto: string } | null>(null)
  const [reenviando, setReenviando] = useState(false)

  async function reenviar() {
    setReenviando(true)
    try {
      const { message } = await resendVerification()
      setReenvio({ ok: true, texto: message })
    } catch (causa) {
      setReenvio({
        ok: false,
        texto: causa instanceof Error ? causa.message : 'No se pudo enviar.',
      })
    } finally {
      setReenviando(false)
    }
  }

  function salir() {
    logout()
    navigate('/', { replace: true })
  }

  // Ep4-Hu4: borrar la cuenta y todo lo subido. Dos pasos —abrir y confirmar
  // con la contraseña— para que no ocurra de un clic.
  const [borrando, setBorrando] = useState(false)
  const [clave, setClave] = useState('')
  const [falloAlBorrar, setFalloAlBorrar] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function borrarCuenta(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEnviando(true)
    setFalloAlBorrar(null)
    try {
      await deleteAccount(user?.has_password === false ? { email: clave } : { password: clave })
      logout()
      navigate('/', { replace: true })
    } catch (causa) {
      setFalloAlBorrar(causa instanceof Error ? causa.message : 'No se pudo borrar la cuenta.')
    } finally {
      setEnviando(false)
      setClave('')
    }
  }

  return (
    <div className="wrap max-w-3xl space-y-12">
      <header className="border-b border-ink-10 pb-6">
        <p className="rotulo">Perfil</p>
        <h1 className="mt-3 font-display text-titulo">{user?.name}</h1>
        <p className="mt-2 text-sm text-ink-60">{user?.email}</p>
      </header>

      <section>
        <h2 className="rotulo">Tu cuenta</h2>

        {user && (
          <Lista
            filas={[
              ['Nombre', user.name],
              ['Correo electrónico', user.email],
              ['Correo confirmado', user.email_verified ? 'Sí' : 'No, todavía'],
              ['Tipo de cuenta', user.is_admin ? 'Tienda: administra el catálogo' : 'Taller'],
              ['Cuenta creada', new Date(user.created_at).toLocaleDateString('es')],
            ]}
          />
        )}

        {user && !user.email_verified && (
          <div className="mt-6 space-y-3">
            <Notice title="Confirma tu correo">
              <p>
                Te enviamos un enlace a {user.email} al registrarte. Hasta abrirlo puedes probar
                telas, pero no generar prendas con IA a partir de tus bocetos.
              </p>
            </Notice>
            <button type="button" className="btn-ghost" onClick={reenviar} disabled={reenviando}>
              {reenviando ? 'Enviando…' : 'Enviarme otro enlace'}
            </button>
            {reenvio && (
              <p className="text-xs text-ink-60" role="status">
                {reenvio.ok ? reenvio.texto : `No se pudo: ${reenvio.texto}`}
              </p>
            )}
          </div>
        )}

        <div className="mt-6">
          <button type="button" className="btn-ghost" onClick={salir}>
            Cerrar sesión
          </button>
          <p className="mt-3 max-w-lg text-xs leading-relaxed text-ink-60">
            Cerrar sesión borra la cookie de la sesión en este navegador. No hay lista de revocación
            en el servidor: si alguien hubiera copiado el token, seguiría valiendo hasta caducar.
          </p>
        </div>
      </section>

      <MisPedidos />

      <section>
        <h2 className="rotulo">Borrar mi cuenta</h2>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-ink-80">
          Borra tu cuenta y todo lo que has subido: tus fotos, tus prendas y bocetos, tus telas y
          todas tus pruebas, con sus imágenes. No se puede deshacer. Es tu derecho a que tus datos
          se supriman (Ley 1581 de 2012).
        </p>
        {!borrando ? (
          <button type="button" className="btn-ghost mt-4" onClick={() => setBorrando(true)}>
            Quiero borrar mi cuenta
          </button>
        ) : (
          <form
            onSubmit={borrarCuenta}
            className="mt-4 max-w-sm space-y-3 border-l-2 border-ink pl-4"
          >
            <label htmlFor="clave-borrar" className="block text-sm font-medium">
              {user?.has_password === false
                ? 'Tu cuenta entra con Google y no tiene contraseña: escribe tu correo para confirmar'
                : 'Escribe tu contraseña para confirmar'}
            </label>
            <input
              id="clave-borrar"
              type={user?.has_password === false ? 'email' : 'password'}
              autoComplete={user?.has_password === false ? 'off' : 'current-password'}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              required
              className="campo"
            />
            {falloAlBorrar && (
              <p role="alert" className="text-xs text-ink-80">
                {falloAlBorrar}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button type="submit" className="btn-primary" disabled={enviando || !clave}>
                {enviando ? 'Borrando…' : 'Borrar todo, para siempre'}
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setBorrando(false)
                  setClave('')
                  setFalloAlBorrar(null)
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
      </section>

      <section>
        <h2 className="rotulo">Estado del sistema</h2>

        {loading && <LoadingBlock label="Consultando el backend…" />}

        {error && !loading && (
          <div className="mt-4">
            <ErrorBlock
              title="Backend no disponible"
              detail={`${error} Comprueba que uvicorn esté ejecutándose.`}
            />
          </div>
        )}

        {data && !loading && !error && (
          <Lista
            filas={[
              ['Servicio', data.service],
              ['Versión', data.version],
              ['Entorno', data.environment],
              ['Base de datos', data.database === 'up' ? 'Conectada' : 'No disponible'],
            ]}
          />
        )}
      </section>
    </div>
  )
}

/**
 * Ep9-Hu5: los pedidos de tela, cada uno con la prueba de la que salió. El
 * nombre y la referencia se copiaron al pedir: siguen aunque la prueba o la
 * tela se borren después.
 */
function MisPedidos() {
  const fetcher = useCallback((signal: AbortSignal) => fetchOrders(signal), [])
  const { data, loading, error } = useApi(fetcher)

  return (
    <section id="pedidos" className="scroll-mt-24">
      <h2 className="rotulo">Mis pedidos de tela</h2>
      {loading && <LoadingBlock label="Cargando tus pedidos…" />}
      {error && <ErrorBlock title="No se pudieron cargar tus pedidos" detail={error} />}
      {data && data.length === 0 && (
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-ink-80">
          Todavía no has pedido ninguna tela. Cuando una prueba te convenza, pulsa «Pedir esta tela»
          debajo de ella.
        </p>
      )}
      {data && data.length > 0 && (
        <ul className="mt-4 divide-y divide-ink-10 border-y border-ink-10 text-sm">
          {data.map((pedido) => (
            <li key={pedido.id} className="space-y-1 py-3.5">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="font-medium">
                  {formatearMetros(pedido.meters)} de {pedido.fabric_name}
                </span>
                <span className="text-xs text-ink-60">
                  n.º {pedido.id} ·{' '}
                  <time dateTime={pedido.created_at}>
                    {new Date(pedido.created_at).toLocaleDateString('es')}
                  </time>
                </span>
              </p>
              <p className="text-xs text-ink-60">
                {pedido.fabric_reference
                  ? `Referencia ${pedido.fabric_reference}`
                  : 'Sin referencia'}
                {' · '}
                {pedido.fabric_trial_id !== null && pedido.garment_upload_id !== null ? (
                  <Link
                    to={`/taller/${pedido.garment_upload_id}`}
                    className="accion text-ink underline underline-offset-4"
                  >
                    Ver la prueba n.º {pedido.fabric_trial_id}
                  </Link>
                ) : (
                  'la prueba se borró'
                )}
              </p>
              {pedido.notes && (
                <p className="whitespace-pre-line border-l border-ink-20 pl-2 text-xs leading-relaxed text-ink-80">
                  {pedido.notes}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Lista({ filas }: { filas: [string, string][] }) {
  return (
    <dl className="mt-4 divide-y divide-ink-10 border-y border-ink-10 text-sm">
      {filas.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="flex items-center justify-between gap-4 py-3.5">
          <dt className="text-ink-60">{etiqueta}</dt>
          <dd className="truncate font-medium">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
