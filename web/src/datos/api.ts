export type ResultadoApi<T> =
  | { tipo: 'ok'; data: T }
  | { tipo: 'error'; codigo: string; mensaje: string; datos?: unknown }
  /** No se sabe si el servidor lo hizo (sin señal, timeout). Se reintenta: todo es idempotente. */
  | { tipo: 'desconocido'; motivo: string }

export function nuevoId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}
