import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ errores: [] as string[] }))
vi.mock('../datos/apiVtex.ts', () => ({ llamarVtex: async () => ({ tipo: 'ok', data: { candidatos: [], errores: h.errores } }) }))

import { nuevoProducto } from '../datos/escritura.ts'
import { Vincular } from './Vincular.tsx'

it('si la tienda no deja consultar, lo explica y no dice que el producto no existe', async () => {
  const onAnotar = vi.fn()
  h.errores = ['EXITO: No se pudo consultar la región de Éxito.']
  render(<Vincular producto={nuevoProducto({ nombre: 'Arroz' })} yaVinculadas={[]} onListo={() => {}} onAnotar={onAnotar} />)
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/^Éxito no está dejando consultar sus precios por internet ahora\. No es tu celular: anota el que veas en el estante\.$/)
  expect(screen.queryByText(/^Nada\./)).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Anotar el precio de su página' }))
  expect(onAnotar).toHaveBeenCalledWith('EXITO')

  // Sin error de la tienda y sin resultados, sí se sugiere buscar de otra forma.
  h.errores = []
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
  expect(await screen.findByText(/^Nada\./)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Anotar el precio/ })).toBeNull()
})
