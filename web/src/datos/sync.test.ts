import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db.ts'
import { guardar, nuevoProducto, registrarPrecioManual, nuevaPresentacion } from './escritura.ts'

// La sincronización con la nube (envío, descarga, versiones, conflictos) se prueba en syncCloud.test.ts y, contra un Postgres real,
// en syncPostgres.integracion.test.ts. Aquí queda lo que se escribe en el celular antes de sincronizar.

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('precios locales', () => {
  it('anotar un precio lo muestra al instante y lo encola como observación', async () => {
    const [p] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: 'x', tienda: 'D1', contenido: 1000 }))
    await registrarPrecioManual(p, 4500)
    const actual = await db.preciosActuales.get(`${p.presentacion_id}|tienda`)
    expect(actual).toMatchObject({ precio: 4500, origen: 'tienda', fuente: 'manual' })
    const cola = await db.outbox.toArray()
    // La observación viaja junto con el precio actual y el histórico que produjo.
    expect(cola.at(-1)?.payload.cambios).toEqual([
      expect.objectContaining({ tabla: 'Observaciones' }),
      expect.objectContaining({ tabla: 'Precios_actuales' }),
      expect.objectContaining({ tabla: 'Precios' }),
    ])
  })
})

describe('lo que se escribe en el celular antes de enviarse', () => {
  it('una edición siempre queda con fecha posterior a la que traía la fila (reloj atrasado)', async () => {
    const futuro = '2099-01-01T00:00:00.000-05:00'
    const [p] = await guardar('Productos', { ...nuevoProducto({ nombre: 'Arroz' }), updated_at: futuro })
    const [editado] = await guardar('Productos', { ...(await db.productos.get(p.producto_id))!, updated_at: futuro, nombre: 'Arroz 2' })
    expect(editado.updated_at > futuro).toBe(true)
  })

  it('una lista enorme se encola en tandas de 100 (el servidor no rechaza todo)', async () => {
    await guardar('Productos', Array.from({ length: 250 }, (_, i) => nuevoProducto({ nombre: `P${i}` })))
    const entradas = await db.outbox.toArray()
    expect(entradas.map((e) => (e.payload.cambios as unknown[]).length)).toEqual([100, 100, 50])
  })
})
