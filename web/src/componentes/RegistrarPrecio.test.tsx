import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { precioEfectivo } from '@shared/precioEfectivo.ts'
import { db, leerMeta } from '../datos/db.ts'
import { guardar, nuevaPresentacion, nuevoProducto, registrarPrecioManual } from '../datos/escritura.ts'
import { RegistrarPrecio } from './RegistrarPrecio.tsx'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

async function abrir(pagina?: boolean, tienda: 'EXITO' | 'D1' = 'EXITO') {
  const [producto] = await guardar('Productos', nuevoProducto({ nombre: 'Arroz' }))
  const [pres] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: producto.producto_id, tienda, nombre_en_tienda: 'Arroz Diana 1000 g', contenido: 1000 }))
  const onListo = vi.fn()
  render(<RegistrarPrecio producto={producto} presentaciones={[pres]} actualesDe={new Map()} tiendaInicial={tienda} pagina={pagina} onListo={onListo} />)
  return { pres, onListo }
}
const CASILLA = /precio de la página de Éxito \(nacional\)/

describe('anotar el precio de la página de Éxito', () => {
  it('abre la búsqueda en Éxito y guarda el precio como nacional de internet, no como el del estante', async () => {
    const { pres, onListo } = await abrir(true)
    expect(screen.getByRole('link', { name: /Buscarlo en Éxito/ })).toHaveAttribute('href', 'https://www.exito.com/s?q=Arroz%20Diana%201000%20g')
    fireEvent.change(screen.getByLabelText(/Cuánto vale en su página/), { target: { value: '5.776' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar precio' }))
    await waitFor(() => expect(onListo).toHaveBeenCalled())
    const [a] = await db.preciosActuales.toArray()
    expect(a).toMatchObject({ precio: 5776, origen: 'online', fuente: 'manual', region: 'DEFAULT' })
    expect(await leerMeta('ultimaTienda', null)).toBeNull()

    // El del estante sigue mandando sobre el de la página.
    const v = { auto: 7, tiendaAmarillo: 7, tiendaMax: 30 } as never
    const ahora = () => new Date().toISOString()
    expect(precioEfectivo(await db.preciosActuales.toArray(), v, ahora()).efectivo?.distintivo).toBe('online_nac')
    await registrarPrecioManual(pres, 6100)
    expect(precioEfectivo(await db.preciosActuales.toArray(), v, ahora()).efectivo).toMatchObject({ precio: 6100, distintivo: 'tienda' })
  })

  it('sin marcar la casilla se guarda como precio del estante', async () => {
    const { onListo } = await abrir(false)
    expect(screen.getByLabelText(CASILLA)).not.toBeChecked()
    expect(screen.queryByRole('link')).toBeNull()
    fireEvent.change(screen.getByLabelText(/Cuánto vale en la tienda/), { target: { value: '6100' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar precio' }))
    await waitFor(() => expect(onListo).toHaveBeenCalled())
    expect((await db.preciosActuales.toArray())[0]).toMatchObject({ origen: 'tienda', region: '' })
  })

  it('no se ofrece dentro del modo tienda ni en las demás tiendas', async () => {
    await abrir(undefined)
    expect(screen.queryByLabelText(CASILLA)).toBeNull()
    await abrir(true, 'D1')
    expect(screen.queryByLabelText(/precio de la página/)).toBeNull()
  })
})
