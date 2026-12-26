import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../datos/db.ts'
import { MisNumeros } from './MisNumeros.tsx'

const DIA = 86_400_000
const hace = (dias: number) => new Date(Date.now() - dias * DIA).toISOString()
const compra = (id: string, extra: Record<string, unknown> = {}) => ({
  compra_id: id, estado: 'cerrada', fecha_inicio: hace(3), fecha_cierre: hace(3), updated_at: hace(3), borrado: false,
  tienda_referencia: 'EXITO', ahorro: 4000, items_comparados: 4, items_total: 4, total_final: 50_000, ...extra,
})
const precio = (clave: string, extra: Record<string, unknown> = {}) => ({
  clave, presentacion_id: clave.split('|')[0], tienda: 'D1', origen: 'tienda', fuente: 'manual', precio: 4500, precio_lista: null,
  disponible: true, region: '', fecha_observado: hace(1), fecha_verificado: hace(1), ...extra,
})

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('Mis números', () => {
  it('sin nada guardado no ocupa espacio', async () => {
    const { container } = render(<MisNumeros />)
    await new Promise((r) => setTimeout(r, 150))
    expect(container.textContent).toBe('')
  })

  it('dice cuánto se usa, cuánto ahorra (solo con comparaciones completas) y qué tan frescos están los precios', async () => {
    await db.compras.bulkPut([
      compra('c1', { ahorro: 9000 }), compra('c2', { ahorro: -3000 }),
      compra('c3', { ahorro: 70_000, items_comparados: 1, items_total: 6 }), // parcial: no suma
      compra('c4', { fecha_cierre: hace(40), fecha_inicio: hace(40), ahorro: 6000 }),
    ] as never[])
    await db.preciosActuales.bulkPut([
      precio('a|tienda'), precio('b|tienda'), precio('c|tienda', { tienda: 'ARA' }),
      precio('d|online', { origen: 'online', fuente: 'auto', fecha_verificado: hace(2) }),
    ] as never[])
    render(<MisNumeros />)
    expect(await screen.findByText('Mis números')).toBeInTheDocument()
    expect(screen.getByText(/compras cerradas/).textContent).toContain('4 compras cerradas')
    expect(screen.getByText(/3 en los últimos 30 días/)).toBeInTheDocument()
    // 9.000 − 3.000 + 6.000 = 12.000 en 3 compras comparadas por completo (promedio 4.000); la parcial no entra.
    expect(screen.getByText(/Ahorraste \$\s?12\.000/)).toBeInTheDocument()
    expect(screen.getByText(/3 compras, \$\s?4\.000 en promedio por compra; 1 salió peor/)).toBeInTheDocument()
    expect(screen.getByText(/1 compra comparada solo en parte no se suma al ahorro/)).toBeInTheDocument()
    expect(screen.getByText(/D1 2 · Ara 1/)).toBeInTheDocument()
    expect(screen.getByText('hace 2 días')).toBeInTheDocument()
  })

  it('si en total gastaste de más, el promedio también dice «de más» (sin signo menos suelto)', async () => {
    await db.compras.bulkPut([compra('c1', { ahorro: -1000 }), compra('c2', { ahorro: -1500 })] as never[])
    render(<MisNumeros />)
    expect(await screen.findByText(/Gastaste \$\s?2\.500 de más/)).toBeInTheDocument()
    expect(screen.getByText(/2 compras, \$\s?1\.250 de más en promedio por compra; 2 salieron peor que esa tienda/)).toBeInTheDocument()
  })

  it('si nunca se trajeron precios de internet ni se anotó nada en la góndola, lo dice con todas las letras', async () => {
    await db.compras.put(compra('c1', { items_comparados: 1, items_total: 5 }) as never)
    render(<MisNumeros />)
    expect(await screen.findByText(/Todavía no hay una compra con todos sus productos comparados/)).toBeInTheDocument()
    expect(screen.getByText('ninguno')).toBeInTheDocument()
    expect(screen.getByText('nunca se han traído')).toBeInTheDocument()
  })
})
