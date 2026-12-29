import { useState } from 'react'
import { mensajeDeTienda } from '@shared/vtex/mensajes.ts'
import type { Presentacion } from '@shared/esquema.ts'
import { diasEntre } from '@shared/fechas.ts'
import { esTiendaVtex, INFO_TIENDAS, TIENDAS, type Tienda } from '@shared/tiendas.ts'
import { etiquetaVisible, formatoCantidadVisible, precioPorUnidad } from '@shared/unidades.ts'
import { ir } from '../app/ruta.ts'
import { EliminarProductos } from '../componentes/EliminarProductos.tsx'
import { FormProducto } from '../componentes/FormProducto.tsx'
import { describirPresentacion, RegistrarPrecio } from '../componentes/RegistrarPrecio.tsx'
import { avisar, Boton, Cargando, Distintivo, hace, Hoja, Icono, LeyendaDistintivos, LogoTienda, LuzAmbiental, NombreTienda, pesos, Vacio } from '../componentes/ui.tsx'
import { Vincular } from '../componentes/Vincular.tsx'
import { opcionesDe, useCatalogo } from '../datos/consultas.ts'
import { guardar } from '../datos/escritura.ts'
import { ahoraIso } from '../datos/sync.ts'

type Dialogo = null | 'editar' | 'eliminar' | 'vincular' | { precio: { tienda?: Tienda; presentacion?: string; pagina?: boolean } } | { quitar: Presentacion }

export function DetalleProducto({ id }: { id: string }) {
  const cat = useCatalogo()
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  if (!cat) return <Cargando />
  const producto = cat.producto.get(id)
  if (!producto) return <Vacio>Ese producto no existe. <a className="text-marca underline" href="#/lista">Volver</a></Vacio>
  const ahora = ahoraIso()
  const ops = opcionesDe(cat, producto, ahora)
  const presentaciones = (cat.presentacionesDe.get(id) ?? []).filter((p) => p.activo)
  const u = etiquetaVisible(producto.unidad_base)
  const cerrar = () => setDialogo(null)
  // Tras eliminar, la entrada de este producto en el historial ya no sirve: Atrás no debe caer en «Ese producto no existe».
  // Dos casos: la hoja de confirmación sigue abierta (al cerrarse, el historial vuelve a la entrada del producto y ahí se
  // reemplaza por la lista) o ya se cerró sola, porque al borrarse el producto esta pantalla se desmontó antes de avisar.
  const alEliminar = () => {
    if (!history.state?.hoja) { location.replace('#/lista'); return }
    let hecho = false
    const irALista = () => {
      if (hecho) return
      hecho = true
      window.removeEventListener('popstate', irALista)
      location.replace('#/lista')
    }
    window.addEventListener('popstate', irALista)
    setTimeout(irALista, 1500) // por si el navegador no avisa del regreso
    cerrar()
  }
  const segunda = ops.mejor
    ? Object.values(ops.porTienda).filter((o) => o.tienda !== ops.mejor!.tienda && o.precioUnidad != null).sort((a, b) => a.precioUnidad! - b.precioUnidad!)[0]
    : undefined

  const mejor = ops.mejor?.precioUnidad != null ? ops.mejor : undefined
  const precioMejor = mejor?.precioUnidad ?? null
  const abrirPrecio = (t: Tienda) => setDialogo({ precio: { tienda: t, presentacion: ops.porTienda[t]?.presentacion.presentacion_id } })
  // La ganadora va sola arriba; debajo, las que tienen algún precio (de la más barata a la más cara) y al final las que no tienen.
  const conPrecio = TIENDAS.filter((t) => t !== mejor?.tienda && (ops.porTienda[t] || ops.sinVigente[t]?.ultimo))
    .sort((x, y) => (ops.porTienda[x]?.precioUnidad ?? Infinity) - (ops.porTienda[y]?.precioUnidad ?? Infinity) || 0)
  const sinPrecio = TIENDAS.filter((t) => t !== mejor?.tienda && !conPrecio.includes(t))

  return (
    <section className="space-y-6">
      {mejor && <LuzAmbiental tienda={mejor.tienda} />}
      <div>
        <div className="flex items-center justify-between gap-4">
          <a href="#/lista" className="inline-flex min-h-12 items-center gap-1 font-medium text-teal-800"><Icono><path d="m15 6-6 6 6 6" /></Icono>Productos</a>
          <Boton variante="fantasma" className="-mr-4 text-teal-800!" onClick={() => setDialogo('editar')}>Editar</Boton>
        </div>
        <h1 className="text-2xl font-bold break-words">{producto.nombre}</h1>
        <p className="text-sm text-stone-700">
          Se compara por {u} · sueles llevar {formatoCantidadVisible(producto.cantidad_habitual, producto.unidad_base)}
          {producto.marca ? <> · tu marca: <strong>{producto.marca}</strong></> : ''}
        </p>
      </div>

      {mejor && precioMejor != null && (
        <button type="button" onClick={() => abrirPrecio(mejor.tienda)} className="block w-full rounded-2xl text-left">
          <span className="flex items-center gap-4">
            <LogoTienda tienda={mejor.tienda} tam={48} />
            <span>
              <span className="block text-sm text-stone-800">Más barato</span>
              <span className="block text-lg font-semibold">{INFO_TIENDAS[mejor.tienda].nombre}</span>
            </span>
          </span>
          <span className="mt-4 block text-3xl font-bold tracking-tight">{pesos(precioMejor)}<span className="text-lg font-normal tracking-normal text-stone-700"> /{u}</span></span>
          <span className="block">{pesos(mejor.efectivo.precio)} · {describirPresentacion(mejor.presentacion, producto)}</span>
          {segunda && segunda.precioUnidad! > precioMejor && <span className="mt-1 block font-semibold text-ok">{pesos(segunda.precioUnidad! - precioMejor)}/{u} menos que en {INFO_TIENDAS[segunda.tienda].nombre}</span>}
          <span className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <Distintivo tipo={mejor.efectivo.distintivo} amarillo={mejor.efectivo.estado === 'amarillo'} dias={mejor.efectivo.edadDias} />
            {mejor.efectivo.oferta && <span className="font-medium text-ok">oferta</span>}
          </span>
          <span className="sr-only">. Toca para anotar precio</span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Boton onClick={() => setDialogo({ precio: {} })}>Anotar precio</Boton>
        <Boton variante="secundario" onClick={() => setDialogo('vincular')}>Buscar online</Boton>
      </div>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold">{mejor ? 'En las otras tiendas' : 'En las tiendas'}</h2>
        {conPrecio.length > 0 && (
          <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
            {conPrecio.map((t) => {
              const op = ops.porTienda[t]
              const sin = ops.sinVigente[t]
              const presVieja = sin?.ultimo ? presentaciones.find((p) => p.presentacion_id === sin.ultimo!.presentacion_id) : undefined
              const puViejo = sin?.ultimo && presVieja ? precioPorUnidad(sin.ultimo.precio, presVieja.contenido, producto.unidad_base) : null
              return (
                <li key={t}>
                  <button type="button" onClick={() => abrirPrecio(t)} className="flex min-h-16 w-full items-center gap-4 px-4 py-2 text-left focus-visible:-outline-offset-3 active:bg-stone-50">
                    <LogoTienda tienda={t} tam={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{INFO_TIENDAS[t].nombre}</span>
                      {op ? (
                        <>
                          <span className="block text-sm text-stone-700">{pesos(op.efectivo.precio)} · {describirPresentacion(op.presentacion, producto)}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                            <Distintivo tipo={op.efectivo.distintivo} amarillo={op.efectivo.estado === 'amarillo'} dias={op.efectivo.edadDias} />
                            {op.efectivo.oferta && <span className="font-medium text-ok">oferta</span>}
                          </span>
                        </>
                      ) : sin?.ultimo && (
                        <span className="block text-sm text-stone-700">{sin.agotadoOnline ? 'Agotado online' : `Vencido (${hace(diasEntre(sin.ultimo.fecha_verificado, ahora))}) · toca para actualizar`}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-right">
                      {op ? (
                        <>
                          <span className="block font-semibold">{op.precioUnidad != null ? `${pesos(op.precioUnidad)}/${u}` : pesos(op.efectivo.precio)}</span>
                          {op.precioUnidad != null && precioMejor != null && op.precioUnidad > precioMejor && <span className="block text-sm text-stone-600">+{pesos(op.precioUnidad - precioMejor)}</span>}
                        </>
                      ) : sin?.ultimo && (
                        <span className="block text-stone-600">{puViejo != null ? `${pesos(puViejo)}/${u}` : pesos(sin.ultimo.precio)}</span>
                      )}
                    </span>
                    <span className="sr-only">. Toca para anotar precio</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {sinPrecio.length > 0 && (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
            {sinPrecio.map((t) => (
              <button key={t} type="button" onClick={() => abrirPrecio(t)} aria-label={`${INFO_TIENDAS[t].nombre}: anotar precio`} className="flex min-h-12 items-center gap-2 rounded-2xl border border-dashed border-stone-400 px-4 py-1 text-left active:bg-stone-100">
                <LogoTienda tienda={t} tam={24} />
                <span className="min-w-0">
                  <span className="block leading-5">{INFO_TIENDAS[t].nombre}</span>
                  <span className="block text-sm text-stone-600">Anotar precio</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <details>
          <summary className="plegable text-lg font-semibold"><h2>Marcas y tamaños · {presentaciones.length}{presentaciones.some((p) => p.ultimo_error) && <span className="ml-2 text-sm font-medium text-peligro">hay avisos</span>}</h2></summary>
          {presentaciones.length === 0 && <p className="pb-2 text-sm text-stone-600">Ninguno todavía. Anota un precio o búscalo online.</p>}
          {presentaciones.length > 0 && (
            <ul className="divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">
              {[...presentaciones].sort((a, b) => TIENDAS.indexOf(a.tienda) - TIENDAS.indexOf(b.tienda)).map((p) => (
                <li key={p.presentacion_id} className="flex items-center justify-between gap-2 py-2 pr-1 pl-4">
                  <div className="min-w-0">
                    <NombreTienda tienda={p.tienda} tam={16} className="text-sm" />
                    <div className="truncate">{describirPresentacion(p, producto)}</div>
                    <div className="text-sm text-stone-600">
                      {p.auto ? (p.tienda === 'D1' ? 'automático si D1 atiende Riohacha' : 'se actualiza solo desde internet') : 'lo anotas tú'}
                      {p.ultimo_error && <span className="text-peligro"> · {esTiendaVtex(p.tienda) ? mensajeDeTienda(p.ultimo_error, p.tienda) : p.ultimo_error}</span>}
                    </div>
                  </div>
                  <Boton variante="fantasma" className="shrink-0 text-stone-700" onClick={() => setDialogo({ quitar: p })} aria-label={`Quitar ${describirPresentacion(p, producto)} de ${INFO_TIENDAS[p.tienda].nombre}`}>
                    Quitar
                  </Boton>
                </li>
              ))}
            </ul>
          )}
        </details>
        <LeyendaDistintivos />
        <a href={`#/historico/producto/${encodeURIComponent(id)}`} className="flex min-h-12 items-center font-medium text-marca">Ver cómo ha cambiado el precio →</a>
      </div>

      <Hoja abierta={dialogo === 'editar'} titulo="Editar producto" onCerrar={cerrar} protegida>
        <FormProducto inicial={producto} categorias={cat.categorias} onListo={cerrar} />
        <Boton
          variante="peligro"
          className="mt-6 w-full"
          onClick={async () => {
            await guardar('Productos', { ...producto, activo: false, recurrente: false })
            avisar(`${producto.nombre} archivado`, () => guardar('Productos', producto).then(() => ir(`producto/${encodeURIComponent(id)}`)))
            ir('lista')
          }}
        >
          Archivar producto
        </Boton>
        <p className="mt-1 text-center text-xs text-stone-600">Sale de la lista y del plan. Se puede recuperar en Ajustes → Archivados.</p>
        <Boton variante="secundario" className="mt-4 w-full text-peligro" onClick={() => {
          // Una hoja no se abre en el mismo instante en que otra se cierra: el "atrás" de la que se va cerraría la nueva.
          setDialogo(null)
          setTimeout(() => setDialogo('eliminar'), 300)
        }}>Eliminar para siempre…</Boton>
        <p className="mt-1 text-center text-xs text-stone-600">Borra el producto y sus precios. No se puede deshacer.</p>
      </Hoja>
      <EliminarProductos productos={[producto]} abierta={dialogo === 'eliminar'} onCerrar={cerrar} onHecho={alEliminar} />
      <Hoja abierta={dialogo === 'vincular'} titulo="Buscar en la tienda online" onCerrar={cerrar}>
        <Vincular producto={producto} yaVinculadas={presentaciones} onListo={cerrar} onAnotar={(t) => {
          // Igual que «Eliminar»: la hoja nueva se abre cuando la anterior ya se cerró.
          setDialogo(null)
          setTimeout(() => setDialogo({ precio: { tienda: t, pagina: true } }), 300)
        }} />
      </Hoja>
      <Hoja abierta={typeof dialogo === 'object' && dialogo !== null && 'precio' in dialogo} titulo={`Anotar precio de ${producto.nombre}`} onCerrar={cerrar} protegida>
        {typeof dialogo === 'object' && dialogo !== null && 'precio' in dialogo && (
          <RegistrarPrecio
            producto={producto}
            presentaciones={presentaciones}
            actualesDe={cat.actualesDe}
            tiendaInicial={dialogo.precio.tienda}
            presentacionInicial={dialogo.precio.presentacion}
            pagina={dialogo.precio.pagina ?? false}
            onListo={cerrar}
          />
        )}
      </Hoja>
      <Hoja abierta={typeof dialogo === 'object' && dialogo !== null && 'quitar' in dialogo} titulo="¿Quitar esta marca y tamaño?" onCerrar={cerrar}>
        {typeof dialogo === 'object' && dialogo !== null && 'quitar' in dialogo && (
          <div className="space-y-4">
            <p>
              <strong>{describirPresentacion(dialogo.quitar, producto)}</strong> de {INFO_TIENDAS[dialogo.quitar.tienda].nombre}. Sus precios dejan de
              compararse.
            </p>
            <Boton
              variante="peligro"
              className="w-full"
              onClick={async () => {
                const p = dialogo.quitar
                await guardar('Presentaciones', { ...p, activo: false })
                avisar('Quitado', () => guardar('Presentaciones', p).then(() => undefined))
                cerrar()
              }}
            >
              Sí, quitar
            </Boton>
            <Boton variante="secundario" className="w-full" onClick={cerrar}>Cancelar</Boton>
          </div>
        )}
      </Hoja>
    </section>
  )
}
