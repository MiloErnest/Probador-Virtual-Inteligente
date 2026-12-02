/**
 * Mi taller: las prendas del usuario, listas para probarles telas.
 *
 * DOS ORÍGENES, UN SOLO TALLER
 * ----------------------------
 * Una prenda llega aquí por dos caminos. La fotografía se sube en esta misma
 * pantalla: ya es la prenda, se recorta y queda lista, gratis. El boceto se
 * sube en «Bocetos», donde la IA lo convierte en prenda; cuando está lista
 * aparece aquí, marcada como «De boceto».
 *
 * A partir de ahí no hay diferencia: a las dos se les prueban las telas con el
 * mismo motor, que no usa IA.
 */

import { useCallback, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'

import BotonCamara from '@/components/BotonCamara'
import { EmptyBlock, ErrorBlock, LoadingBlock, Notice } from '@/components/StateBlocks'
import { useApi } from '@/hooks/useApi'
import {
  deleteGarmentUpload,
  fetchGarmentUploads,
  renameGarmentUpload,
  uploadGarment,
} from '@/services/endpoints'
import { GARMENT_KIND_LABELS, type GarmentUpload } from '@/types'

export default function TallerPage() {
  const fetcher = useCallback((signal: AbortSignal) => fetchGarmentUploads(signal), [])
  const { data, loading, error, reload } = useApi(fetcher)

  const [nombre, setNombre] = useState('')
  const [archivo, setArchivo] = useState<File | null>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [fallo, setFallo] = useState<string | null>(null)
  const entradaRef = useRef<HTMLInputElement | null>(null)

  // Un boceto cuya prenda aún no existe no es una prenda: vive en «Bocetos».
  const prendas = (data ?? []).filter((p) => p.status === 'ready')

  async function subir(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (archivo === null) return

    setFallo(null)
    setSubiendo(true)
    try {
      await uploadGarment(nombre.trim() || archivo.name, 'photo', archivo)
      setNombre('')
      setArchivo(null)
      if (entradaRef.current) entradaRef.current.value = ''
      reload()
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo subir la prenda.')
    } finally {
      setSubiendo(false)
    }
  }

  async function renombrar(id: number, nombre: string) {
    try {
      await renameGarmentUpload(id, nombre)
      reload()
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo cambiar el nombre.')
    }
  }

  async function borrar(id: number) {
    try {
      await deleteGarmentUpload(id)
      reload()
    } catch (causa) {
      setFallo(causa instanceof Error ? causa.message : 'No se pudo borrar.')
    }
  }

  return (
    <div className="wrap space-y-10">
      <header>
        <p className="rotulo">Mi taller</p>
        <div className="mt-4 border-b border-ink-10 pb-6">
          <h1 className="font-display text-titulo">Tus prendas</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-60">
            Sube la fotografía de una prenda y pruébale telas del catálogo sin gastar ni un metro.
          </p>
        </div>
      </header>

      {fallo && <ErrorBlock title="Algo ha fallado" detail={fallo} />}

      <section className="grid gap-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-12">
        <div className="space-y-5">
          <form onSubmit={subir} className="space-y-5 rounded border border-ink-10 p-6">
            <h2 className="rotulo">Subir una fotografía</h2>

            <div className="space-y-1.5">
              <label htmlFor="nombre" className="block text-sm font-medium">
                Nombre
              </label>
              <input
                id="nombre"
                type="text"
                maxLength={160}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Camisa de lino, modelo 3"
                className="campo"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="archivo" className="block text-sm font-medium">
                Imagen
              </label>
              <input
                id="archivo"
                ref={entradaRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                required
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-ink-60 file:mr-3 file:rounded-full file:border file:border-ink-20 file:bg-paper file:px-4 file:py-1.5 file:text-sm file:text-ink hover:file:border-ink"
              />
              <BotonCamara
                entrada={entradaRef}
                texto="Hacer foto de la prenda"
                onFoto={setArchivo}
              />
              <p className="text-xs leading-relaxed text-ink-60">
                Sobre fondo liso y que contraste con la prenda. La foto ya tiene pliegues y sombras,
                y la tela los reutiliza: es instantáneo, gratis, y sale igual cada vez.
              </p>
            </div>

            <button type="submit" className="btn-primary w-full" disabled={subiendo || !archivo}>
              {subiendo ? 'Subiendo y recortando…' : 'Subir'}
            </button>
          </form>

          <Notice title="¿Lo que tienes es un boceto?">
            <p>
              Un dibujo no es todavía una prenda. En Bocetos, la IA lo convierte en su fotografía, y
              después aparece aquí para probarle telas.
            </p>
            <p>
              <Link to="/bocetos" className="font-medium text-ink underline underline-offset-4">
                Ir a Bocetos
              </Link>
            </p>
          </Notice>
        </div>

        <div className="space-y-6">
          {loading && <LoadingBlock label="Cargando tus prendas…" />}

          {error && !loading && <ErrorBlock title="No se pudieron cargar" detail={error} />}

          {!loading && !error && prendas.length === 0 && (
            <EmptyBlock
              title="Todavía no tienes ninguna prenda"
              detail="Sube una fotografía, o genera una prenda a partir de un boceto."
            />
          )}

          {!loading && !error && prendas.length > 0 && (
            <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {prendas.map((prenda) => (
                <TarjetaDePrenda
                  key={prenda.id}
                  prenda={prenda}
                  onBorrar={borrar}
                  onRenombrar={renombrar}
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}

function TarjetaDePrenda({
  prenda,
  onBorrar,
  onRenombrar,
}: {
  prenda: GarmentUpload
  onBorrar: (id: number) => void
  onRenombrar: (id: number, nombre: string) => void
}) {
  const [editando, setEditando] = useState(false)
  const [nombre, setNombre] = useState(prenda.name)
  return (
    <li className="group">
      <Link to={`/taller/${prenda.id}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden rounded border border-ink-10 bg-bone">
          {prenda.image_url && (
            <img
              src={prenda.image_url}
              alt={prenda.name}
              loading="lazy"
              className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
            />
          )}
          <span className="pill absolute left-2 top-2 bg-paper/90 backdrop-blur">
            {GARMENT_KIND_LABELS[prenda.kind]}
          </span>
        </div>
      </Link>

      <div className="px-1 pt-3">
        {editando ? (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!nombre.trim()) return
              onRenombrar(prenda.id, nombre)
              setEditando(false)
            }}
          >
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={160}
              required
              autoFocus
              aria-label="Nombre de la prenda"
              className="campo py-1 text-sm"
            />
            <button type="submit" className="text-xs text-ink underline underline-offset-4">
              Guardar
            </button>
            <button
              type="button"
              onClick={() => {
                setNombre(prenda.name)
                setEditando(false)
              }}
              className="text-xs text-ink-60 underline underline-offset-4"
            >
              Cancelar
            </button>
          </form>
        ) : (
          <h3 className="flex items-baseline gap-2 text-sm font-medium">
            <span className="truncate" title={prenda.name}>
              {prenda.name}
            </span>
            {/* Ep7-Hu5: las prendas se llaman como su archivo al subirlas. */}
            <button
              type="button"
              onClick={() => setEditando(true)}
              className="shrink-0 text-[11px] font-normal text-ink-60 underline underline-offset-4 hover:text-ink"
            >
              Renombrar
            </button>
          </h3>
        )}
        <div className="mt-2 flex items-center gap-3">
          <Link
            to={`/taller/${prenda.id}`}
            className="text-xs text-ink underline underline-offset-4"
          >
            Probar telas
          </Link>
          <Link
            to={`/probador?prenda=${prenda.id}`}
            className="text-xs text-ink underline underline-offset-4"
          >
            Probármela
          </Link>
          <button
            type="button"
            onClick={() => onBorrar(prenda.id)}
            className="text-xs text-ink-60 underline underline-offset-4 hover:text-ink"
          >
            Borrar
          </button>
        </div>

        {prenda.mask_warning && (
          <div className="mt-3">
            <Notice title="El recorte no ha salido bien">
              <p className="text-xs">{prenda.mask_warning}</p>
            </Notice>
          </div>
        )}
      </div>
    </li>
  )
}
