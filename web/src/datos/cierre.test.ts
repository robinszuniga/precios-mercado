import { beforeEach, describe, expect, it } from 'vitest'
import type { Compra, Observacion } from '@shared/esquema.ts'
import { isoBogota } from '@shared/fechas.ts'
import { cerrarCompra } from './cierre.ts'
import { db } from './db.ts'
import { guardar, nuevaPresentacion, nuevoDetalle, nuevoProducto } from './escritura.ts'

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('cerrar compra', () => {
  it('solo lo confirmado se vuelve precio de tienda; un sugerido de internet aceptado sin mirar no', async () => {
    const [arroz] = await guardar('Productos', nuevoProducto({ nombre: 'Arroz' }))
    const [aceite] = await guardar('Productos', nuevoProducto({ nombre: 'Aceite', unidad_base: 'ml' }))
    const [pArroz] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: arroz.producto_id, tienda: 'D1', contenido: 1000 }))
    const [pAceite] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: aceite.producto_id, tienda: 'EXITO', contenido: 1000 }))
    const compra: Compra = {
      compra_id: 'c1', estado: 'en_curso', fecha_inicio: '2026-09-27T10:00:00.000-05:00', fecha_cierre: '', presupuesto: 50000,
      tiendas_hoy: 'D1,EXITO', total_final: null, tienda_referencia: '', total_referencia: null, items_comparados: null, items_total: null,
      ahorro: null, notas: '', updated_at: '', borrado: false,
    }
    await guardar('Compras', compra)
    await guardar('Compras_detalle', [
      nuevoDetalle('c1', { producto_id: arroz.producto_id, presentacion_id: pArroz.presentacion_id, tienda: 'D1', cantidad: 1, precio_unitario: 4200, subtotal: 4200, estado: 'en_carrito', precio_confirmado: true }),
      nuevoDetalle('c1', { producto_id: aceite.producto_id, presentacion_id: pAceite.presentacion_id, tienda: 'EXITO', cantidad: 1, precio_unitario: 11900, subtotal: 11900, estado: 'en_carrito', precio_confirmado: false }),
    ])
    const r = await cerrarCompra(compra)
    expect(r.totalFinal).toBe(16100)
    expect(await db.preciosActuales.get(`${pArroz.presentacion_id}|tienda`)).toMatchObject({ precio: 4200, fuente: 'compra' })
    expect(await db.preciosActuales.get(`${pAceite.presentacion_id}|tienda`)).toBeUndefined()
    const cierre = (await db.outbox.toArray()).find((e) => e.tipo === 'cerrarCompra')!
    const obs = cierre.payload.observaciones as Observacion[]
    expect(obs.map((o) => o.presentacion_id)).toEqual([pArroz.presentacion_id])
    expect((await db.compras.get('c1'))?.estado).toBe('cerrada')
  })

  it.each([
    ['online', 'DEFAULT', 'ref:nacional nac:D1'],
    ['online', 'RIOHACHA', 'ref:ciudad'],
    ['tienda', '', 'ref:ciudad'],
  ] as const)('guarda (y envía) si la referencia D1 salió de un precio nacional: %s %s → %s', async (origen, region, marca) => {
    const [arroz] = await guardar('Productos', nuevoProducto({ nombre: 'Arroz' }))
    const [pExito] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: arroz.producto_id, tienda: 'EXITO', contenido: 1000 }))
    const [pD1] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: arroz.producto_id, tienda: 'D1', contenido: 1000 }))
    const ahora = isoBogota(Date.now())
    await db.preciosActuales.put({
      clave: `${pD1.presentacion_id}|${origen}`, presentacion_id: pD1.presentacion_id, tienda: 'D1', origen, fuente: origen === 'tienda' ? 'manual' : 'auto',
      precio: 4000, precio_lista: null, disponible: true, region, fecha_observado: ahora, fecha_verificado: ahora,
    } as never)
    const compra = {
      compra_id: 'c2', estado: 'en_curso', fecha_inicio: ahora, fecha_cierre: '', presupuesto: null, tiendas_hoy: 'EXITO', total_final: null,
      tienda_referencia: '', total_referencia: null, items_comparados: null, items_total: null, ahorro: null, notas: '', updated_at: '', borrado: false,
    } as Compra
    await guardar('Compras', compra)
    // Sugerido aceptado sin confirmar: Éxito queda sin precio propio y la única comparación posible es D1.
    await guardar('Compras_detalle', [nuevoDetalle('c2', { producto_id: arroz.producto_id, presentacion_id: pExito.presentacion_id, tienda: 'EXITO', cantidad: 1, precio_unitario: 3000, subtotal: 3000, estado: 'en_carrito', precio_confirmado: false })])
    await cerrarCompra(compra)
    expect(await db.compras.get('c2')).toMatchObject({ tienda_referencia: 'D1', ahorro: 1000, notas: marca })
    const envio = (await db.outbox.toArray()).find((e) => e.tipo === 'cerrarCompra')!
    expect((envio.payload.compra as Compra).notas).toBe(marca)
  })

  it.each([
    ['sugerido de internet aceptado sin confirmar', false, 0, null, 'ref:pago nac:D1'],
    ['lo mismo, aunque ese precio ya haya vencido al cerrar', false, 10, null, 'ref:pago'],
    ['precio visto en el estante', true, 0, null, 'ref:ciudad'],
    ['sin confirmar, pero igual a uno viejo del estante', false, 10, 3000, 'ref:ciudad'],
  ] as const)('comprado en D1 con referencia Éxito: %s', async (_caso, confirmado, dias, estante, marca) => {
    const [arroz] = await guardar('Productos', nuevoProducto({ nombre: 'Arroz' }))
    const [pExito] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: arroz.producto_id, tienda: 'EXITO', contenido: 1000 }))
    const [pD1] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: arroz.producto_id, tienda: 'D1', contenido: 1000 }))
    const ahora = isoBogota(Date.now())
    const fila = (id: string, tienda: string, origen: string, region: string, precio: number, edad: number) => {
      const f = isoBogota(Date.now() - edad * 86_400_000)
      return { clave: `${id}|${origen}`, presentacion_id: id, tienda, origen, fuente: 'auto', precio, precio_lista: null, disponible: true, region, fecha_observado: f, fecha_verificado: f }
    }
    await db.preciosActuales.bulkPut([
      fila(pExito.presentacion_id, 'EXITO', 'online', 'RIOHACHA', 5000, 0), fila(pD1.presentacion_id, 'D1', 'online', 'DEFAULT', 3000, dias),
      ...(estante ? [fila(pD1.presentacion_id, 'D1', 'tienda', '', estante, 100)] : []),
    ] as never[])
    const compra = { compra_id: 'c3', estado: 'en_curso', fecha_inicio: ahora, fecha_cierre: '', presupuesto: null, tiendas_hoy: 'D1', total_final: null, tienda_referencia: '', total_referencia: null, items_comparados: null, items_total: null, ahorro: null, notas: '', updated_at: '', borrado: false } as Compra
    await guardar('Compras', compra)
    await guardar('Compras_detalle', [nuevoDetalle('c3', { producto_id: arroz.producto_id, presentacion_id: pD1.presentacion_id, tienda: 'D1', cantidad: 1, precio_unitario: 3000, subtotal: 3000, estado: 'en_carrito', precio_confirmado: confirmado })])
    await cerrarCompra(compra)
    // Con el precio del estante, D1 mismo es la referencia más barata (ahorro 0); si no, Éxito.
    expect((await db.compras.get('c3'))?.notas).toBe(marca)
  })
})
