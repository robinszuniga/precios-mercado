import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { isoBogota } from '@shared/fechas.ts'
import { db } from '../datos/db.ts'
import { Historico } from './Historico.tsx'

const ahora = () => isoBogota(Date.now())
const compra = (id: string, extra: Record<string, unknown> = {}) => ({
  compra_id: id, estado: 'cerrada', fecha_inicio: ahora(), fecha_cierre: ahora(), updated_at: ahora(), borrado: false,
  tienda_referencia: 'EXITO', ahorro: 9000, items_comparados: 5, items_total: 5, total_final: 50_000, ...extra,
})

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('Historial: el resumen del mes usa el mismo criterio que «Mis números»', () => {
  it('suma solo las compras comparadas por completo y dice cuántas quedaron fuera', async () => {
    await db.compras.bulkPut([compra('c1', { ahorro: 9000 }), compra('c2', { ahorro: 70_000, items_comparados: 1, items_total: 6 })] as never[])
    render(<Historico />)
    expect(await screen.findByText(/Ahorraste \$\s?9\.000 comparando tiendas/)).toBeInTheDocument()
    expect(screen.getByText('1 compra se comparó solo en parte y no se suma al ahorro.')).toBeInTheDocument()
    // «Mis números» dice lo mismo, no otra cifra.
    expect(await screen.findByText(/Ahorraste \$\s?9\.000/, { selector: 'strong' })).toBeInTheDocument()
  })

  it('si todas las compras del mes se compararon solo en parte, no presume ahorro: lo dice', async () => {
    await db.compras.bulkPut([compra('c1', { ahorro: 70_000, items_comparados: 1, items_total: 6 })] as never[])
    render(<Historico />)
    expect(await screen.findByText('1 compra se comparó solo en parte y no se suma al ahorro.')).toBeInTheDocument()
    expect(screen.queryByText(/comparando tiendas/)).toBeNull()
    expect(await screen.findByText(/Todavía no hay una compra con todos sus productos comparados/)).toBeInTheDocument()
  })
})
