import { beforeEach, describe, expect, it } from 'vitest'
import { anotarCambios, db } from './db.ts'
import { agregarALaCompra, asegurarCompra, guardar, nuevaPresentacion, nuevoProducto, observacion, quitarDeLaCompra, registrarObservaciones, restaurarDetalle } from './escritura.ts'
import { isoBogota } from '@shared/fechas.ts'

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

const vivos = async () => (await db.detalle.toArray()).filter((d) => !d.borrado)

describe('doble toque no duplica', () => {
  it('"Armar compra" dos veces seguidas deja una sola compra abierta', async () => {
    await guardar('Productos', nuevoProducto({ nombre: 'Arroz', recurrente: true }))
    const [a, b] = await Promise.all([asegurarCompra([]), asegurarCompra([])])
    expect(a.compra_id).toBe(b.compra_id)
    expect(await db.compras.count()).toBe(1)
    expect(await vivos()).toHaveLength(1)
  })

  it('"+ Agregar" dos veces (o dos productos sin compra abierta) no crea dos compras ni dos líneas', async () => {
    const [arroz] = await guardar('Productos', nuevoProducto({ nombre: 'Arroz' }))
    const [sal] = await guardar('Productos', nuevoProducto({ nombre: 'Sal' }))
    await Promise.all([agregarALaCompra(arroz, []), agregarALaCompra(arroz, []), agregarALaCompra(sal, [])])
    expect(await db.compras.count()).toBe(1)
    expect((await vivos()).map((d) => d.producto_id).sort()).toEqual([arroz.producto_id, sal.producto_id].sort())
  })

  it('Deshacer no duplica si el producto ya se volvió a agregar', async () => {
    const [arroz] = await guardar('Productos', nuevoProducto({ nombre: 'Arroz' }))
    await agregarALaCompra(arroz, [])
    const quitado = (await quitarDeLaCompra(arroz.producto_id))!
    await agregarALaCompra(arroz, [])
    await restaurarDetalle(quitado)
    expect(await vivos()).toHaveLength(1)
  })
})

describe('Novedades: los precios de internet que cambian al traerlos', () => {
  const hace = (min: number) => isoBogota(Date.now() - min * 60_000)
  async function presentacion() {
    const [p] = await guardar('Productos', nuevoProducto({ nombre: 'Arroz', unidad_base: 'g' }))
    const [pres] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: p.producto_id, tienda: 'EXITO', contenido: 1000, sku_id: 's1', auto: true }))
    return pres
  }
  const internet = (pres: Awaited<ReturnType<typeof presentacion>>, precio: number | null, min: number) =>
    ({ ...observacion({ presentacion: pres, precio, origen: 'online', fuente: 'auto', region: 'DEFAULT' }), fecha_observado: hace(min) })

  it('un precio de internet que baja se anota con su antes y su después; el primero (sin con qué compararlo) no', async () => {
    const pres = await presentacion()
    await registrarObservaciones([internet(pres, 5000, 120)])
    expect(await db.cambios.count()).toBe(0)
    await registrarObservaciones([internet(pres, 4000, 60)])
    expect((await db.cambios.toArray()).map(({ id: _id, fecha: _f, ...c }) => c)).toEqual([
      { presentacion_id: pres.presentacion_id, tienda: 'EXITO', origen: 'online', antes: 5000, despues: 4000 },
    ])
  })

  it('el mismo precio otra vez, o uno que no está disponible, no anota nada', async () => {
    const pres = await presentacion()
    await registrarObservaciones([internet(pres, 5000, 120)])
    await registrarObservaciones([internet(pres, 5000, 60)])
    await registrarObservaciones([{ ...internet(pres, null, 30), disponible: false }])
    expect(await db.cambios.count()).toBe(0)
  })

  it('el precio que la persona anota en la góndola no es una novedad (lo escribió ella)', async () => {
    const pres = await presentacion()
    await registrarObservaciones([{ ...observacion({ presentacion: pres, precio: 5000, origen: 'tienda', fuente: 'manual' }), fecha_observado: hace(120) }])
    await registrarObservaciones([{ ...observacion({ presentacion: pres, precio: 3000, origen: 'tienda', fuente: 'manual' }), fecha_observado: hace(60) }])
    expect(await db.cambios.count()).toBe(0)
  })

  it('la serie de internet y la de la góndola no se mezclan: un precio de internet distinto al anotado en la góndola no es un cambio', async () => {
    const pres = await presentacion()
    await registrarObservaciones([{ ...observacion({ presentacion: pres, precio: 5000, origen: 'tienda', fuente: 'manual' }), fecha_observado: hace(120) }])
    await registrarObservaciones([internet(pres, 4000, 60)])
    expect(await db.cambios.count()).toBe(0)
  })

  it('varios precios en una sola tanda: se anotan los que cambiaron y solo esos', async () => {
    const [a, b] = [await presentacion(), await presentacion()]
    await registrarObservaciones([internet(a, 5000, 120), internet(b, 7000, 120)])
    await registrarObservaciones([internet(a, 4500, 60), internet(b, 7000, 60)])
    expect((await db.cambios.toArray()).map((c) => [c.presentacion_id, c.antes, c.despues])).toEqual([[a.presentacion_id, 5000, 4500]])
  })

  it('con más de 300 cambios se quedan los más grandes, no los últimos por orden de llegada', async () => {
    const fila = (i: number, precio: number, fecha: string) => ({
      clave: `p${i}|online`, presentacion_id: `p${i}`, tienda: 'OLIMPICA' as const, origen: 'online' as const, fuente: 'auto' as const, precio, precio_lista: precio,
      disponible: true, region: 'RIOHACHA' as const, fecha_observado: fecha, fecha_verificado: fecha,
    })
    const antes = new Map(Array.from({ length: 400 }, (_, i) => [`p${i}|online`, fila(i, 1000, '2026-09-29T06:00:00.000-05:00')]))
    const ahora = Array.from({ length: 400 }, (_, i) => fila(i, 1000 + (i + 1) * 10, '2026-09-30T06:00:00.000-05:00'))
    await anotarCambios(db, ahora, antes)
    const guardados = await db.cambios.toArray()
    expect(guardados).toHaveLength(300)
    expect(guardados.some((c) => c.presentacion_id === 'p399')).toBe(true) // el de mayor variación
    expect(guardados.some((c) => c.presentacion_id === 'p0')).toBe(false) // el más chico se descarta
  })
})
