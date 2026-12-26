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

describe('Historial: compras comparadas contra un precio nacional de internet', () => {
  const nacional = { tienda_referencia: 'D1', ahorro: 70_000 }

  it('ni el mes, ni «Mis números», ni la meta las suman; las tres dicen cuántas quedaron fuera', async () => {
    await db.config.put({ clave: 'meta_ahorro_mes', valor: '20000' } as never)
    await db.compras.bulkPut([compra('c1', { ahorro: 9000 }), compra('c2', { ...nacional, notas: 'ref:nacional' }), compra('c3', nacional)] as never[])
    render(<Historico />)
    expect(await screen.findByText(/Ahorraste \$\s?9\.000 comparando tiendas/)).toBeInTheDocument()
    expect(await screen.findByText(/Meta de este mes/)).toHaveTextContent(/\$\s?9\.000 de \$\s?20\.000 \(45 %\)/)
    expect(screen.getAllByText(/^2 compras no se suman al ahorro: usan un precio que es, o puede ser, el nacional/)).toHaveLength(2)
    expect(screen.getByText(/^2 compras de este mes no se suman/)).toBeInTheDocument()
    expect(screen.getByText(/D1 \(precio nacional, no suma\)/)).toBeInTheDocument()
    expect(screen.getByText(/D1 \(puede ser precio nacional, no suma\)/)).toBeInTheDocument() // cerrada antes de guardar la marca
  })

  it.each([
    ['ref:nacional', /usa el precio nacional de internet de D1/, false],
    ['ref:pago', /sin confirmar en la tienda/, false],
    ['', /no guardó de dónde salió su precio/, false],
    ['ref:ciudad', null, true],
  ] as const)('detalle con notas «%s»: celebra solo si el precio era de Riohacha', async (notas, aviso, celebra) => {
    await db.compras.put(compra('c1', { ...nacional, notas }) as never)
    render(<Historico compraId="c1" />)
    expect(await screen.findByText(/frente a comprar todo en D1/)).toBeInTheDocument()
    expect(!!screen.queryByText(/¡Ahorraste/)).toBe(celebra)
    if (aviso) expect(screen.getByText(aviso)).toBeInTheDocument()
    else expect(screen.queryByText(/no se suma a tu ahorro/)).toBeNull()
  })

  it('«Si hubieras comprado todo en…» avisa qué total es nacional, aunque la referencia sea otra tienda', async () => {
    await db.compras.put(compra('c1', { notas: 'ref:ciudad nac:D1' }) as never)
    await db.resumen.bulkPut(['D1', 'EXITO'].map((t) => ({ clave: `c1|${t}`, compra_id: 'c1', tienda: t, total_hipotetico: 41_000, items_con_precio: 5, items_total: 5, completo: true, created_at: ahora() })) as never[])
    render(<Historico compraId="c1" />)
    expect(await screen.findByText(/¡Ahorraste/)).toBeInTheDocument()
    expect(screen.getAllByText('con precio nacional de internet')).toHaveLength(1)
  })
})
