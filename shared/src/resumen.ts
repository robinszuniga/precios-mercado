import { claveResumen, type Detalle, type PrecioActual, type Presentacion, type Producto, type ResumenTienda } from './esquema.ts'
import type { Vigencias } from './precioEfectivo.ts'
import { opcionesProducto } from './recomendacion.ts'
import { TIENDAS, type Tienda } from './tiendas.ts'
import { factorVisible } from './unidades.ts'

export interface Referencia {
  tienda: Tienda
  /** Lo que habría costado en esa tienda lo comparado. */
  total: number
  /** Lo que se gastó de verdad en esos mismos ítems. */
  gastado: number
  itemsComparados: number
  itemsTotal: number
  /** Positivo = ahorraste. Negativo = gastaste más que comprando todo ahí. */
  ahorro: number
  completa: boolean
  /** Lo comparado depende de un precio nacional de internet (la tienda no atiende Riohacha), no de uno de la ciudad. */
  nacional: boolean
  /** Algo de lo gastado es un precio nacional de internet aceptado sin confirmar en el estante: tampoco se sabe cuánto se ahorró. */
  pagoSinConfirmar: boolean
}

export interface ResultadoCierre {
  totalFinal: number
  filas: ResumenTienda[]
  referencia: Referencia | null
  /** Tiendas de `filas` cuyo total usa algún precio nacional de internet. */
  nacionales: Tienda[]
  /** Ítems en el carrito que no se pueden comparar (libres o sin contenido). */
  noComparables: number
}

interface Comparable {
  detalle: Detalle
  producto: Producto
  /** En kg, L o und. */
  cantidadVisible: number
  /** Lo «pagado» es el precio nacional de internet, aceptado sin confirmarlo en la tienda. */
  pagoNacional: boolean
}

/**
 * Resumen que queda congelado al cerrar la compra. Se calcula DESPUÉS de guardar como precios de tienda
 * lo que se pagó, así la tienda visitada queda con sus precios reales.
 * Referencia: la tienda más barata que tiene todo; si ninguna, la de mayor cobertura sobre lo que cubre.
 */
export function resumenCierre(args: {
  compraId: string
  detalles: readonly Detalle[]
  productos: ReadonlyMap<string, Producto>
  presentaciones: readonly Presentacion[]
  actualesPorPresentacion: ReadonlyMap<string, PrecioActual[]>
  vigencias: Vigencias
  ahora: string
}): ResultadoCierre {
  const { compraId, detalles, productos, presentaciones, actualesPorPresentacion, vigencias, ahora } = args
  const enCarrito = detalles.filter((d) => !d.borrado && d.estado === 'en_carrito')
  const totalFinal = enCarrito.reduce((s, d) => s + (d.subtotal ?? 0), 0)

  const presPorId = new Map(presentaciones.map((p) => [p.presentacion_id, p]))
  const comparables: Comparable[] = []
  for (const d of enCarrito) {
    const producto = d.producto_id ? productos.get(d.producto_id) : undefined
    const pres = d.presentacion_id ? presPorId.get(d.presentacion_id) : undefined
    if (!producto || !pres || !pres.contenido || !(pres.contenido > 0) || d.cantidad == null) continue
    // Sin mirar la vigencia: el precio de internet pudo vencer entre el carrito y el cierre, y sigue siendo el que se aceptó.
    const actuales = actualesPorPresentacion.get(pres.presentacion_id) ?? []
    const pagoNacional = !d.precio_confirmado && actuales.some((a) => a.origen === 'online' && a.region === 'DEFAULT')
      && !actuales.some((a) => a.origen === 'tienda' && a.precio === d.precio_unitario)
    comparables.push({ detalle: d, producto, cantidadVisible: (d.cantidad * pres.contenido) / factorVisible(producto.unidad_base), pagoNacional })
  }

  const porTienda = new Map<Tienda, { total: number; gastado: number; ids: Set<string>; nacional: boolean; pagoSinConfirmar: boolean }>()
  for (const t of TIENDAS) porTienda.set(t, { total: 0, gastado: 0, ids: new Set(), nacional: false, pagoSinConfirmar: false })
  for (const c of comparables) {
    const presDelProducto = presentaciones.filter((p) => p.producto_id === c.producto.producto_id)
    const ops = opcionesProducto(presDelProducto, actualesPorPresentacion, c.producto.unidad_base, vigencias, ahora)
    for (const t of TIENDAS) {
      const op = ops.porTienda[t]
      if (!op || op.precioUnidad == null) continue
      const acc = porTienda.get(t)!
      acc.total += c.cantidadVisible * op.precioUnidad
      acc.gastado += c.detalle.subtotal ?? 0
      acc.ids.add(c.detalle.detalle_id)
      if (op.efectivo.distintivo === 'online_nac') acc.nacional = true
      if (c.pagoNacional) acc.pagoSinConfirmar = true
    }
  }

  const n = comparables.length
  const filas: ResumenTienda[] = TIENDAS.filter((t) => porTienda.get(t)!.ids.size > 0).map((t) => {
    const acc = porTienda.get(t)!
    return {
      clave: claveResumen(compraId, t),
      compra_id: compraId,
      tienda: t,
      total_hipotetico: Math.round(acc.total),
      items_con_precio: acc.ids.size,
      items_total: n,
      completo: acc.ids.size === n,
      created_at: ahora,
    }
  })

  let referencia: Referencia | null = null
  // Con un precio nacional de internet (D1 no atiende Riohacha) no se afirma «habrías ahorrado en D1»: la referencia es una
  // tienda con precios de la ciudad, y solo si no hay otra se usa la del precio nacional (marcada como tal).
  const deLaCiudad = (xs: ResumenTienda[]) => { const l = xs.filter((f) => !porTienda.get(f.tienda)!.nacional); return l.length ? l : xs }
  const completas = deLaCiudad(filas.filter((f) => f.completo)).sort((a, b) => a.total_hipotetico - b.total_hipotetico)
  const elegida =
    completas[0] ??
    [...deLaCiudad(filas)].sort((a, b) => b.items_con_precio - a.items_con_precio || a.total_hipotetico - b.total_hipotetico)[0]
  if (elegida && n > 0) {
    const acc = porTienda.get(elegida.tienda)!
    const gastado = Math.round(acc.gastado)
    referencia = {
      tienda: elegida.tienda,
      total: elegida.total_hipotetico,
      gastado,
      itemsComparados: elegida.items_con_precio,
      itemsTotal: n,
      ahorro: elegida.total_hipotetico - gastado,
      completa: elegida.completo,
      nacional: acc.nacional,
      pagoSinConfirmar: acc.pagoSinConfirmar,
    }
  }
  return { totalFinal, filas, referencia, nacionales: filas.map((f) => f.tienda).filter((t) => porTienda.get(t)!.nacional), noComparables: enCarrito.length - n }
}
