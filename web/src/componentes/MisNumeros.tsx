import { useLiveQuery } from 'dexie-react-hooks'
import { misNumeros } from '@shared/misNumeros.ts'
import { INFO_TIENDAS, TIENDAS } from '@shared/tiendas.ts'
import { db } from '../datos/db.ts'
import { pesos, Tarjeta } from './ui.tsx'

const hace = (dias: number) => (dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`)

/**
 * Para saber si la app sirve: cuánto se usa, cuánto ahorra y qué tan frescos están los precios. Todo se calcula aquí con lo que ya está
 * guardado en el celular; no se envía nada. El ahorro cuenta solo las compras cuya comparación cubrió todo lo comprado.
 */
export function MisNumeros({ className = '' }: { className?: string }) {
  const datos = useLiveQuery(async () => {
    const [compras, precios] = await Promise.all([db.compras.toArray(), db.preciosActuales.toArray()])
    return misNumeros(compras, precios, Date.now())
  }, [])
  if (!datos) return null
  const { compras, ahorro, parciales, gondola14, diasDesdeInternet } = datos
  const porTienda = TIENDAS.filter((t) => gondola14[t]).map((t) => `${INFO_TIENDAS[t].nombre} ${gondola14[t]}`)
  if (!compras.total && !porTienda.length && diasDesdeInternet == null) return null

  return (
    <Tarjeta className={`space-y-1 text-sm ${className}`}>
      <h2 className="font-semibold">Mis números</h2>
      <p>
        <strong>{compras.total}</strong> {compras.total === 1 ? 'compra cerrada' : 'compras cerradas'}
        {compras.total > 0 && <span className="text-stone-600"> · {compras.ultimos30} en los últimos 30 días</span>}
      </p>
      {ahorro.compras > 0 ? (
        <p className={ahorro.total >= 0 ? 'text-ok' : 'text-peligro'}>
          <strong>{ahorro.total >= 0 ? `Ahorraste ${pesos(ahorro.total)}` : `Gastaste ${pesos(-ahorro.total)} de más`}</strong> frente a comprar todo en una sola tienda
          <span className="text-stone-600"> · {ahorro.compras} {ahorro.compras === 1 ? 'compra' : 'compras'}, {pesos(Math.abs(ahorro.promedio))} {ahorro.total >= 0 ? 'en promedio por compra' : 'de más en promedio por compra'}
            {ahorro.conPerdida > 0 && `; ${ahorro.conPerdida} ${ahorro.conPerdida === 1 ? 'salió' : 'salieron'} peor que esa tienda`}</span>
        </p>
      ) : (
        compras.total > 0 && <p className="text-stone-600">Todavía no hay una compra con todos sus productos comparados: el ahorro aparece cuando la haya.</p>
      )}
      {parciales > 0 && <p className="text-xs text-stone-600">{parciales} {parciales === 1 ? 'compra comparada' : 'compras comparadas'} solo en parte no se suma{parciales === 1 ? '' : 'n'} al ahorro.</p>}
      <p className="text-stone-700">
        Precios de la góndola vistos en 14 días: {porTienda.length ? porTienda.join(' · ') : <strong>ninguno</strong>}
      </p>
      <p className="text-stone-700">
        Precios de internet: {diasDesdeInternet == null ? <strong>nunca se han traído</strong> : <>el último se trajo <strong>{hace(diasDesdeInternet)}</strong></>}
      </p>
    </Tarjeta>
  )
}
