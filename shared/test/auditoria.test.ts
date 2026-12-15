import { describe, expect, it } from 'vitest'
import { candidatosDeProductos } from '../src/vtex/parse.ts'
import { validarFila } from '../src/seguridad.ts'

// Fallos encontrados en la auditoría de diciembre de 2026. Cada prueba protege un caso que antes salía mal.

function conPum(unidad: string, factor = '1') {
  return {
    productId: 'p1', productName: 'Producto sin contenido en el nombre', brand: 'X', linkText: 'x',
    'Factor Neto PUM': [factor], 'Unidad de Medida PUM Calculado': [unidad],
    items: [{ itemId: '1', ean: '7702001000001', name: 'Producto', sellers: [{ sellerId: '1', sellerDefault: true, commertialOffer: { Price: 1000, ListPrice: 1000, AvailableQuantity: 5 } }] }],
  }
}
const contenidoPum = (unidad: string, factor?: string) => candidatosDeProductos('EXITO', [conPum(unidad, factor)])[0].contenido

describe('PUM: la unidad se lee entera, no por su primera letra', () => {
  it('reconoce las formas usuales', () => {
    expect(contenidoPum('KG', '0,5')).toMatchObject({ valor: 500, unidad: 'g' })
    expect(contenidoPum('Kilogramo')).toMatchObject({ valor: 1000, unidad: 'g' })
    expect(contenidoPum('GRAMO', '400')).toMatchObject({ valor: 400, unidad: 'g' })
    expect(contenidoPum('Gramos', '250')).toMatchObject({ valor: 250, unidad: 'g' })
    expect(contenidoPum('ML', '900')).toMatchObject({ valor: 900, unidad: 'ml' })
    expect(contenidoPum('Litro', '2')).toMatchObject({ valor: 2000, unidad: 'ml' })
    expect(contenidoPum('LT')).toMatchObject({ valor: 1000, unidad: 'ml' })
    expect(contenidoPum('Unidad', '6')).toMatchObject({ valor: 6, unidad: 'unidad' })
    expect(contenidoPum('UN', '6')).toMatchObject({ valor: 6, unidad: 'unidad' })
    expect(contenidoPum('Und.', '6')).toMatchObject({ valor: 6, unidad: 'unidad' })
  })
  it('no confunde libra con litro, galón con gramo ni lata con litro', () => {
    expect(contenidoPum('LB')).toBeNull()
    expect(contenidoPum('Libra')).toBeNull()
    expect(contenidoPum('Galón')).toBeNull()
    expect(contenidoPum('Lata')).toBeNull()
    expect(contenidoPum('Onza')).toBeNull()
  })
})

describe('validarFila: un número en blanco no es cero', () => {
  it('espacios en una columna numérica quedan vacíos (null), no 0', () => {
    const r = validarFila('Productos', { producto_id: 'p1', nombre: 'Arroz', unidad_base: 'g', cantidad_habitual: '   ', updated_at: '2026-09-27T10:00:00.000-05:00' })
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.fila.cantidad_habitual).toBeNull()
  })
})
