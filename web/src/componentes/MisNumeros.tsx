import { useLiveQuery } from 'dexie-react-hooks'
import { avisoNacionales, misNumeros } from '@shared/misNumeros.ts'
import { INFO_TIENDAS, TIENDAS } from '@shared/tiendas.ts'
import { useCatalogo } from '../datos/consultas.ts'
import { db } from '../datos/db.ts'
import { pesos, Tarjeta } from './ui.tsx'

const hace = (dias: number) => (dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`)

/**
 * Para saber si la app sirve: cuánto se usa, cuánto ahorra y qué tan frescos están los precios. Todo se calcula aquí con lo que ya está
 * guardado en el celular; no se envía nada. El ahorro cuenta solo las compras cuya comparación cubrió todo lo comprado, con
 * precios de Riohacha.
 */
export function MisNumeros({ className = '' }: { className?: string }) {
  const cat = useCatalogo()
  const datos = useLiveQuery(async () => {
    const [compras, precios] = await Promise.all([db.compras.toArray(), db.preciosActuales.toArray()])
    return misNumeros(compras, precios, Date.now())
  }, [])
  if (!datos || !cat) return null
  const { compras, ahorro, mes, parciales, nacionales, gondola14, diasDesdeInternet } = datos
  const meta = cat.cfg.metaAhorroMes
  const porTienda = TIENDAS.filter((t) => gondola14[t]).map((t) => `${INFO_TIENDAS[t].nombre} ${gondola14[t]}`)
  if (!compras.total && !porTienda.length && diasDesdeInternet == null && !(meta > 0)) return null
  // Avance de este mes contra la meta: solo suma lo comparado por completo y con precios de Riohacha (igual que el ahorro de arriba). Una barra con el número escrito.
  const llevas = Math.max(0, mes.ahorro)
  const avance = meta > 0 ? Math.min(100, Math.round((llevas / meta) * 100)) : 0

  return (
    <Tarjeta className={`space-y-1 text-sm ${className}`}>
      <h2 className="font-semibold">Mis números</h2>
      {meta > 0 && (
        <div className="space-y-1">
          <p>
            Meta de este mes: <strong>{pesos(llevas)}</strong> de {pesos(meta)} <span className="text-stone-600">({avance} %)</span>
            {mes.ahorro >= meta && <strong className="text-ok"> · ¡cumplida!</strong>}
            {mes.ahorro < 0 && <span className="text-peligro"> · este mes vas {pesos(-mes.ahorro)} de más frente a comprar en una sola tienda</span>}
          </p>
          <div role="progressbar" aria-label="Avance de la meta de ahorro del mes" aria-valuemin={0} aria-valuemax={100} aria-valuenow={avance} className="h-2 overflow-hidden rounded-full bg-stone-200">
            <div className={`h-full ${mes.ahorro >= meta ? 'bg-ok' : 'bg-marca'}`} style={{ width: `${avance}%` }} />
          </div>
          {mes.parciales > 0 && <p className="text-xs text-stone-600">{mes.parciales} {mes.parciales === 1 ? 'compra de este mes se comparó' : 'compras de este mes se compararon'} solo en parte y no se suma{mes.parciales === 1 ? '' : 'n'}.</p>}
          {mes.nacionales > 0 && <p className="text-xs text-stone-600">{avisoNacionales(mes.nacionales, 'de este mes')}</p>}
        </div>
      )}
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
        compras.total > 0 && <p className="text-stone-600">Todavía no hay una compra con todos sus productos comparados con precios de Riohacha: el ahorro aparece cuando la haya.</p>
      )}
      {parciales > 0 && <p className="text-xs text-stone-600">{parciales} {parciales === 1 ? 'compra comparada' : 'compras comparadas'} solo en parte no se suma{parciales === 1 ? '' : 'n'} al ahorro.</p>}
      {nacionales > 0 && <p className="text-xs text-stone-600">{avisoNacionales(nacionales)}</p>}
      <p className="text-stone-700">
        Precios de la góndola vistos en 14 días: {porTienda.length ? porTienda.join(' · ') : <strong>ninguno</strong>}
      </p>
      <p className="text-stone-700">
        Precios de internet: {diasDesdeInternet == null ? <strong>nunca se han traído</strong> : <>el último se trajo <strong>{hace(diasDesdeInternet)}</strong></>}
      </p>
    </Tarjeta>
  )
}
