import { INFO_TIENDAS, esTiendaVtex, type TiendaVtex } from '../tiendas.ts'

/**
 * ¿El motivo dice que la tienda rechazó la consulta? El servicio lo informa al pedir la región («No se pudo consultar la región
 * de…», cuando la tienda contesta algo que no sirve) o al pedir el producto («bloqueado (403)»).
 */
export const tiendaNoDeja = (motivo: string): boolean => /no se pudo consultar la región|bloqueado \(403\)/i.test(motivo)

export const avisoNoDeja = (tienda: TiendaVtex): string =>
  `${INFO_TIENDAS[tienda].nombre} no está dejando consultar sus precios por internet ahora. No es tu celular: anota el que veas en el estante.`

/**
 * El motivo técnico de una tienda, en palabras para la persona. Sirve para «EXITO: motivo», para el motivo solo (con `tienda`) y
 * para el que quedó guardado con su fecha delante («2026-12-26 motivo»), que la conserva.
 */
export function mensajeDeTienda(texto: string, tienda?: TiendaVtex): string {
  const m = /^([A-Z0-9]+): ([\s\S]*)$/.exec(texto)
  const t = m && esTiendaVtex(m[1]) ? m[1] : tienda
  const motivo = m && esTiendaVtex(m[1]) ? m[2] : texto
  if (!t) return texto
  if (tiendaNoDeja(motivo)) return `${/^\d{4}-\d{2}-\d{2} /.exec(motivo)?.[0] ?? ''}${avisoNoDeja(t)}`
  return motivo === texto ? texto : `${INFO_TIENDAS[t].nombre}: ${motivo}`
}
