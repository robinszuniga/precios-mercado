import type { Compra, PrecioActual } from './esquema.ts'
import type { ResultadoCierre } from './resumen.ts'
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
   * Ahorro frente a comprar todo en una sola tienda, solo de las compras cuya comparación cubrió todo lo comprado y con precios
   * de Riohacha (con una comparación parcial, o contra un precio nacional de internet, no se puede afirmar nada). `conPerdida` son las que salieron peor que esa tienda.
   */
  ahorro: { compras: number; total: number; promedio: number; conPerdida: number }
  /** Este mes (hora de Bogotá): compras cerradas y el ahorro de las comparadas por completo; es lo que se mide contra la meta. */
  mes: { compras: number; ahorro: number; parciales: number; nacionales: number }
  /** Compras con comparación parcial (no suman al ahorro) y compras sin comparación. */
  parciales: number
  /** Comparadas por completo, pero con un precio que es (o puede ser) el nacional de internet: tampoco suman al ahorro. */
  nacionales: number
  sinComparar: number
  /** Precios de la góndola vistos o confirmados en los últimos 14 días, por tienda. */
  gondola14: Partial<Record<Tienda, number>>
  /** Días de calendario (Bogotá) desde el último precio de internet que se trajo; null si nunca se trajo uno. */
  diasDesdeInternet: number | null
}

type CompraBase = Pick<Compra, 'estado' | 'borrado' | 'fecha_cierre' | 'fecha_inicio' | 'ahorro' | 'tienda_referencia' | 'items_comparados' | 'items_total' | 'notas'>
type PrecioBase = Pick<PrecioActual, 'tienda' | 'origen' | 'fuente' | 'precio' | 'fecha_verificado'>

/** ¿La compra tiene una comparación contra una tienda de referencia (y por tanto un ahorro)? */
export const tieneComparacion = (c: Pick<Compra, 'ahorro' | 'tienda_referencia'>): boolean => c.ahorro != null && !!c.tienda_referencia

/** ¿La comparación de esa compra cubrió todo lo comprado? Si no se sabe cuántos, se da por completa (igual que en el Historial). */
export const comparacionCompleta = (c: Pick<Compra, 'items_comparados' | 'items_total'>): boolean =>
  c.items_comparados == null || c.items_total == null || c.items_comparados >= c.items_total

/** ciudad: precios de Riohacha. nacional: la tienda de referencia usa el precio nacional de internet. pago: lo gastado lo usa, sin confirmar. */
type OrigenGuardado = 'ciudad' | 'nacional' | 'pago'
const MARCA_REF = /^ref:(ciudad|nacional|pago)$/
const MARCA_TIENDA = /^nac:/
const palabras = (notas: string | null | undefined) => (notas ?? '').split(/\s+/).filter(Boolean)

/**
 * Deja escrito en la compra, al cerrarla, de qué precios salió el ahorro y qué tiendas se compararon con un precio nacional de
 * internet. Va en `notas` (que ya se sincroniza y la app no muestra ni edita) para no exigir una columna nueva en la base de cada quien.
 */
export function notasConReferencia(notas: string, r: Pick<ResultadoCierre, 'referencia' | 'nacionales'>): string {
  const resto = palabras(notas).filter((x) => !MARCA_REF.test(x) && !MARCA_TIENDA.test(x))
  if (!r.referencia) return resto.join(' ')
  const origen: OrigenGuardado = r.referencia.nacional ? 'nacional' : r.referencia.pagoSinConfirmar ? 'pago' : 'ciudad'
  return [...resto, `ref:${origen}`, ...r.nacionales.map((t) => `nac:${t}`)].join(' ')
}

const marcaRef = (notas: string | null | undefined) =>
  palabras(notas).map((x) => MARCA_REF.exec(x)?.[1]).find(Boolean) as OrigenGuardado | undefined

/**
 * ¿De qué precios salió el ahorro? Las compras cerradas antes de guardar la marca no lo dicen: si la referencia fue D1 (que no
 * atiende Riohacha en línea) queda 'dudosa'; las demás se dan por buenas.
 */
export function origenReferencia(c: Pick<Compra, 'tienda_referencia' | 'notas'>): OrigenGuardado | 'dudosa' {
  return marcaRef(c.notas) ?? (c.tienda_referencia === 'D1' ? 'dudosa' : 'ciudad')
}

/** En «Si hubieras comprado todo en…»: ¿el total de esa tienda usa el precio nacional de internet? */
export function totalNacional(c: Pick<Compra, 'notas'>, t: Tienda): 'si' | 'dudoso' | 'no' {
  if (!marcaRef(c.notas)) return t === 'D1' ? 'dudoso' : 'no'
  return palabras(c.notas).includes(`nac:${t}`) ? 'si' : 'no'
}

/** Qué se puede afirmar del ahorro de una compra. Solo 'cuenta' suma al total, al mes y a la meta. */
export type ClaseAhorro = 'cuenta' | 'parcial' | 'nacional' | 'sin_comparar'
export function claseAhorro(c: Pick<Compra, 'ahorro' | 'tienda_referencia' | 'items_comparados' | 'items_total' | 'notas'>): ClaseAhorro {
  if (!tieneComparacion(c)) return 'sin_comparar'
  if (!comparacionCompleta(c)) return 'parcial'
  return origenReferencia(c) === 'ciudad' ? 'cuenta' : 'nacional'
}

/** Aviso de las compras cuyo ahorro no suma porque salió de un precio que no es (o puede no ser) de Riohacha. */
export const avisoNacionales = (n: number, cuales = ''): string =>
  `${n} ${n === 1 ? 'compra' : 'compras'}${cuales && ` ${cuales}`} no se suma${n === 1 ? '' : 'n'} al ahorro: ${n === 1 ? 'usa' : 'usan'} un precio que es, o puede ser, el nacional de internet y no el de Riohacha.`

export function misNumeros(compras: readonly CompraBase[], precios: readonly PrecioBase[], ahoraMs: number): MisNumeros {
  const cerradas = compras.filter((c) => c.estado === 'cerrada' && !c.borrado)
  const ultimos30 = cerradas.filter((c) => {
    const t = Date.parse(c.fecha_cierre || c.fecha_inicio)
    return !Number.isNaN(t) && t >= ahoraMs - 30 * DIA_MS
  }).length

  const ahorro = { compras: 0, total: 0, promedio: 0, conPerdida: 0 }
  const mes = { compras: 0, ahorro: 0, parciales: 0, nacionales: 0 }
  const mesActual = mesBogota(ahoraMs)
  let parciales = 0
  let nacionales = 0
  let sinComparar = 0
  for (const c of cerradas) {
    const t = Date.parse(c.fecha_cierre || c.fecha_inicio)
    const esDelMes = !Number.isNaN(t) && mesBogota(t) === mesActual
    if (esDelMes) mes.compras++
    const clase = claseAhorro(c)
    if (clase === 'sin_comparar') { sinComparar++; continue }
    if (clase === 'parcial') { parciales++; if (esDelMes) mes.parciales++; continue }
    if (clase === 'nacional') { nacionales++; if (esDelMes) mes.nacionales++; continue }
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

  return { compras: { total: cerradas.length, ultimos30 }, ahorro, mes, parciales, nacionales, sinComparar, gondola14, diasDesdeInternet }
}
