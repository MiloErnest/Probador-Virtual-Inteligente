/**
 * Configuración del cliente.
 *
 * Los valores llegan de variables de entorno con prefijo VITE_ (ver .env).
 * Recuerda: todo lo que se defina aquí acaba visible en el bundle público.
 */

/**
 * Vacío por omisión: la API se pide al MISMO origen que la página, y el
 * servidor de Vite la reenvía al backend (vite.config.ts). Así funciona igual
 * desde este equipo que desde un teléfono de la misma red, donde «localhost»
 * sería el propio teléfono. Con un backend en otro dominio, se pone su URL.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

export const API_PREFIX = '/api'
