# Arquitectura: cuentas, nube y consultas de precios

> **Estado (26-dic-2026):** herramienta personal. La arquitectura de abajo está implementada y en uso; lo que se había pensado para
> **invitar a otras personas** (segunda cuenta, cuotas globales, lo de la sección «Si algún día se abre a más personas») quedó **en pausa** (ver el README, «En pausa»).
> El backend de Google Apps Script se borró; su código sigue en la historia de git (el estado final es el commit `d62c476`; las etiquetas `gas-v3` a `gas-v5` son sus versiones publicadas).

## Cómo funciona hoy

1. La persona abre la app y entra con su cuenta de Google. No hay hoja de cálculo, ni script, ni tokens que copiar.
2. La app guarda su lista, compras, precios e historial en el celular (IndexedDB, funciona sin señal) y los sincroniza con una base de
   datos en la nube cuando hay señal. Con la misma cuenta, todos sus celulares ven lo mismo.
3. Para tener los datos en un archivo, «Ajustes → Este celular» descarga un respaldo (JSON) que también se puede importar.

## Piezas

- **Supabase Auth + PostgreSQL** para la cuenta y los datos. Cada registro privado lleva `user_id` ligado a `auth.users`, y las políticas de
  Row Level Security limitan cada lectura y escritura a `auth.uid()`; las escrituras no confían en un `user_id` enviado por el navegador.
- La app usa la clave pública del proyecto con la sesión de la persona. Una clave `service_role` (que omite RLS) nunca va en GitHub Pages,
  en el bundle web ni en el celular.
- Los datos locales de IndexedDB se separan por cuenta: cerrar sesión limpia la sesión y cambiar de cuenta no muestra datos de la anterior.
- Las consultas de precios pasan por `supabase/functions/vtex/`, con JWT verificado, acciones y tiendas permitidas, límites por usuario y
  globales, y llamadas solo a los hosts de `shared/src/tiendas.ts` (endpoints públicos de VTEX). Un fallo de una tienda no tumba la
  consulta de las demás.
- Los precios de internet se traen a mano («Traer precios») y se sincronizan bajo RLS. No hay tarea diaria programada.
- La sincronización (`web/src/datos/sync.ts`) usa una cola de envío con versiones por fila, marcas de borrado para productos eliminados y
  resolución de conflictos; se prueba contra un Postgres real (PGlite) en `web/src/datos/*.integracion.test.ts`.

## Decisiones de seguridad

- Denegar por defecto: usuarios anónimos no leen ni escriben datos privados.
- RLS activo y solo los permisos necesarios en cada tabla; una política sin permisos SQL correctos no basta.
- El servidor deriva el propietario de la sesión validada; nunca autoriza por un ID enviado por el cliente.
- Límites por cuenta a las consultas de internet. No se registran tokens, precios asociados a una cuenta ni cuerpos de sincronización en logs.

## Si algún día se abre a más personas (hoy en pausa)

Antes de invitar a nadie: probar login, salida, cambio de cuenta, cola sin señal y restauración con dos cuentas; revisar las políticas con más
de una cuenta; publicar una página de privacidad; leer los términos de uso de las tiendas (el `robots.txt` de Éxito prohíbe `/api/`) y fijar un
tope de gasto en Supabase. Hasta entonces, nada de esto se hace.

## Referencias

- [Supabase Auth](https://supabase.com/docs/guides/auth)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Precios de Supabase](https://supabase.com/pricing)
