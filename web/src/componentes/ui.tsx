import { createPortal } from 'react-dom'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from 'react'
import { formatoCop } from '@shared/dinero.ts'
import type { Distintivo as TipoDistintivo } from '@shared/precioEfectivo.ts'
import { INFO_TIENDAS, type Tienda } from '@shared/tiendas.ts'

export const pesos = formatoCop

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-marca text-white active:bg-teal-800 disabled:bg-stone-200 disabled:text-stone-600',
  secundario: 'bg-white text-tinta border border-stone-300 active:bg-stone-100 disabled:bg-stone-100 disabled:text-stone-500',
  peligro: 'bg-white text-peligro border border-red-200 active:bg-red-50 disabled:border-stone-200 disabled:bg-stone-100 disabled:text-stone-500 disabled:active:bg-stone-100',
  fantasma: 'text-marca active:bg-marca-suave disabled:text-stone-500',
}

export function Boton({ variante = 'primario', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; ref?: Ref<HTMLButtonElement> }) {
  return <button type="button" className={`min-h-12 rounded-xl px-4 py-2 font-medium transition-colors ${VARIANTES[variante]} ${className}`} {...p} />
}

/** Ícono de línea de 24 px; hereda el color del texto. */
export function Icono({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

/** Botón cuadrado con ícono arriba, para acciones secundarias en fila (ver Plan). */
export function BotonMosaico({ icono, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { icono: ReactNode }) {
  return (
    <button type="button" className="flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl bg-white p-2 text-center text-sm font-medium ring-1 ring-stone-200 active:bg-stone-50 disabled:text-stone-500" {...p}>
      <span className="text-marca">{icono}</span>
      {children}
    </button>
  )
}

const COLOR_TIENDA: Record<Tienda, string> = {
  EXITO: 'var(--color-exito)', OLIMPICA: 'var(--color-olimpica)', D1: 'var(--color-d1)', METRO: 'var(--color-metro)', ARA: 'var(--color-ara)',
}

/** Luz ambiental: un resplandor arriba con el color de la tienda que gana. Es adorno: va detrás de todo y no recibe toques. */
export function LuzAmbiental({ tienda, segunda }: { tienda: Tienda; segunda?: Tienda }) {
  const mezcla = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`
  return (
    <div
      aria-hidden
      data-luz={tienda}
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem]"
      style={{
        background: `radial-gradient(90% 72% at 12% 24%, ${mezcla(COLOR_TIENDA[tienda], 22)}, transparent 72%), radial-gradient(72% 56% at 100% 8%, ${mezcla(segunda ? COLOR_TIENDA[segunda] : 'var(--color-marca)', 22)}, transparent 72%)`,
      }}
    />
  )
}

/** Lo que tarda en activarse un botón que confirma algo irreversible (ver `BotonConfirmar`). */
export const ESPERA_CONFIRMAR_MS = 700

/**
 * El botón que confirma algo que no se puede deshacer, dentro de una hoja. Tarda un instante en activarse: la hoja sube
 * justo donde estaba el botón que la abrió, y un doble toque (o repetir el toque porque el celular tardó) caería encima y
 * borraría sin querer.
 */
export function BotonConfirmar({ espera = ESPERA_CONFIRMAR_MS, disabled, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { espera?: number }) {
  const [listo, setListo] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setListo(true), espera)
    return () => clearTimeout(t)
  }, [espera])
  return <Boton variante="peligro" disabled={disabled || !listo} {...p} />
}

/** Botón de solo ícono: siempre 44 × 44 px, lo mínimo para el pulgar. */
export function BotonIcono({ etiqueta, className = '', children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { etiqueta: string }) {
  return (
    <button type="button" aria-label={etiqueta} title={etiqueta} className={`grid size-12 shrink-0 place-items-center rounded-full active:bg-stone-200 ${className}`} {...p}>
      {children}
    </button>
  )
}

const CLASE_CAMPO = 'min-h-12 w-full rounded-xl border border-stone-400 bg-white px-4 py-2 outline-none focus:border-marca focus:ring-2 focus:ring-marca/30'

export function Campo({ etiqueta, ayuda, aviso, className = '', inputRef, ...p }: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: ReactNode; aviso?: ReactNode; inputRef?: Ref<HTMLInputElement> }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm text-stone-700">{etiqueta}</label>
      <input
        ref={inputRef}
        id={id}
        aria-describedby={ayuda || aviso ? `${id}-ayuda` : undefined}
        className={CLASE_CAMPO}
        // Al tocar un número ya escrito se selecciona entero: se corrige escribiendo encima, sin borrar dígito a dígito.
        onFocus={(e) => { if (p.inputMode === 'numeric' || p.inputMode === 'decimal') e.currentTarget.select() }}
        {...p}
      />
      {(ayuda || aviso) && (
        <span id={`${id}-ayuda`} className={`mt-1 block text-xs ${aviso ? 'font-medium text-alerta' : 'text-stone-600'}`}>{aviso ?? ayuda}</span>
      )}
    </div>
  )
}

export function Selector({ etiqueta, children, className = '', ...p }: SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm text-stone-700">{etiqueta}</label>
      <select id={id} className={CLASE_CAMPO} {...p}>
        {children}
      </select>
    </div>
  )
}

export function Casilla({ etiqueta, checked, onChange }: { etiqueta: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 items-center gap-4">
      <input type="checkbox" className="size-5 accent-marca" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{etiqueta}</span>
    </label>
  )
}

/** − 5 kg + : para ajustar cantidades con el pulgar. El número también se puede tocar y escribir. */
export function Pasos({ valor, paso, minimo = 0, etiqueta, sufijo, onCambio }: {
  valor: number; paso: number; minimo?: number; etiqueta: string; sufijo?: string; onCambio: (v: number) => void
}) {
  const redondear = (v: number) => Math.round(v * 1000) / 1000
  const [escrito, setEscrito] = useState<string | null>(null)
  const cancelado = useRef(false)
  const mostrado = String(valor).replace('.', ',')
  function confirmar() {
    const n = escrito == null || cancelado.current ? null : leerNumero(escrito)
    cancelado.current = false
    if (n != null && n > 0 && n !== valor) onCambio(redondear(n))
    setEscrito(null)
  }
  return (
    <div className="flex items-center gap-1" role="group" aria-label={etiqueta}>
      <BotonIcono etiqueta={`Menos ${etiqueta}`} className="border border-stone-300 bg-white text-xl" onClick={() => onCambio(Math.max(minimo, redondear(valor - paso)))} disabled={valor <= minimo}>−</BotonIcono>
      <span className="flex min-w-20 items-center justify-center gap-1 font-semibold">
        <input
          aria-label={`Escribir ${etiqueta}`}
          inputMode="decimal"
          value={escrito ?? mostrado}
          onFocus={(e) => { setEscrito(mostrado); e.currentTarget.select() }}
          onChange={(e) => setEscrito(e.target.value)}
          onBlur={confirmar}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') { cancelado.current = true; e.currentTarget.blur() }
          }}
          className="w-14 rounded-lg border border-stone-300 bg-white py-2 text-center tabular-nums"
        />
        {sufijo && <span aria-hidden>{sufijo}</span>}
      </span>
      <BotonIcono etiqueta={`Más ${etiqueta}`} className="border border-stone-300 bg-white text-xl" onClick={() => onCambio(redondear(valor + paso))}>+</BotonIcono>
    </div>
  )
}

let contadorHojas = 0
// Cuántas hojas hay abiertas: con una abierta, los avisos se muestran arriba (abajo tapan sus botones).
let hojasAbiertas = 0
const oyentesHoja = new Set<() => void>()
function contarHoja(delta: number) {
  // Nunca por debajo de cero: un descuento de más dejaría la app bloqueada (inert) sin ninguna hoja a la vista.
  hojasAbiertas = Math.max(0, hojasAbiertas + delta)
  oyentesHoja.forEach((f) => f())
  // Con una hoja abierta, lo de atrás no recibe foco ni toques ni lo lee un lector de pantalla (la hoja y los avisos
  // van fuera de #raiz, en el <body>).
  const raiz = typeof document !== 'undefined' ? document.getElementById('raiz') : null
  if (raiz) { if (hojasAbiertas > 0) raiz.setAttribute('inert', '') ; else raiz.removeAttribute('inert') }
}

/**
 * Hoja que sube desde abajo, cómoda con una mano. El botón Atrás de Android la cierra (en vez de salir de la
 * pantalla). Con `protegida`, tocar afuera no la cierra (para no perder lo escrito).
 */
export function Hoja({ abierta, titulo, onCerrar, children, protegida = false, solida = false }: {
  abierta: boolean; titulo: string; onCerrar: () => void; children: ReactNode; protegida?: boolean
  /** Sin vidrio detrás: para el modo tienda, donde manda el contraste y la cámara ya ocupa al celular. */
  solida?: boolean
}) {
  const idTitulo = useId()
  const caja = useRef<HTMLDivElement>(null)
  const cerrarRef = useRef(onCerrar)
  cerrarRef.current = onCerrar

  useEffect(() => {
    if (!abierta) return
    const id = ++contadorHojas
    contarHoja(1)
    const previo = document.activeElement as HTMLElement | null
    history.pushState({ ...(history.state ?? {}), hoja: id }, '')
    const atras = () => { if (history.state?.hoja !== id) cerrarRef.current() }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrarRef.current() }
    window.addEventListener('popstate', atras)
    window.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    // Un campo marcado con data-autofocus (ej. el precio) gana; si no, el primero.
    const primero = caja.current?.querySelector<HTMLElement>('[data-autofocus]')
      ?? caja.current?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea, button:not([data-cerrar])')
    primero?.focus({ preventScroll: true })
    return () => {
      contarHoja(-1)
      window.removeEventListener('popstate', atras)
      window.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
      if (history.state?.hoja === id) history.back()
      previo?.focus?.({ preventScroll: true })
    }
  }, [abierta])

  const [teclado, setTeclado] = useState(0)
  useEffect(() => {
    // iOS no achica la ventana cuando sale el teclado: se mide lo que tapa y la hoja sube esa altura.
    const vv = window.visualViewport
    if (!abierta || !vv) return
    const medir = () => setTeclado(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    medir()
    vv.addEventListener('resize', medir)
    vv.addEventListener('scroll', medir)
    return () => { vv.removeEventListener('resize', medir); vv.removeEventListener('scroll', medir); setTeclado(0) }
  }, [abierta])

  if (!abierta) return null
  return createPortal(
    <div
      className={`fixed inset-0 z-40 flex animate-aparecer items-end justify-center bg-black/40 motion-reduce:animate-none ${solida ? '' : 'backdrop-blur-sm'}`}
      style={teclado ? { paddingBottom: teclado } : undefined}
      onClick={() => { if (!protegida) onCerrar() }}
    >
      <div
        ref={caja}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        style={teclado ? { maxHeight: `calc(100dvh - 5.5rem - ${teclado}px)` } : undefined}
        className="abajo-seguro max-h-[calc(100dvh-5.5rem)] w-full max-w-lg animate-subir overflow-y-auto rounded-t-3xl bg-fondo px-4 pt-2 motion-reduce:animate-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden className="mx-auto mb-2 h-2 w-10 rounded-full bg-stone-300" />
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id={idTitulo} className="min-w-0 text-xl font-bold break-words">{titulo}</h2>
          <BotonIcono etiqueta="Cerrar" data-cerrar className="text-2xl text-stone-600" onClick={onCerrar}>×</BotonIcono>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** El botón principal de una hoja: queda siempre a la vista, aunque el teclado ocupe media pantalla. */
export function PieFijo({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 -mx-4 space-y-2 bg-fondo px-4 pt-2 pb-2 shadow-[0_-10px_8px_-8px_rgba(0,0,0,0.18)]">{children}</div>
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 ${className}`}>{children}</div>
}

export function Titulo({ children, accion, sub }: { children: ReactNode; accion?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-2">
      <div className="min-w-0">
        {/* tabIndex -1: se puede llevar el foco aquí cuando el botón que se tocó desaparece (ver Lista). */}
        <h1 tabIndex={-1} className="text-xl font-bold outline-none">{children}</h1>
        {sub && <p className="text-sm text-stone-600">{sub}</p>}
      </div>
      {accion}
    </div>
  )
}

export function Vacio({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-stone-600">{children}</div>
}

/** Mientras se abre la base local: bloques grises en vez de pantalla en blanco. */
export function Cargando() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando">
      {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-stone-200 motion-reduce:animate-none" />)}
    </div>
  )
}

export function ErrorTexto({ children }: { children: ReactNode }) {
  return <p role="alert" className="text-sm font-medium text-peligro">{children}</p>
}

// ---------- Tiendas: logo con la letra de respaldo ----------

/**
 * Ícono de cada tienda, tal como lo publica su propia página (no se copia al repo). El service worker lo guarda
 * para verlo sin señal; si no carga, se muestra la letra.
 */
export const LOGO_TIENDA: Record<Tienda, string | null> = {
  EXITO: 'https://www.exito.com/arquivos/favicon.ico',
  OLIMPICA: 'https://www.olimpica.com/arquivos/olimpica-favicon1.png',
  D1: 'https://d1tiendas.vteximg.com.br/arquivos/d1tiendas-favicon.ico',
  // Metro vende en línea por la página de Jumbo: su ícono no es el de Metro. Se queda con el monograma.
  METRO: null,
  ARA: 'https://sitemedia.aratiendas.com/wp-content/uploads/2021/03/cropped-icon-192x192.png',
}

const MONOGRAMA: Record<Tienda, { letra: string; clase: string }> = {
  EXITO: { letra: 'É', clase: 'bg-exito text-tinta' },
  OLIMPICA: { letra: 'O', clase: 'bg-olimpica text-white' },
  D1: { letra: 'D1', clase: 'bg-d1 text-white' },
  METRO: { letra: 'M', clase: 'bg-metro text-white' },
  ARA: { letra: 'A', clase: 'bg-ara text-white' },
}

const logosQueFallaron = new Set<Tienda>()

export function LogoTienda({ tienda, tam = 20 }: { tienda: Tienda; tam?: number }) {
  const [fallo, setFallo] = useState(() => logosQueFallaron.has(tienda))
  const m = MONOGRAMA[tienda]
  const logo = LOGO_TIENDA[tienda]
  if (fallo || !logo) {
    return (
      <span
        aria-hidden
        style={{ width: tam, height: tam, fontSize: m.letra.length > 1 ? tam * 0.42 : tam * 0.58 }}
        className={`inline-grid shrink-0 place-items-center rounded-full font-bold leading-none ${m.clase}`}
      >
        {m.letra}
      </span>
    )
  }
  return (
    <img
      src={logo}
      alt=""
      aria-hidden
      width={tam}
      height={tam}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="inline-block shrink-0 rounded-md bg-white object-contain ring-1 ring-stone-200"
      style={{ width: tam, height: tam }}
      onError={() => { logosQueFallaron.add(tienda); setFallo(true) }}
    />
  )
}

export function NombreTienda({ tienda, className = '', tam }: { tienda: Tienda; className?: string; tam?: number }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoTienda tienda={tienda} tam={tam} />
      {INFO_TIENDAS[tienda].nombre}
    </span>
  )
}

export function ChipTienda({ tienda, activo, onClick }: { tienda: Tienda; activo: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`min-h-12 rounded-full border px-4 py-2 text-sm ${activo ? 'border-marca bg-marca-suave font-medium text-teal-900' : 'border-stone-300 bg-white text-stone-600'}`}
    >
      <NombreTienda tienda={tienda} />
      {activo && <span className="sr-only"> (seleccionada)</span>}
    </button>
  )
}

// ---------- Distintivo de confianza del precio ----------

const TEXTO_DISTINTIVO: Record<TipoDistintivo, string> = {
  tienda: 'en tienda',
  online: 'online Riohacha',
  online_nac: 'precio nacional',
}

/** La etiqueta muestra origen y antigüedad del dato; el color además avisa si el precio de tienda ya está viejo. */
export function Distintivo({ tipo, amarillo, dias }: { tipo: TipoDistintivo; amarillo?: boolean; dias?: number }) {
  const color = amarillo
    ? 'bg-yellow-100 text-yellow-900'
    : tipo === 'tienda'
      ? 'bg-green-100 text-green-800'
      : tipo === 'online'
        ? 'bg-sky-100 text-sky-800'
        : 'bg-stone-200 text-stone-700'
  const edad = dias == null ? '' : dias === 0 ? '<1 d' : `${dias} d`
  const texto = edad ? `${TEXTO_DISTINTIVO[tipo]} · ${edad}` : TEXTO_DISTINTIVO[tipo]
  const titulo = dias == null ? undefined : dias === 0 ? 'Actualizado hace menos de 1 día' : `Actualizado hace ${dias} día${dias === 1 ? '' : 's'}`
  return <span title={titulo} className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs ${color}`}>{texto}</span>
}

export function LeyendaDistintivos() {
  return (
    <details className="text-sm text-stone-700">
      <summary className="plegable text-base font-medium text-tinta">¿Qué significan las etiquetas?</summary>
      <ul className="space-y-2 pb-2">
        <li><Distintivo tipo="tienda" /> lo anotaste o pagaste tú en la tienda. Es el que manda.</li>
        <li><Distintivo tipo="online" /> precio de la tienda online para Riohacha.</li>
        <li><Distintivo tipo="online_nac" /> la tienda online no atiende Riohacha: es el precio nacional (Bogotá). Puede no ser el de la góndola.</li>
        <li><Distintivo tipo="tienda" amarillo dias={45} /> precio de tienda de hace más de un mes: confírmalo.</li>
      </ul>
    </details>
  )
}

// ---------- Avisos (confirmación de acciones, con Deshacer) ----------

interface Aviso {
  id: number
  texto: string
  deshacer?: () => void | Promise<void>
}

let avisos: Aviso[] = []
const oyentes = new Set<() => void>()
let siguiente = 1
const emitir = () => oyentes.forEach((f) => f())

export function avisar(texto: string, deshacer?: () => void | Promise<void>) {
  const aviso = { id: siguiente++, texto, deshacer }
  // Uno solo a la vez: dos avisos apilados tapaban la zona del pulgar y las filas siguientes.
  avisos = [aviso]
  emitir()
  setTimeout(() => { avisos = avisos.filter((a) => a.id !== aviso.id); emitir() }, deshacer ? 5000 : 3000)
}

export function Avisos() {
  const lista = useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, () => avisos)
  const hayHoja = useSyncExternalStore((f) => { oyentesHoja.add(f); return () => oyentesHoja.delete(f) }, () => hojasAbiertas > 0)
  // Con una hoja abierta van arriba, en el espacio libre sobre la hoja: abajo taparían sus botones y un toque del
  // pulgar desharía lo anterior sin querer.
  const lugar = hayHoja ? { top: 'calc(env(safe-area-inset-top) + 0.75rem)' } : { bottom: 'calc(var(--nav) + 0.5rem + var(--barra-acciones, 0rem))' }
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 z-50 mx-auto flex max-w-lg flex-col gap-2 px-4" style={lugar} data-lugar={hayHoja ? 'arriba' : 'abajo'} role="status" aria-live="polite">
      {lista.map((a) => (
        <div key={a.id} className="pointer-events-auto flex animate-subir items-center justify-between gap-4 rounded-xl bg-tinta px-4 py-2 text-sm text-white shadow-lg motion-reduce:animate-none">
          <span>{a.texto}</span>
          {a.deshacer && (
            <button
              type="button"
              className="min-h-12 shrink-0 px-2 font-semibold text-teal-300"
              onClick={async () => { avisos = avisos.filter((x) => x.id !== a.id); emitir(); await a.deshacer!() }}
            >
              Deshacer
            </button>
          )}
        </div>
      ))}
    </div>,
    document.body,
  )
}

export function hace(dias: number): string {
  return dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} d`
}

/**
 * Número desde un input: "4.500" y "1.234,5" al estilo colombiano; "1,5" y también "1.5" (teclados con punto)
 * son uno y medio. Solo los grupos de tres cifras tras el punto son miles.
 */
export function leerNumero(v: string): number | null {
  const t = v.trim()
  if (!t) return null
  const n = /^\d{1,3}(\.\d{3})+$/.test(t)
    ? Number(t.replace(/\./g, ''))
    : t.includes(',')
      ? Number(t.replace(/\./g, '').replace(',', '.'))
      : Number(t)
  return Number.isFinite(n) ? n : null
}
