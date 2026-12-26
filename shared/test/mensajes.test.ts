import { describe, expect, it } from 'vitest'
import { avisoNoDeja, mensajeDeTienda } from '../src/vtex/mensajes.ts'

const EXITO = 'Éxito no está dejando consultar sus precios por internet ahora. No es tu celular: anota el que veas en el estante.'

describe('mensajeDeTienda', () => {
  it('explica que la tienda no deja consultar, venga como venga el motivo', () => {
    expect(avisoNoDeja('EXITO')).toBe(EXITO)
    expect(mensajeDeTienda('EXITO: No se pudo consultar la región de Éxito.')).toBe(EXITO)
    expect(mensajeDeTienda('EXITO: bloqueado (403)')).toBe(EXITO)
    expect(mensajeDeTienda('No se pudo consultar la región de Éxito.', 'EXITO')).toBe(EXITO)
    expect(mensajeDeTienda('2026-12-26 bloqueado (403)', 'EXITO')).toBe(`2026-12-26 ${EXITO}`)
  })

  it('lo demás no lo disfraza: solo cambia el código de la tienda por su nombre', () => {
    expect(mensajeDeTienda('OLIMPICA: tiempo de espera agotado')).toBe('Olímpica: tiempo de espera agotado')
    expect(mensajeDeTienda('producto no encontrado', 'D1')).toBe('producto no encontrado')
    expect(mensajeDeTienda('Has consultado muchos precios.')).toBe('Has consultado muchos precios.')
  })
})
