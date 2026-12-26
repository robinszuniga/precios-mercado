import { describe, expect, it } from 'vitest'
import { claseAhorro, comparacionCompleta, misNumeros, notasConReferencia, origenReferencia, tieneComparacion, totalNacional } from '../src/misNumeros.ts'

const AHORA = Date.parse('2026-12-26T12:00:00-05:00')
const hace = (dias: number) => new Date(AHORA - dias * 86_400_000).toISOString()
const compra = (extra: Record<string, unknown> = {}) => ({
  estado: 'cerrada' as const, borrado: false, fecha_cierre: hace(2), fecha_inicio: hace(2), ahorro: 5000, tienda_referencia: 'EXITO',
  items_comparados: 5, items_total: 5, notas: '', ...extra,
})
const precio = (extra: Record<string, unknown> = {}) => ({
  tienda: 'D1' as const, origen: 'tienda' as const, fuente: 'manual' as const, precio: 4500, fecha_verificado: hace(1), ...extra,
})

describe('comparacionCompleta', () => {
  it('completa si se comparó todo, o si no se sabe cuántos', () => {
    expect(comparacionCompleta({ items_comparados: 5, items_total: 5 })).toBe(true)
    expect(comparacionCompleta({ items_comparados: null, items_total: null })).toBe(true)
    expect(comparacionCompleta({ items_comparados: 3, items_total: 5 })).toBe(false)
  })
})

describe('misNumeros: compras y ahorro', () => {
  it('sin nada guardado, todo en cero y sin inventar', () => {
    expect(misNumeros([], [], AHORA)).toEqual({
      compras: { total: 0, ultimos30: 0 }, ahorro: { compras: 0, total: 0, promedio: 0, conPerdida: 0 }, mes: { compras: 0, ahorro: 0, parciales: 0, nacionales: 0 }, parciales: 0, nacionales: 0, sinComparar: 0, gondola14: {}, diasDesdeInternet: null,
    })
  })

  it('cuenta las compras cerradas, y las de los últimos 30 días aparte; las abiertas y borradas no cuentan', () => {
    const n = misNumeros([
      compra({ fecha_cierre: hace(3) }), compra({ fecha_cierre: hace(29) }), compra({ fecha_cierre: hace(31) }),
      compra({ estado: 'en_curso' }), compra({ borrado: true }),
    ], [], AHORA)
    expect(n.compras).toEqual({ total: 3, ultimos30: 2 })
  })

  it('suma y promedia el ahorro solo de las compras comparadas por completo; una que salió peor se cuenta aparte', () => {
    const n = misNumeros([
      compra({ ahorro: 9000 }), compra({ ahorro: 3000 }), compra({ ahorro: -2000 }),
      compra({ ahorro: 50_000, items_comparados: 2, items_total: 6 }), // parcial: no suma
      compra({ ahorro: null, tienda_referencia: '' }), // sin comparación
    ], [], AHORA)
    expect(n.ahorro).toEqual({ compras: 3, total: 10_000, promedio: 3333, conPerdida: 1 })
    expect(n.parciales).toBe(1)
    expect(n.sinComparar).toBe(1)
  })

  it('el cierre sin fecha usa la de inicio; una fecha ilegible no cuenta como reciente', () => {
    const n = misNumeros([compra({ fecha_cierre: '', fecha_inicio: hace(5) }), compra({ fecha_cierre: 'basura', fecha_inicio: 'basura' })], [], AHORA)
    expect(n.compras).toEqual({ total: 2, ultimos30: 1 })
  })
})

describe('misNumeros: este mes (para la meta)', () => {
  it('suma solo las compras de este mes comparadas por completo, en hora de Bogotá, y cuenta aparte las parciales', () => {
    const n = misNumeros([
      compra({ fecha_cierre: '2026-12-03T10:00:00.000-05:00', ahorro: 9000 }),
      compra({ fecha_cierre: '2026-12-20T10:00:00.000-05:00', ahorro: -2000 }),
      compra({ fecha_cierre: '2026-12-21T10:00:00.000-05:00', ahorro: 50_000, items_comparados: 1, items_total: 6 }), // parcial
      compra({ fecha_cierre: '2026-11-30T21:00:00.000-05:00', ahorro: 7000 }), // mes anterior
      compra({ fecha_cierre: '2026-12-31T22:00:00.000-05:00', ahorro: 4000 }), // todavía diciembre en Bogotá, aunque ya sea enero en UTC
    ], [], AHORA)
    expect(n.mes).toEqual({ compras: 4, ahorro: 11_000, parciales: 1, nacionales: 0 })
  })

  it('sin compras este mes, todo en cero', () => {
    expect(misNumeros([compra({ fecha_cierre: '2026-10-01T10:00:00.000-05:00' })], [], AHORA).mes).toEqual({ compras: 0, ahorro: 0, parciales: 0, nacionales: 0 })
  })
})

describe('misNumeros: qué tan frescos están los precios', () => {
  it('cuenta los precios de la góndola vistos en los últimos 14 días, por tienda', () => {
    const n = misNumeros([], [
      precio({ tienda: 'D1' }), precio({ tienda: 'D1', fecha_verificado: hace(13) }), precio({ tienda: 'D1', fecha_verificado: hace(20) }),
      precio({ tienda: 'ARA' }), precio({ tienda: 'METRO', precio: null }),
    ], AHORA)
    expect(n.gondola14).toEqual({ D1: 2, ARA: 1 })
  })

  it('los días desde el último precio de internet; los anotados a mano no cuentan como de internet', () => {
    const n = misNumeros([], [
      precio({ origen: 'online', fuente: 'auto', fecha_verificado: hace(7) }),
      precio({ origen: 'online', fuente: 'auto', fecha_verificado: hace(3) }),
      precio({ origen: 'tienda', fuente: 'manual', fecha_verificado: hace(0.5) }),
    ], AHORA)
    expect(n.diasDesdeInternet).toBe(3)
    expect(misNumeros([], [precio()], AHORA).diasDesdeInternet).toBeNull()
  })

  it('cuenta días de calendario de Bogotá, no ventanas de 24 horas', () => {
    const internet = (fecha: string) => [precio({ origen: 'online', fuente: 'auto', fecha_verificado: fecha })]
    const manana7am = Date.parse('2026-12-27T07:00:00-05:00')
    // Traído ayer a las 11 p. m.: solo pasaron 8 horas, pero ya es otro día.
    expect(misNumeros([], internet('2026-12-26T23:00:00-05:00'), manana7am).diasDesdeInternet).toBe(1)
    // Traído anteayer a las 11:30 p. m.: pasaron 31 horas y media, pero son dos días de calendario.
    expect(misNumeros([], internet('2026-12-25T23:30:00-05:00'), manana7am).diasDesdeInternet).toBe(2)
    // El mismo día, a cualquier hora, es hoy.
    expect(misNumeros([], internet('2026-12-27T00:30:00-05:00'), manana7am).diasDesdeInternet).toBe(0)
  })

  it('tieneComparacion: hace falta el ahorro y la tienda de referencia', () => {
    expect(tieneComparacion({ ahorro: 100, tienda_referencia: 'D1' })).toBe(true)
    expect(tieneComparacion({ ahorro: null, tienda_referencia: 'D1' })).toBe(false)
    expect(tieneComparacion({ ahorro: 100, tienda_referencia: '' })).toBe(false)
  })

  it('un precio de internet de hoy son 0 días, no negativos aunque el reloj del celular vaya atrasado', () => {
    expect(misNumeros([], [precio({ origen: 'online', fuente: 'auto', fecha_verificado: hace(-1) })], AHORA).diasDesdeInternet).toBe(0)
  })
})

describe('precio nacional de internet (D1): no suma al ahorro ni a la meta', () => {
  it('la marca se guarda sin perder otras notas y se reemplaza, no se acumula', () => {
    const r = (nacional: boolean, pagoSinConfirmar: boolean, nacionales: ('D1' | 'EXITO')[] = []) => ({ referencia: { nacional, pagoSinConfirmar } as never, nacionales })
    expect(notasConReferencia('', r(true, true, ['D1']))).toBe('ref:nacional nac:D1')
    expect(notasConReferencia('mi nota', r(false, false))).toBe('mi nota ref:ciudad')
    expect(notasConReferencia('mi nota ref:ciudad nac:EXITO', r(false, true, ['D1']))).toBe('mi nota ref:pago nac:D1')
    expect(notasConReferencia('mi nota', { referencia: null, nacionales: [] })).toBe('mi nota')
  })

  it('totalNacional: lo que diga la marca; en una compra vieja, D1 queda en duda', () => {
    expect(totalNacional({ notas: 'ref:ciudad nac:D1' }, 'D1')).toBe('si')
    expect(totalNacional({ notas: 'ref:ciudad nac:D1' }, 'EXITO')).toBe('no')
    expect(totalNacional({ notas: 'ref:ciudad' }, 'D1')).toBe('no')
    expect(totalNacional({ notas: '' }, 'D1')).toBe('dudoso')
    expect(totalNacional({ notas: '' }, 'EXITO')).toBe('no')
  })

  it('con marca manda la marca, sea la tienda que sea; sin marca, solo D1 queda en duda', () => {
    expect(origenReferencia({ tienda_referencia: 'D1', notas: 'ref:ciudad' })).toBe('ciudad')
    expect(origenReferencia({ tienda_referencia: 'D1', notas: 'ref:nacional' })).toBe('nacional')
    expect(origenReferencia({ tienda_referencia: 'OLIMPICA', notas: 'ref:nacional' })).toBe('nacional')
    expect(origenReferencia({ tienda_referencia: 'D1', notas: '' })).toBe('dudosa')
    expect(origenReferencia({ tienda_referencia: 'EXITO', notas: '' })).toBe('ciudad')
    expect(origenReferencia({ tienda_referencia: 'EXITO', notas: undefined as never })).toBe('ciudad') // fila vieja sin el campo
  })

  it('clasifica: sin comparar, parcial (aunque sea nacional), nacional y la que cuenta', () => {
    expect(claseAhorro(compra({ ahorro: null }))).toBe('sin_comparar')
    expect(claseAhorro(compra({ items_comparados: 1, notas: 'ref:nacional' }))).toBe('parcial')
    expect(claseAhorro(compra({ notas: 'ref:nacional' }))).toBe('nacional')
    expect(claseAhorro(compra({ notas: 'ref:pago' }))).toBe('nacional')
    expect(claseAhorro(compra({ tienda_referencia: 'D1', notas: 'ref:ciudad' }))).toBe('cuenta')
  })

  it('no entra en el total, el promedio, las que salieron peor ni el mes; se cuenta aparte', () => {
    const n = misNumeros([
      compra({ ahorro: 9000 }),
      compra({ ahorro: 1000, tienda_referencia: 'D1', notas: 'ref:ciudad' }), // D1 con precios vistos en el estante: vale
      compra({ ahorro: -70_000, tienda_referencia: 'D1', notas: 'ref:nacional' }),
      compra({ ahorro: 40_000, tienda_referencia: 'D1' }), // cerrada antes de guardar la marca
      compra({ ahorro: 40_000, tienda_referencia: 'D1', fecha_cierre: hace(60) }), // de otro mes
    ], [], AHORA)
    expect(n.ahorro).toEqual({ compras: 2, total: 10_000, promedio: 5000, conPerdida: 0 })
    expect(n.mes).toEqual({ compras: 4, ahorro: 10_000, parciales: 0, nacionales: 2 })
    expect(n.nacionales).toBe(3)
  })
})
