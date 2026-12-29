import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { diasEntre } from '@shared/fechas.ts'
import { planCompra } from '@shared/recomendacion.ts'
import { INFO_TIENDAS, TIENDAS } from '@shared/tiendas.ts'
import { formatoCantidadVisible } from '@shared/unidades.ts'
import { ActualizarPrecios } from '../componentes/ActualizarPrecios.tsx'
import { BotonModoTienda } from '../escaner/ModoTienda.tsx'
import { AvisoSinVincular } from '../componentes/VincularTodos.tsx'
import { HojaItemPlan } from '../componentes/ItemPlan.tsx'
import { describirPresentacion } from '../componentes/RegistrarPrecio.tsx'
import { PuestoMercado } from '../componentes/PuestoMercado.tsx'
import { Boton, BotonMosaico, Campo, Cargando, Distintivo, hace, Hoja, Icono, leerNumero, LogoTienda, LuzAmbiental, NombreTienda, pesos, Tarjeta, Titulo, Vacio } from '../componentes/ui.tsx'
import { compartirTexto, textoPlan } from '../datos/compartir.ts'
import { comparadorPasillo, itemsDelPlan, useCatalogo } from '../datos/consultas.ts'
import { lineasVisibles } from '../datos/lineas.ts'
import { db } from '../datos/db.ts'
import { asegurarCompra, compraAbierta, guardar } from '../datos/escritura.ts'
import { ahoraIso } from '../datos/sync.ts'
import { useTiendasHoy } from '../datos/tiendasHoy.ts'

export function Plan() {
  const cat = useCatalogo()
  const [tiendasHoy, alternar] = useTiendasHoy()
  const [abierto, setAbierto] = useState<string | null>(null)
  const [editandoPresupuesto, setEditandoPresupuesto] = useState(false)
  const datos = useLiveQuery(async () => {
    const compra = await compraAbierta()
    const detalles = compra ? (await db.detalle.where('compra_id').equals(compra.compra_id).toArray()).filter((d) => !d.borrado) : []
    return { compra, detalles }
  }, [])
  if (!cat || !datos) return <Cargando />
  const { compra } = datos
  const detalles = lineasVisibles(datos.detalles, (id) => cat.producto.has(id))
  const ahora = ahoraIso()
  const items = itemsDelPlan(cat, detalles, ahora, tiendasHoy)
  const plan = planCompra(items, tiendasHoy, cat.cfg.ahorroMinimoTienda)
  const porId = new Map(detalles.map((d) => [d.detalle_id, d]))
  const itemPorId = new Map(items.map((i) => [i.id, i]))
  const libres = detalles.filter((d) => d.estado === 'pendiente' && !d.producto_id)
  const orden = comparadorPasillo(cat)
  const nombre = (id: string) => cat.producto.get(porId.get(id)?.producto_id ?? '')?.nombre ?? '?'
  const dAbierto = abierto ? porId.get(abierto) : undefined
  const pAbierto = dAbierto ? cat.producto.get(dAbierto.producto_id) : undefined
  const tiendaDe = (id: string) => plan.grupos.find((g) => g.items.some((i) => i.id === id))?.tienda
  const ordenados = <T extends { id: string }>(xs: readonly T[]) => [...xs].sort((a, b) => orden(porId.get(a.id)!.producto_id, porId.get(b.id)!.producto_id))

  function enviar() {
    const grupos = plan.grupos.map((g) => ({
      tienda: g.tienda,
      total: g.total,
      nacional: g.nacional,
      lineas: ordenados(g.items).map(({ id, costo }) => {
        const p = cat!.producto.get(porId.get(id)!.producto_id)!
        const cuanto = costo.opcion.presentacion.granel ? formatoCantidadVisible(costo.paquetes, p.unidad_base) : `${costo.paquetes} ×`
        return { nombre: p.nombre, detalle: `${cuanto} ${describirPresentacion(costo.opcion.presentacion, p)}`, costo: costo.costoReal }
      }),
    }))
    // Lo que va sin precio también lleva cuánto se necesita ("Arroz — 5 kg"): quien compra no tiene que adivinarlo.
    const sinPrecio = ordenados(plan.sinPrecio.map((id) => ({ id }))).map((x) => {
      const d = porId.get(x.id)!
      const p = cat!.producto.get(d.producto_id)
      const cuanto = p && d.necesidad != null ? formatoCantidadVisible(d.necesidad, p.unidad_base) : p ? formatoCantidadVisible(p.cantidad_habitual, p.unidad_base) : ''
      return cuanto ? `${nombre(x.id)} — ${cuanto}` : nombre(x.id)
    })
    const sin = [...sinPrecio, ...libres.map((d) => d.nombre_libre)]
    void compartirTexto(textoPlan(grupos, sin, plan.total))
  }

  if (!compra) {
    return (
      <section className="a-sangre flex flex-col bg-[#0c282c] text-white [&_:focus-visible]:outline-white">
        <div className="relative min-h-64 flex-1"><PuestoMercado className="absolute inset-0 size-full" /></div>
        <div className="space-y-4 px-6 pt-6 pb-[calc(var(--nav)+3rem+var(--pastilla,0rem))]">
          <h1 className="text-2xl font-bold">No hay compra armada</h1>
          <p>Empieza con tus productos de siempre (★) y te digo dónde sale más barato cada uno.</p>
          <Boton variante="secundario" className="w-full border-0 font-semibold text-teal-900!" onClick={() => void asegurarCompra(tiendasHoy)}>Armar compra con mis productos</Boton>
          <ActualizarPrecios sobreOscuro />
          <a href="#/mapa" className="flex min-h-12 items-center justify-center font-medium underline">Ver mapa de tiendas</a>
        </div>
      </section>
    )
  }

  const conPlan = items.length > 0 && plan.grupos.length > 0
  const sobra = compra.presupuesto != null ? compra.presupuesto - plan.total : null
  // Las tiendas van de la que más se lleva a la que menos: la luz toma el color de las dos primeras.
  const porPeso = [...plan.grupos].sort((x, y) => y.total - x.total)

  return (
    <section className="space-y-6">
      {conPlan && <LuzAmbiental tienda={porPeso[0].tienda} segunda={porPeso[1]?.tienda} />}
      <Titulo accion={<a href="#/mapa" className="-mt-2 inline-flex min-h-12 shrink-0 items-center gap-2 font-medium text-teal-800"><Icono><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14" /></Icono>Mapa</a>}>Dónde comprar</Titulo>

      {items.length === 0 && libres.length === 0 && <Vacio>La compra está vacía. Agrega productos desde la pestaña Productos.</Vacio>}

      {items.length > 0 && !conPlan && (
        <Tarjeta className="space-y-2">
          <h2 className="text-lg font-semibold">Aún no hay precios</h2>
          <p className="text-stone-700">Anota el precio de algunos productos en la tienda o búscalo en internet; aquí verás dónde conviene comprar cada cosa.</p>
        </Tarjeta>
      )}
      {conPlan && (
        <div>
          <p className="text-stone-800">Total con este plan ({plan.grupos.length} {plan.grupos.length === 1 ? 'tienda' : 'tiendas'})</p>
          <p className="text-3xl font-bold tracking-tight">{pesos(plan.total)}</p>
          {plan.ahorro != null && plan.mejorUnica && (
            <p className={`font-semibold ${plan.ahorro > 0 ? 'text-ok' : 'text-stone-700'}`}>
              {plan.ahorro > 0
                ? `Ahorras ${pesos(plan.ahorro)} frente a comprar todo en ${INFO_TIENDAS[plan.mejorUnica.tienda].nombre}${plan.mejorUnica.nacional ? ' (con su precio nacional de internet)' : ''}`
                : `Lo más conveniente: todo en ${INFO_TIENDAS[plan.mejorUnica.tienda].nombre}${plan.mejorUnica.nacional ? ' (con su precio nacional de internet)' : ''}`}
            </p>
          )}
          {plan.sinPrecio.length > 0 && <p className="mt-1 text-sm text-stone-700">Sin contar {plan.sinPrecio.length === 1 ? nombre(plan.sinPrecio[0]) : `${plan.sinPrecio.length} productos`} que aún no {plan.sinPrecio.length === 1 ? 'tiene' : 'tienen'} precio.</p>}
          <button type="button" className="mt-2 flex min-h-12 w-full flex-col justify-center gap-2 text-left text-sm text-stone-700" onClick={() => setEditandoPresupuesto(true)}>
            {compra.presupuesto != null && sobra != null ? (
              <>
                <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-tinta/10">
                  <span className={`block h-full rounded-full ${sobra < 0 ? 'bg-peligro' : 'bg-marca'}`} style={{ width: `${Math.min(100, compra.presupuesto > 0 ? (plan.total / compra.presupuesto) * 100 : 100)}%` }} />
                </span>
                <span className="flex items-baseline justify-between gap-4">
                  <span className={sobra < 0 ? 'font-medium text-peligro' : ''}>{sobra < 0 ? `Te faltan ${pesos(-sobra)}` : `Te sobran ${pesos(sobra)}`} de {pesos(compra.presupuesto)}</span>
                  <span className="font-medium text-teal-800">Cambiar<span className="sr-only"> presupuesto</span></span>
                </span>
              </>
            ) : (
              <span className="font-medium text-teal-800">+ Poner presupuesto</span>
            )}
          </button>
        </div>
      )}

      {items.length > 0 && (
        <a href="#/compra" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-marca px-4 font-semibold text-white active:bg-teal-800">
          <Icono><path d="M3 4h2l2.5 11h10L20 7H6" /><circle cx="9" cy="20" r="1" /><circle cx="17" cy="20" r="1" /></Icono>
          Ir a comprar
        </a>
      )}

      <AvisoSinVincular />

      {plan.grupos.map((g) => (
        <div key={g.tienda} className="space-y-2">
          <div className="flex items-center justify-between gap-4">
            <h2><NombreTienda tienda={g.tienda} className="text-lg font-semibold" tam={32} /></h2>
            <span className="text-lg font-semibold">{pesos(g.total)}</span>
          </div>
          {g.nacional && <p className="text-sm text-stone-700">Incluye precios nacionales de internet: esta tienda no atiende Riohacha en línea.</p>}
          <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
            {ordenados(g.items).map(({ id, costo, alternativa }) => {
              const d = porId.get(id)!
              const p = cat.producto.get(d.producto_id)!
              const e = costo.opcion.efectivo
              // El precio al día va en texto; el que hay que mirar con cuidado (viejo o nacional) conserva su etiqueta.
              const dudoso = e.estado === 'amarillo' || e.distintivo === 'online_nac'
              return (
                <li key={id}>
                  <button type="button" onClick={() => setAbierto(id)} className="flex min-h-16 w-full items-center justify-between gap-4 px-4 py-2 text-left focus-visible:-outline-offset-3 active:bg-stone-100">
                    <span className="min-w-0">
                      <span className="block font-semibold">{p.nombre}{d.tienda && <span className="ml-1 text-sm font-normal text-stone-600">(fijado)</span>}</span>
                      <span className="block truncate text-sm text-stone-700">
                        {costo.opcion.presentacion.granel ? formatoCantidadVisible(costo.paquetes, p.unidad_base) : `${costo.paquetes} ×`} {describirPresentacion(costo.opcion.presentacion, p)}
                      </span>
                      <span className="block text-sm text-stone-600">
                        {dudoso ? <Distintivo tipo={e.distintivo} amarillo={e.estado === 'amarillo'} dias={e.edadDias} /> : `${e.distintivo === 'tienda' ? 'En tienda' : 'Internet'}, ${hace(diasEntre(e.fecha, ahora))}`}
                        {alternativa && alternativa.diferencia > 0 && <> · {pesos(alternativa.diferencia)} menos que en {INFO_TIENDAS[alternativa.tienda].nombre}</>}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold">{pesos(costo.costoReal)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ))}

      {(plan.sinPrecio.length > 0 || libres.length > 0) && (
        <Tarjeta>
          <h2 className="mb-1 text-lg font-semibold">Sin precio en las tiendas de hoy</h2>
          <ul>
            {[...plan.sinPrecio].sort((a, b) => orden(porId.get(a)!.producto_id, porId.get(b)!.producto_id)).map((id) => (
              <li key={id}><a className="flex min-h-12 items-center text-marca underline" href={`#/producto/${encodeURIComponent(porId.get(id)!.producto_id)}`}>{nombre(id)} · anotar precio</a></li>
            ))}
            {libres.map((d) => <li key={d.detalle_id} className="py-1">{d.nombre_libre}</li>)}
          </ul>
        </Tarjeta>
      )}

      <div className="grid auto-cols-fr grid-flow-dense grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2">
        <ActualizarPrecios mosaico />
        <BotonModoTienda mosaico />
        {(items.length > 0 || libres.length > 0) && <BotonMosaico icono={<Icono><path d="M21 4 3 11l7 3 3 7zM10 14l5-5" /></Icono>} onClick={enviar}>Enviar por WhatsApp</BotonMosaico>}
      </div>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Tiendas que visito hoy</h2>
        <div className="grid grid-cols-5 gap-2">
          {TIENDAS.map((t) => {
            const activa = tiendasHoy.includes(t)
            return (
              <button
                key={t}
                type="button"
                aria-pressed={activa}
                onClick={() => alternar(t)}
                className={`flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl [font-size:min(0.875rem,3.6vw)] leading-4 ${activa ? 'bg-white font-medium ring-2 ring-marca' : 'text-stone-600 ring-1 ring-stone-300'}`}
              >
                <LogoTienda tienda={t} tam={24} />
                {INFO_TIENDAS[t].nombre}
              </button>
            )
          })}
        </div>
      </div>

      {conPlan && plan.todoEn.length > 1 && (
        <details>
          <summary className="plegable text-lg font-semibold"><h2>Si compraras todo en una sola tienda</h2></summary>
          <Tarjeta className="mt-2 space-y-4">
            {plan.todoEn.map((x) => (
              <div key={x.tienda}>
                <div className="flex justify-between gap-4">
                  <NombreTienda tienda={x.tienda} tam={24} />
                  <span className="font-semibold">{x.items ? pesos(x.total) : '—'}</span>
                </div>
                {x.items < x.de && x.items > 0 && (
                  <p className="text-sm text-stone-700">
                    Le faltan {x.faltan.map(nombre).join(', ')}. En esos mismos {x.items} productos, este plan cuesta {pesos(x.planMismosItems)}.
                  </p>
                )}
                {x.items === 0 && <p className="text-sm text-stone-700">No hay precios de esta tienda para tu compra.</p>}
                {x.items > 0 && x.nacional && <p className="text-sm text-stone-600">Incluye precio nacional de internet.</p>}
              </div>
            ))}
            <p className="text-sm text-stone-600">Solo se propone ir a otra tienda si ahorras más de {pesos(cat.cfg.ahorroMinimoTienda)} por viaje (se cambia en Ajustes).</p>
          </Tarjeta>
        </details>
      )}

      <Hoja abierta={!!dAbierto && !!pAbierto} titulo={pAbierto?.nombre ?? ''} onCerrar={() => setAbierto(null)}>
        {dAbierto && pAbierto && (
          <HojaItemPlan d={dAbierto} producto={pAbierto} item={itemPorId.get(dAbierto.detalle_id)} tiendas={tiendasHoy} elegida={tiendaDe(dAbierto.detalle_id)} onListo={() => setAbierto(null)} />
        )}
      </Hoja>
      <Hoja abierta={editandoPresupuesto} titulo="Presupuesto de esta compra" onCerrar={() => setEditandoPresupuesto(false)} protegida>
        <EditarPresupuesto
          valor={compra.presupuesto ?? null}
          onGuardar={async (v) => {
            await guardar('Compras', { ...compra, presupuesto: v })
            setEditandoPresupuesto(false)
          }}
        />
      </Hoja>
    </section>
  )
}

export function EditarPresupuesto({ valor, onGuardar }: { valor: number | null; onGuardar: (v: number | null) => void | Promise<void> }) {
  const [texto, setTexto] = useState(valor != null ? String(valor) : '')
  const n = leerNumero(texto)
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void onGuardar(n && n > 0 ? Math.round(n) : null) }}>
      <Campo etiqueta="¿Cuánto tienes para este mercado?" inputMode="numeric" placeholder="Ej: 300.000" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus ayuda={n ? pesos(n) : 'Déjalo vacío para no usar presupuesto.'} />
      <Boton type="submit" className="w-full">Guardar</Boton>
    </form>
  )
}

