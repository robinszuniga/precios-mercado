import type { Compra, PrecioActual } from './esquema.ts'
import type { Tienda } from './tiendas.ts'

const DIA_MS = 86_400_000
/** Día calendario en Bogotá (UTC-5): un precio traído a las 11 p. m. ya es «de ayer» a las 7 a. m. del día siguiente. */
const diaBogota = (ms: number) => Math.floor((ms - 5 * 3_600_000) / DIA_MS)
/** «2026-12» del mes de Bogotá en el que cae ese instante. */
const mesBogota = (ms: number) => new Date(ms - 5 * 3_600_000).toISOString().slice(0, 7)

/** Lo que de verdad dice si la app sirve: cuánto se usa, cuánto ahorra y qué tan frescos están sus datos. Todo sale de lo ya guardado en el celular. */
export interface MisNumeros {
  /** Compras cerradas: en total y en los últimos 30 días. */
  compras: { total: number; ultimos30: number }
  /**
   * Ahorro frente a comprar todo en una sola tienda, solo de las compras cuya comparación cubrió todo lo comprado (con una
   * comparación parcial no se puede afirmar nada). `conPerdida` son las que salieron peor que esa tienda.
   */
  ahorro: { compras: number; total: number; promedio: number; conPerdida: number }
  /** Este mes (hora de Bogotá): compras cerradas y el ahorro de las comparadas por completo; es lo que se mide contra la meta. */
  mes: { compras: number; ahorro: number; parciales: number }
  /** Compras con comparación parcial (no suman al ahorro) y compras sin comparación. */
  parciales: number
  sinComparar: number
  /** Precios de la góndola vistos o confirmados en los últimos 14 días, por tienda. */
  gondola14: Partial<Record<Tienda, number>>
  /** Días de calendario (Bogotá) desde el último precio de internet que se trajo; null si nunca se trajo uno. */
  diasDesdeInternet: number | null
}

type CompraBase = Pick<Compra, 'estado' | 'borrado' | 'fecha_cierre' | 'fecha_inicio' | 'ahorro' | 'tienda_referencia' | 'items_comparados' | 'items_total'>
type PrecioBase = Pick<PrecioActual, 'tienda' | 'origen' | 'fuente' | 'precio' | 'fecha_verificado'>

/** ¿La compra tiene una comparación contra una tienda de referencia (y por tanto un ahorro)? */
export const tieneComparacion = (c: Pick<Compra, 'ahorro' | 'tienda_referencia'>): boolean => c.ahorro != null && !!c.tienda_referencia

/** ¿La comparación de esa compra cubrió todo lo comprado? Si no se sabe cuántos, se da por completa (igual que en el Historial). */
export const comparacionCompleta = (c: Pick<Compra, 'items_comparados' | 'items_total'>): boolean =>
  c.items_comparados == null || c.items_total == null || c.items_comparados >= c.items_total

export function misNumeros(compras: readonly CompraBase[], precios: readonly PrecioBase[], ahoraMs: number): MisNumeros {
  const cerradas = compras.filter((c) => c.estado === 'cerrada' && !c.borrado)
  const ultimos30 = cerradas.filter((c) => {
    const t = Date.parse(c.fecha_cierre || c.fecha_inicio)
    return !Number.isNaN(t) && t >= ahoraMs - 30 * DIA_MS
  }).length

  const ahorro = { compras: 0, total: 0, promedio: 0, conPerdida: 0 }
  const mes = { compras: 0, ahorro: 0, parciales: 0 }
  const mesActual = mesBogota(ahoraMs)
  let parciales = 0
  let sinComparar = 0
  for (const c of cerradas) {
    const t = Date.parse(c.fecha_cierre || c.fecha_inicio)
    const esDelMes = !Number.isNaN(t) && mesBogota(t) === mesActual
    if (esDelMes) mes.compras++
    if (!tieneComparacion(c)) { sinComparar++; continue }
    if (!comparacionCompleta(c)) { parciales++; if (esDelMes) mes.parciales++; continue }
    ahorro.compras++
    ahorro.total += c.ahorro!
    if (c.ahorro! < 0) ahorro.conPerdida++
    if (esDelMes) mes.ahorro += c.ahorro!
  }
  ahorro.promedio = ahorro.compras ? Math.round(ahorro.total / ahorro.compras) : 0

  const gondola14: Partial<Record<Tienda, number>> = {}
  let ultimoInternet = -Infinity
  for (const p of precios) {
    const t = Date.parse(p.fecha_verificado)
    if (Number.isNaN(t) || p.precio == null) continue
    if (p.origen === 'tienda' && t >= ahoraMs - 14 * DIA_MS) gondola14[p.tienda] = (gondola14[p.tienda] ?? 0) + 1
    if (p.origen === 'online' && p.fuente === 'auto' && t > ultimoInternet) ultimoInternet = t
  }
  const diasDesdeInternet = ultimoInternet === -Infinity ? null : Math.max(0, diaBogota(ahoraMs) - diaBogota(ultimoInternet))

  return { compras: { total: cerradas.length, ultimos30 }, ahorro, mes, parciales, sinComparar, gondola14, diasDesdeInternet }
}
