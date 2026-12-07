/** Llamadas a la API agrupadas por recurso. */

import { API_BASE_URL, API_PREFIX } from '@/config'
import { api } from '@/services/apiClient'
import type {
  Fabric,
  FabricOrder,
  FabricPattern,
  FabricPreview,
  OwnFabricCreated,
  OwnFabricPattern,
  GarmentCategory,
  GarmentKind,
  GarmentUpload,
  Health,
  PersonPhoto,
  TokenResponse,
  Trial,
  TryOn,
  User,
} from '@/types'

export function fetchHealth(signal?: AbortSignal) {
  return api.get<Health>('/health', { signal })
}

// --- Catálogo de telas ------------------------------------------------------

export function fetchFabrics(
  options: {
    pattern?: FabricPattern
    /** Solo las que tienen mosaico y por tanto se pueden probar. */
    onlyProbable?: boolean
    offset?: number
    limit?: number
    /** Texto que buscar en nombre, referencia, composición y color (Ep6-Hu13). */
    q?: string
    signal?: AbortSignal
  } = {},
) {
  return api.get<Fabric[]>('/fabrics', {
    params: {
      pattern: options.pattern,
      offset: options.offset,
      limit: options.limit,
      only_probable: options.onlyProbable ? true : undefined,
      q: options.q?.trim() || undefined,
    },
    signal: options.signal,
  })
}

export async function fetchCatalogoCompleto(options: {
  onlyProbable?: boolean
  signal?: AbortSignal
}) {
  const telas: Fabric[] = []
  const limit = 120
  while (true) {
    const pagina = await fetchFabrics({ ...options, limit, offset: telas.length })
    telas.push(...pagina)
    if (pagina.length < limit) return telas
  }
}

export function fetchFabric(id: number, signal?: AbortSignal) {
  return api.get<Fabric>(`/fabrics/${id}`, { signal })
}

export function calibrarTelaCatalogo(id: number, ancho: number | null) {
  return api.patch<Fabric>(`/fabrics/${id}`, { tile_width_cm: ancho })
}

// --- Mis telas: las que el usuario fotografía en su taller -----------------

/**
 * `includeRetired` trae también las borradas que tienen pruebas: el historial
 * sigue necesitando su nombre, aunque ya no se puedan elegir.
 */
export function fetchMyFabrics(options: { includeRetired?: boolean; signal?: AbortSignal } = {}) {
  return api.get<Fabric[]>('/my-fabrics', {
    params: { include_retired: options.includeRetired ? true : undefined },
    signal: options.signal,
  })
}

/**
 * Catálogo + mis telas, para elegir con qué probar. Las mías van primero:
 * quien sube una tela es para probarla.
 */
export async function fetchFabricsToTry(signal?: AbortSignal) {
  const [mias, catalogo] = await Promise.all([
    fetchMyFabrics({ includeRetired: true, signal }),
    fetchCatalogoCompleto({ signal }),
  ])
  return [...mias, ...catalogo]
}

/** El mosaico que saldría de la foto. No guarda nada. */
/**
 * `whiteBackground`, solo en estampados: el fondo es blanco o crudo y se toma
 * como referencia de blanco. Corrige la foto oscura que sale gris (#56).
 */
export function previewMyFabric(
  pattern: OwnFabricPattern,
  file: File,
  options: { whiteBackground?: boolean; signal?: AbortSignal } = {},
) {
  const fields: Record<string, string> = { pattern }
  if (options.whiteBackground) fields.white_background = 'true'
  return api.postForm<FabricPreview>('/my-fabrics/preview', { file }, fields, {
    signal: options.signal,
  })
}

export function createMyFabric(
  input: {
    name: string
    pattern: OwnFabricPattern
    file: File
    composition?: string
    weightGsm?: number
    tileWidthCm?: number
    defaultRepeat?: number
    whiteBackground?: boolean
  },
  signal?: AbortSignal,
) {
  const fields: Record<string, string | number> = { name: input.name, pattern: input.pattern }
  if (input.composition) fields.composition = input.composition
  if (input.weightGsm !== undefined) fields.weight_gsm = input.weightGsm
  if (input.tileWidthCm !== undefined) fields.tile_width_cm = input.tileWidthCm
  if (input.defaultRepeat) fields.default_repeat = input.defaultRepeat
  if (input.whiteBackground) fields.white_background = 'true'
  return api.postForm<OwnFabricCreated>('/my-fabrics', { file: input.file }, fields, { signal })
}

export function updateMyFabric(
  id: number,
  changes: {
    name?: string
    composition?: string | null
    weight_gsm?: number | null
    tile_width_cm?: number | null
    default_repeat?: number
  },
  signal?: AbortSignal,
) {
  return api.patch<Fabric>(`/my-fabrics/${id}`, changes, { signal })
}

/** Si la tela tiene pruebas, se retira y las pruebas se conservan. */
export function deleteMyFabric(id: number, signal?: AbortSignal) {
  return api.delete<void>(`/my-fabrics/${id}`, { signal })
}

// --- Mis prendas ------------------------------------------------------------

export function fetchGarmentUploads(signal?: AbortSignal) {
  return api.get<GarmentUpload[]>('/garment-uploads', { signal })
}

export function fetchGarmentUpload(id: number, signal?: AbortSignal) {
  return api.get<GarmentUpload>(`/garment-uploads/${id}`, { signal })
}

/**
 * Sube una prenda. Una fotografía vuelve lista (`ready`). Un boceto vuelve en
 * `pending`: la IA genera su prenda en segundo plano —y se cobra—, así que hay
 * que sondear con `fetchGarmentUploads` hasta `ready` o `failed`.
 */
export function uploadGarment(name: string, kind: GarmentKind, file: File, signal?: AbortSignal) {
  return api.postForm<GarmentUpload>('/garment-uploads', { file }, { name, kind }, { signal })
}

/** Lo que dice el servidor de la hoja al enderezar la foto de un boceto (Ep10-Hu8). */
export type HojaDelBoceto = 'encontrada' | 'ya-recta' | 'no-encontrada'

/**
 * Endereza la foto de un boceto en papel y deja el papel blanco (Ep10-Hu8).
 * Gratis y sin guardar nada: es la vista previa antes de generar.
 */
export async function straightenSketch(file: File, signal?: AbortSignal) {
  const { blob, headers } = await api.postFormForFile(
    '/garment-uploads/straighten',
    { file },
    { signal },
  )
  return { blob, hoja: (headers.get('X-Hoja') ?? 'no-encontrada') as HojaDelBoceto }
}

/**
 * Vuelve a pedirle a la IA la prenda de un boceto. Cada llamada se cobra.
 * Devuelve la prenda que se está generando: una nueva, o la misma si había
 * fallado.
 */
export function createGarmentVariant(id: number, signal?: AbortSignal) {
  return api.post<GarmentUpload>(`/garment-uploads/${id}/variants`, undefined, { signal })
}

/** Cambia el nombre de una prenda (Ep7-Hu5). */
export function renameGarmentUpload(id: number, name: string, signal?: AbortSignal) {
  return api.patch<GarmentUpload>(`/garment-uploads/${id}`, { name }, { signal })
}

export function deleteGarmentUpload(id: number, signal?: AbortSignal) {
  return api.delete<{ message: string }>(`/garment-uploads/${id}`, { signal })
}

// --- Pruebas de tela --------------------------------------------------------

export function fetchTrials(
  options: { garmentUploadId?: number; favorites?: boolean; signal?: AbortSignal } = {},
) {
  return api.get<Trial[]>('/trials', {
    params: {
      garment_upload_id: options.garmentUploadId,
      favorites: options.favorites ? true : undefined,
    },
    signal: options.signal,
  })
}

export function fetchTrial(id: number, signal?: AbortSignal) {
  return api.get<Trial>(`/trials/${id}`, { signal })
}

/**
 * Lanza una prueba. Responde 202 con la prueba en `pending`: **el resultado no
 * viene aquí**. Hay que sondear con `fetchTrial` hasta `completed` o `failed`.
 */
export function createTrial(
  input: {
    garmentUploadId: number
    fabricId: number
    repeatAcross?: number
  },
  signal?: AbortSignal,
) {
  return api.post<Trial>(
    '/trials',
    {
      garment_upload_id: input.garmentUploadId,
      fabric_id: input.fabricId,
      repeat_across: input.repeatAcross,
    },
    { signal },
  )
}

/**
 * Repite una prueba con el motor de hoy: crea OTRA, con la misma prenda, tela y
 * repetición, y la antigua se conserva. Responde 202 en `pending`, como
 * `createTrial`. Nunca usa IA, aunque la antigua la usara.
 */
export function repeatTrial(id: number, signal?: AbortSignal) {
  return api.post<Trial>(`/trials/${id}/repeat`, undefined, { signal })
}

/** Elegir (Ep9-Hu7) o anotar (Ep9-Hu8) una prueba. Lo que no se manda no cambia. */
export function updateTrial(
  id: number,
  changes: { isFavorite?: boolean; notes?: string },
  signal?: AbortSignal,
) {
  return api.patch<Trial>(
    `/trials/${id}`,
    { is_favorite: changes.isFavorite, notes: changes.notes },
    { signal },
  )
}

/** Pedir la tela de una prueba (Ep9-Hu5): queda con su referencia y la prueba. */
export function createOrder(
  pedido: { trialId: number; meters: number; notes?: string },
  signal?: AbortSignal,
) {
  return api.post<FabricOrder>(
    '/orders',
    { fabric_trial_id: pedido.trialId, meters: pedido.meters, notes: pedido.notes || null },
    { signal },
  )
}

export function fetchOrders(signal?: AbortSignal) {
  return api.get<FabricOrder[]>('/orders', { signal })
}

/**
 * Direcciones de descarga. Son GET con la cookie de sesión: un enlace normal
 * basta, y el servidor manda el nombre del archivo (Ep11-Hu23, Ep9-Hu9).
 */
export const downloadUrls = {
  trial: (id: number) => `${API_BASE_URL}${API_PREFIX}/trials/${id}/download`,
  tryOn: (id: number) => `${API_BASE_URL}${API_PREFIX}/try-ons/${id}/download`,
  sheet: (ids: number[]) => `${API_BASE_URL}${API_PREFIX}/trials/sheet?ids=${ids.join(',')}`,
}

export function deleteTrial(id: number, signal?: AbortSignal) {
  return api.delete<{ message: string }>(`/trials/${id}`, { signal })
}

// --- Probador: fotos de persona y pruebas sobre ellas -----------------------

export function fetchPersonPhotos(signal?: AbortSignal) {
  return api.get<PersonPhoto[]>('/person-photos', { signal })
}

/**
 * Se guarda enderezada y sin metadatos: ni la ubicación ni el teléfono. Exige
 * la autorización expresa de su tratamiento (Ep5-Hu8, Ley 1581 de 2012).
 */
export function uploadPersonPhoto(file: File, consent: boolean, signal?: AbortSignal) {
  return api.postForm<PersonPhoto>(
    '/person-photos',
    { file },
    { consent: consent ? 'true' : 'false' },
    { signal },
  )
}

/** Borra la foto y todas las pruebas hechas con ella. */
export function deletePersonPhoto(id: number, signal?: AbortSignal) {
  return api.delete<{ message: string }>(`/person-photos/${id}`, { signal })
}

export function fetchTryOns(signal?: AbortSignal) {
  return api.get<TryOn[]>('/try-ons', { signal })
}

/**
 * Le pone a la persona una prenda del taller. Responde 202 en `pending`: hay
 * que sondear con `fetchTryOns` hasta `completed` o `failed`.
 */
export function createTryOn(
  input: {
    personPhotoId: number
    fabricTrialId?: number
    garmentUploadId?: number
    category: GarmentCategory
  },
  signal?: AbortSignal,
) {
  return api.post<TryOn>(
    '/try-ons',
    {
      person_photo_id: input.personPhotoId,
      fabric_trial_id: input.fabricTrialId,
      garment_upload_id: input.garmentUploadId,
      category: input.category,
    },
    { signal },
  )
}

export function deleteTryOn(id: number, signal?: AbortSignal) {
  return api.delete<{ message: string }>(`/try-ons/${id}`, { signal })
}

// --- Autenticación ----------------------------------------------------------

export function login(email: string, password: string) {
  return api.post<TokenResponse>('/auth/login', { email, password })
}

export function register(name: string, email: string, password: string) {
  return api.post<User>('/users', { name, email, password })
}

/** Confirma el correo con el token del enlace. Público: puede no haber sesión. */
export function verifyEmail(token: string) {
  return api.post<User>('/auth/verify-email', { token })
}

/** Pide otro enlace de verificación al correo de la cuenta. */
export function resendVerification() {
  return api.post<{ message: string }>('/auth/resend-verification', undefined)
}

/** Borra la cookie de sesión. La borra el servidor: un script no puede. */
export function logout() {
  return api.post<void>('/auth/logout', undefined)
}

/** Borra la cuenta y todo lo que subió (Ep4-Hu4). Pide la contraseña. */
/** La contraseña o, en una cuenta de Google sin contraseña, el correo. */
export function deleteAccount(confirmacion: { password?: string; email?: string }) {
  return api.post<void>('/users/me/delete', confirmacion)
}

/** Si el servidor tiene configurado «Entrar con Google» (Ep5-Hu5). */
export function fetchGoogleDisponible(signal?: AbortSignal) {
  return api.get<{ disponible: boolean }>('/auth/google', { signal })
}

/** Quién soy, según la cookie de sesión. Restaura la sesión al cargar. */
export function fetchCurrentUser(signal?: AbortSignal) {
  return api.get<User>('/auth/me', { signal })
}

export interface Caida {
  vertices: number[][]
  uv: number[][]
  indices: number[]
  coefficient: number
}

export function fetchCaida(id: number, signal?: AbortSignal) {
  return api.get<Caida>(`/fabrics/${id}/drape`, { signal })
}
