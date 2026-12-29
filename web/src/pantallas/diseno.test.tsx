import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ salir: vi.fn(async () => ({ error: null as null | { message: string } })) }))
vi.mock('../datos/supabase.ts', () => ({
  supabaseConfigurado: true,
  clienteDeCuenta: () => null,
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'aaaa', email: 'a@local.test' } } }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signOut: h.salir,
    },
  },
}))

import { Acceso } from '../app/Acceso.tsx'
import { db } from '../datos/db.ts'
import { agregarALaCompra, compraAbierta, guardar, nuevaPresentacion, nuevoProducto, observacion, registrarObservaciones } from '../datos/escritura.ts'
import { Ajustes } from './Ajustes.tsx'
import { Plan } from './Plan.tsx'
import { DetalleProducto } from './Producto.tsx'

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())) })

type Precio = { tienda: 'D1' | 'OLIMPICA' | 'EXITO'; precio: number; origen?: 'tienda' | 'online'; region?: '' | 'RIOHACHA' | 'DEFAULT'; dias?: number }
async function producto(nombre: string, precios: Precio[]) {
  const [p] = await guardar('Productos', nuevoProducto({ nombre, recurrente: true }))
  for (const x of precios) {
    const [pr] = await guardar('Presentaciones', nuevaPresentacion({ producto_id: p.producto_id, tienda: x.tienda, marca: 'Diana', contenido: 1000 }))
    const o = observacion({ presentacion: pr, precio: x.precio, origen: x.origen ?? 'tienda', fuente: x.origen === 'online' ? 'auto' : 'manual', region: x.region ?? '' })
    if (x.dias) o.fecha_observado = new Date(Date.now() - x.dias * 864e5).toISOString()
    await registrarObservaciones([o])
  }
  return p
}
const texto = (e: Element) => e.textContent!.replace(/\u00a0/g, ' ')

describe('Producto: la tienda más barata va primero', () => {
  it('la ganadora va sola arriba, con su luz; las otras dicen cuánto más cuestan y las sin precio se pueden anotar', async () => {
    const p = await producto('Arroz', [{ tienda: 'EXITO', precio: 4780, origen: 'online', region: 'DEFAULT' }, { tienda: 'D1', precio: 3980 }, { tienda: 'OLIMPICA', precio: 4290 }])
    const { container } = render(<DetalleProducto id={p.producto_id} />)
    const ganadora = await screen.findByRole('button', { name: /Más barato.*D1.*anotar precio/ })
    expect(texto(ganadora)).toMatch(/\$ 3\.980 \/kg.*\$ 310\/kg menos que en Olímpica/)
    expect(container.querySelector('[data-luz]')).toHaveAttribute('data-luz', 'D1')
    const filas = within(screen.getByText('En las otras tiendas').parentElement!).getAllByRole('listitem').map(texto)
    expect(filas[0]).toMatch(/Olímpica.*\+\$ 310/)
    expect(filas[1]).toMatch(/Éxito.*precio nacional.*\+\$ 800/)
    for (const t of ['Metro', 'Ara']) expect(screen.getByRole('button', { name: `${t}: anotar precio` })).toBeInTheDocument()
    fireEvent.click(ganadora)
    expect(await screen.findByLabelText('Tienda')).toHaveValue('D1')
  })

  it('un precio vencido no se pierde: queda en la lista y dice que hay que actualizarlo', async () => {
    const p = await producto('Arroz', [{ tienda: 'D1', precio: 3980, dias: 400 }])
    render(<DetalleProducto id={p.producto_id} />)
    expect(await screen.findByRole('button', { name: /D1.*Vencido.*3\.980.*anotar precio/ })).toBeInTheDocument()
    expect(screen.queryByText('Más barato')).toBeNull()
  })
})

describe('Plan: primero el total', () => {
  it('sin compra armada muestra la imagen, deja traer precios y un botón la arma', async () => {
    await producto('Arroz', [{ tienda: 'D1', precio: 3980 }])
    render(<Plan />)
    expect(await screen.findByRole('button', { name: /Traer precios/ })).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Armar compra con mis productos' }))
    expect(await screen.findByText(/Total con este plan/)).toBeInTheDocument()
    expect(screen.queryByText('No hay compra armada')).toBeNull()
  })

  it('el total y «Ir a comprar» van antes que la lista; un precio nacional conserva su etiqueta', async () => {
    const p = await producto('Arroz', [{ tienda: 'EXITO', precio: 3000, origen: 'online', region: 'DEFAULT' }, { tienda: 'D1', precio: 3980 }])
    await agregarALaCompra(p, ['D1', 'EXITO'])
    await guardar('Compras', { ...(await compraAbierta())!, presupuesto: 2000 })
    render(<Plan />)
    const total = await screen.findByText(/Total con este plan/)
    const ir = screen.getByRole('link', { name: 'Ir a comprar' })
    const fila = screen.getByRole('button', { name: /^Arroz/ })
    expect(total.compareDocumentPosition(ir) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(ir.compareDocumentPosition(fila) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(fila).getByText(/precio nacional/)).toBeInTheDocument()
    expect(texto(screen.getByRole('button', { name: /Te faltan/ }))).toMatch(/Te faltan \$ 1\.000 de \$ 2\.000/)
  })
})

describe('la cuenta vive en Ajustes', () => {
  it('muestra el correo, cierra la sesión y, si falla, dice por qué', async () => {
    h.salir.mockResolvedValueOnce({ error: { message: 'sin red' } })
    render(<Acceso><Ajustes /></Acceso>)
    const boton = await screen.findByRole('button', { name: 'Cerrar sesión' })
    expect(screen.getByText('a@local.test')).toBeInTheDocument()
    fireEvent.click(boton)
    await waitFor(() => expect(h.salir).toHaveBeenCalled())
    // Antes del título: al fallar la pantalla vuelve arriba, y más abajo no se vería.
    const error = await screen.findByText(/No se pudo cerrar sesión: sin red/)
    const titulo = await screen.findByRole('heading', { name: 'Ajustes' })
    expect(error.compareDocumentPosition(titulo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
