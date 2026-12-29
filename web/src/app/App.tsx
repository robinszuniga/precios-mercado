import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type ReactNode } from 'react'
import { Avisos, Icono } from '../componentes/ui.tsx'
import { buscarPreciosSolo } from '../componentes/VincularTodos.tsx'
import { productoEliminado } from '@shared/esquema.ts'
import { useMeta } from '../datos/consultas.ts'
import { lineasVisibles } from '../datos/lineas.ts'
import { db, guardarMeta } from '../datos/db.ts'
import { compraAbierta } from '../datos/escritura.ts'
import type { EstadoSync } from '../datos/sync.ts'
import { Ajustes } from '../pantallas/Ajustes.tsx'
import { Compra } from '../pantallas/Compra.tsx'
import { Historico } from '../pantallas/Historico.tsx'
import { Lista } from '../pantallas/Lista.tsx'
import { Mapa } from '../pantallas/Mapa.tsx'
import { Plan } from '../pantallas/Plan.tsx'
import { DetalleProducto } from '../pantallas/Producto.tsx'
import { AvisoVersion } from './AvisoVersion.tsx'
import { EstadoConexion } from './EstadoConexion.tsx'
import { InstalarEnIphone } from './InstalarEnIphone.tsx'
import { useRuta, type Ruta } from './ruta.ts'

const PESTANAS: { vista: Ruta['vista']; hash: string; texto: string; icono: ReactNode }[] = [
  { vista: 'lista', hash: '#/lista', texto: 'Productos', icono: <Icono><path d="M9 6h11M9 12h11M9 18h11" /><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17" /></Icono> },
  { vista: 'plan', hash: '#/plan', texto: 'Plan', icono: <Icono><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></Icono> },
  { vista: 'compra', hash: '#/compra', texto: 'Compra', icono: <Icono><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.7 12.2a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6.1" /></Icono> },
  { vista: 'historico', hash: '#/historico', texto: 'Historial', icono: <Icono><path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 5-6" /></Icono> },
  { vista: 'ajustes', hash: '#/ajustes', texto: 'Ajustes', icono: <Icono><path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" /></Icono> },
]

function usePendientesCompra(): number {
  return useLiveQuery(async () => {
    const c = await compraAbierta()
    if (!c || c.estado !== 'en_curso') return 0
    const lineas = await db.detalle.where('compra_id').equals(c.compra_id).toArray()
    // Una línea pendiente de un producto que se eliminó no cuenta (no se muestra).
    const vivos = new Set((await db.productos.toArray()).filter((p) => !productoEliminado(p)).map((p) => p.producto_id))
    return lineasVisibles(lineas, (id) => vivos.has(id)).filter((d) => d.estado === 'pendiente').length
  }, []) ?? 0
}

/** Una vez al día, al abrir la app o al volver la señal: vincula solos los productos sin precio de internet. */
function useVinculoAutomatico() {
  useEffect(() => {
    const t = setTimeout(() => void buscarPreciosSolo(), 4000) // después de la primera sincronización
    const alVolver = () => void buscarPreciosSolo()
    window.addEventListener('online', alVolver)
    return () => { clearTimeout(t); window.removeEventListener('online', alVolver) }
  }, [])
}

export function App() {
  const ruta = useRuta()
  const pendientes = usePendientesCompra()
  useVinculoAutomatico()
  return (
    // `isolate`: la luz ambiental de cada pantalla queda detrás de su contenido y delante del fondo.
    <div className="isolate mx-auto min-h-dvh max-w-lg">
      <InstalarEnIphone />
      <EstadoConexion />
      <AvisoVersion />
      <main className="pb-seguro px-4 pt-4">
        {ruta.vista === 'lista' && <Lista />}
        {ruta.vista === 'producto' && <DetalleProducto id={ruta.id} />}
        {ruta.vista === 'plan' && <Plan />}
        {ruta.vista === 'mapa' && <Mapa />}
        {ruta.vista === 'compra' && <Compra />}
        {ruta.vista === 'historico' && <Historico productoId={ruta.productoId} compraId={ruta.compraId} />}
        {ruta.vista === 'ajustes' && <Ajustes />}
      </main>
      <Avisos />
      {/* La franja entera recibe el toque: el que cae en el borde de la barra no debe marcar un producto de atrás. */}
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 px-2" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
        <div className="vidrio mx-auto flex max-w-lg rounded-3xl p-1">
          {PESTANAS.map((p) => {
            const activa = p.vista === ruta.vista || (p.vista === 'lista' && ruta.vista === 'producto') || (p.vista === 'plan' && ruta.vista === 'mapa')
            return (
              <a
                key={p.vista}
                href={p.hash}
                aria-current={activa ? 'page' : undefined}
                className={`relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[1.25rem] px-0.5 [font-size:min(0.8125rem,3.4vw)] leading-4 ${activa ? 'bg-marca/15 font-semibold text-teal-900' : 'text-stone-700'}`}
              >
                {p.icono}
                <span className="max-w-full truncate">{p.texto}</span>
                {p.vista === 'compra' && pendientes > 0 && (
                  <span className="absolute top-1 left-1/2 ml-2 min-w-5 rounded-full bg-marca px-1 text-center text-xs font-bold text-white" aria-label={`${pendientes} por comprar`}>
                    {pendientes}
                  </span>
                )}
              </a>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
