# Precios de Mercado

App personal (PWA) para comparar el mercado entre **Éxito, Olímpica, D1, Metro y Ara en Riohacha**, llevar el
presupuesto en vivo mientras compras y saber dónde conviene cada producto.

> **Herramienta personal** (decisión del dueño, 26-dic-2026). La usa una persona, en Riohacha. No hay plan de abrirla a otras
> personas ni de monetizarla; lo que se hace aquí busca que ahorre dinero y no estorbe al comprar. Lo que quedó en pausa está
> al final de esta página («En pausa»).

- Compara por **precio por kg, litro o unidad**: un paquete de 500 g de D1 se compara justo con uno de 1 kg de Éxito.
- **El precio que ves en la tienda manda.** El precio online (Éxito, Olímpica y D1; el de D1 siempre sale como nacional porque no atiende Riohacha) es de apoyo y lleva
  un distintivo: `online` si es de Riohacha, `online·nac` si la tienda solo publica el precio nacional. La etiqueta
  también muestra cuándo se verificó por última vez.
- Funciona **sin señal** dentro del súper: todo se guarda en el celular y se sincroniza con la nube al volver la señal.
- El **plan** solo propone ir a otra tienda si el ahorro paga el viaje (por defecto $3.000 por tienda extra).
- Al cerrar la compra, lo que pagaste queda como precio de tienda y se guarda el resumen: cuánto gastaste y cuánto
  habrías gastado comprando todo en una sola tienda.

## Cómo está hecho

| Parte | Qué es |
|---|---|
| `web/` | La app: React + Vite + Tailwind, instalable, con IndexedDB (Dexie) y cola de envíos. Se publica en GitHub Pages. |
| `supabase/` | La base de datos en la nube (migraciones SQL, seguridad por fila) y la función `vtex` que consulta los catálogos públicos de las tiendas. |
| `shared/` | La lógica (precio por unidad, qué precio vale, plan, presupuesto, resumen, conector VTEX). Es la misma en la app, la función del servidor y las pruebas. |
| `tools/smoke-vtex.ts` | Prueba real de las APIs de Éxito, Olímpica y D1, incluida la región de Riohacha. |
| `tools/probar-tienda.ts` | Averigua si la tienda en línea de cualquier supermercado VTEX muestra precios de Riohacha o solo nacionales: `node tools/probar-tienda.ts https://www.jumbocolombia.com`. No escribe nada. |

## Poner la app en el celular

1. Abre `https://robinszuniga.github.io/precios-mercado/` en el celular.
2. **Instálala primero**:
   - Android (Chrome): menú ⋮ → **Instalar app**.
   - iPhone (Safari): **Compartir → Agregar a inicio**.
3. Abre la app instalada y **entra con tu cuenta de Google**. Con la misma cuenta, tus otros celulares ven lo mismo.

En iPhone la app instalada no comparte datos con Safari: entra siempre desde la app instalada. Cuando haya una versión nueva, la app
avisa y se actualiza al cerrarla del todo y abrirla otra vez (nunca a mitad de una compra). Si usas dos celulares, actualiza los dos
antes de empezar a anotar algo nuevo en uno.

## La base de datos y la función (Supabase)

En una base de Supabase **vacía**, `supabase/instalar_todo.sql` aplica todas las migraciones de una vez (pegar en SQL Editor → Run; se
detiene sin tocar nada si ya existe `public.productos`; se regenera con `node tools/instalar-supabase.mjs`).

La persona administradora aplica las migraciones `supabase/migrations/`, despliega `supabase/functions/vtex/` y habilita
Google en Authentication → Sign In / Providers. La función solo acepta sesiones válidas, limita consultas por cuenta y
llama a los catálogos públicos de VTEX; no admite direcciones arbitrarias. En Google Cloud registra el cliente OAuth web
y copia el callback de Supabase. En Supabase define la URL permitida de la app. Configura `VITE_SUPABASE_URL` y
`VITE_SUPABASE_ANON_KEY` como variables de GitHub Actions. La clave publicable está diseñada para el navegador; nunca
incluyas una `service_role` ni el secreto OAuth en el frontend, el repositorio o este chat.

Antes de desplegar la función, comprueba que compila con Deno (el mismo motor que la ejecuta) y que pasan sus pruebas:

```bash
npm run check:funcion
```

```bash
npx vitest run shared/test/servidorVtex.test.ts
```

Luego se despliega con la CLI de Supabase (pide iniciar sesión y usa el `project_id` de `supabase/config.toml`; la función
exige sesión, `verify_jwt = true`):

```bash
npx -y supabase functions deploy vtex
```

La función importa código de `shared/` (fuera de `supabase/functions/`); si la CLI no lo empaqueta, el error aparece al
desplegar, no en producción.

La función también se despliega desde GitHub (Actions → **Desplegar Edge Function VTEX** → Run workflow), con el secreto
`SUPABASE_ACCESS_TOKEN` del repositorio; si ese secreto vence, el despliegue falla con «Invalid access token» y hay que generar uno nuevo
en Supabase (Account → Access Tokens) y guardarlo en GitHub (Settings → Secrets and variables → Actions). La app se publica sola con cada
cambio en `main`; la función, no: por eso, si un cambio toca `supabase/functions/` o `shared/`, hay que desplegarla a mano.
La actualización de precios de internet es manual («Traer precios»): no hay tarea diaria.

**Mapa de tiendas** (Plan → «Ver mapa», ruta `#/mapa`). Muestra dónde queda cada tienda y cuánto cuesta tu lista en cada una, ordena
las paradas del plan de hoy. Google Maps abre la ruta completa con sus paradas; Waze va a una tienda por vez. Los precios son por cadena, no por local. Las sedes (locales) se
traen de OpenStreetMap con «Buscar sedes cerca» (consulta pública a Overpass con un punto redondeado a ~1 km) o se marcan a mano; se
guardan una por fila en la configuración de la cuenta (`sede.<id>`), así que se sincronizan sin migraciones nuevas. Una sede que
quitas no vuelve con la siguiente búsqueda. Tu ubicación de ahora no se guarda ni se sincroniza: se usa en pantalla, y «Buscar sedes
cerca» solo envía a Overpass un punto aproximado (~1 km). Eso sí, una sede que marcas tú (incluida «Estoy en una tienda») guarda su
punto en tu cuenta y se ve en tus otros celulares. Los enlaces no llevan punto de partida. Las distancias son estimadas (línea recta × 1,3).
Leaflet se carga solo al abrir el mapa; las teselas vienen de tile.openstreetmap.org (uso ligero, con atribución).

**Armar tu lista desde cero.** En Productos, «Seleccionar» deja marcar varios (uno a uno, por pasillo o todos) para archivarlos (se
recuperan en Ajustes → Archivados, con «Deshacer») o eliminarlos para siempre. «Empezar de cero» (al final de Productos y en
Ajustes) elimina todos los productos y pasillos, con confirmación, para pegar la lista propia; el historial de compras se queda.

**Archivar y eliminar.** Archivar esconde un producto y se puede recuperar (Ajustes → Archivados). «Eliminar para siempre»
(en Editar producto o en la lista de archivados) pide confirmación y no se puede deshacer: el producto queda en la nube solo
como una marca `borrado` sin nombre, sus marcas/tamaños y precios se borran en todos los celulares de la cuenta, y las compras
pasadas conservan el nombre como texto. Requiere las migraciones `20261005000200_eliminar_productos.sql` y
`20261012000100_presentaciones_de_eliminados.sql` (esta última hace que el servidor rechace presentaciones nuevas de un producto
eliminado, por si otro celular no se había enterado); sin ellas el celular igual lo oculta y borra lo suyo, pero el servidor
conserva las presentaciones hasta que se apliquen. Una eliminación siempre gana: si otro celular editó el producto, pierde su
edición y queda eliminado también ahí. `supabase/diagnostico.sql` (solo lee) dice si falta alguna migración.

**Metro** es una tienda de **precio manual**, como Ara: se anota en la góndola (escáner o «Anotar precio»). Investigado el 15-oct-2026: Metro no
tiene tienda en línea propia, su sitio manda a `jumbocolombia.com`, y esa página no atiende Riohacha (la API de regiones devuelve cero
vendedores en los puntos de la ciudad, incluido el de la tienda); sin ciudad devuelve precios de otra región, y Metro advierte que
el precio en línea no siempre coincide con el del supermercado. Por eso no se busca en internet. Para guardar sus precios en la nube hace
falta `supabase/migrations/20261014000100_tienda_metro.sql` (amplía la lista de tiendas que acepta la base; sin ella, lo de Metro se
rechaza); `supabase/diagnostico.sql` avisa («tienda sin METRO») si falta. Una versión vieja de la app no conoce a Metro y se queda en
blanco al recibir sus datos: actualiza todos los celulares antes de anotar precios de Metro en uno.

En **Ajustes → Este celular** puedes descargar un respaldo o importar uno. La importación combina los datos con los
de ese celular: si una fila tiene la misma clave, gana la del archivo; las demás se conservan. La importación solo restaura datos en el
celular. Al iniciar sesión, la sincronización de la cuenta restaura los datos privados desde Supabase.

## Pasar tu lista

Si ya tienes tu listado en WhatsApp o Notas, no hace falta crear producto por producto:

1. En WhatsApp o Notas, mantén presionada la lista y toca **Copiar**.
2. En la app: **Productos → Pegar mi lista** (o *Pegar lista* arriba a la derecha, o *Ajustes → Pasar mi lista*).
3. Toca **Pegar lo que copiaste** (o mantén presionado el cuadro → Pegar) y luego **Revisar**.
4. Revisa cantidades y unidades (lo marcado en naranja es lo que la app tuvo que adivinar) y toca **Guardar**.

Entiende renglones como `Arroz 5 kg`, `5 kg de arroz`, `Leche x6 L`, `Huevos 30`, `½ libra de queso`,
`1 cubeta de huevos`, `Pasta 4 x 250 g`, con viñetas, numeración, emojis o la hora de WhatsApp. Los títulos
(`Lácteos:`, `*Aseo*`, `CARNES`) se vuelven pasillos. También sirve copiar columnas de Excel o Google Sheets
(producto, cantidad, unidad, pasillo) o abrir un `.txt`/`.csv`. Una libra = 500 g.

Los productos quedan con ★ y entran a la compra de hoy con esa cantidad (las dos casillas se pueden desmarcar).
Si un producto ya existe, se actualiza su cantidad en vez de duplicarlo. Si tu lista es una foto, sácale el texto con
Google Lens (*Copiar texto*) o, en iPhone, manteniendo el dedo sobre el texto de la foto, y pégalo igual.

## Precios de internet, solos

La app busca sola en Olímpica, Éxito y D1 los productos que todavía no tienen precio de internet: al abrir la app
(una vez al día) y justo después de pegar tu lista. El servicio de precios deja unas 120 unidades por minuto; si una lista larga
se corta a la mitad, la app dice cuántos productos quedaron sin buscar y sigue por ellos a los pocos minutos.

- Si la coincidencia es **segura** (tiene todas las palabras de tu producto, ninguna que lo cambie —"integral",
  "en polvo", "con pollo"—, tamaño comparable, precio y disponible), lo vincula sin preguntar. Si en la otra tienda
  está el mismo código de barras, lo agrega también.
- Los **dudosos** quedan en *Productos → "N productos sin precio de internet" → Buscar precios*, con la opción más
  parecida ya elegida: confirmas, cambias o marcas "Ninguno".
- Si tu producto lleva la marca en el nombre ("Arroz Diana"), solo se acepta esa marca como segura.
- Después, los precios se actualizan con **Traer precios** (en Plan): por ahora es un botón, no una tarea diaria. Empieza por los
  más atrasados y, si el servicio pide esperar, sigue por los que faltan al tocarlo de nuevo.
- Éxito: desde diciembre de 2026 su sitio responde 403 (pantalla antirrobots) a las consultas automáticas. La app no lo esquiva:
  en «Anotar precio» se marca «Es el precio de la página de Éxito (nacional)», se abre su página en el navegador y se anota a mano.
- D1 se busca como las demás, pero no atiende Riohacha: su precio de internet sale marcado como **precio nacional** (también
  en los totales del plan, el mapa y los mensajes), y el que anotas en el estante manda. Ara no vende en línea y se anota en la tienda.

## Uso

1. **Productos**: pega tu lista, crea tus productos (★ = entra solo en cada compra) o empieza con la lista típica. En cada producto:
   - **Anotar precio**: lo que ves en la tienda (marca, tamaño y precio). Avisa si el precio parece mal escrito.
   - **Buscar online**: busca en Éxito, Olímpica o D1, eliges el producto exacto y con su código de barras la app lo busca en las demás.
2. **Plan**: marca las tiendas que visitas hoy y mira dónde comprar cada cosa y por qué. Toca un producto para cambiar
   la cantidad de esta vez, fijar la tienda o quitarlo.
3. **Compra**: pon el presupuesto, elige **¿En qué tienda estás?** (la tuya queda abierta y las demás plegadas) y marca
   lo que echas al carrito: el círculo lo marca de una si el precio ya lo viste en la tienda hace menos de una semana
   (si es más viejo, abre la hoja para confirmarlo); el producto se queda tachado un segundo y otro toque lo desmarca.
   Abajo, siempre a la vista: 📷 anotar precios, **+ Agregar** (un producto tuyo o “algo que no está en mis productos”)
   y **Terminar**. Solo los precios que confirmaste quedan como precio de tienda.
4. **Historial**: cómo cambian los precios de cada producto, el resumen de cada compra y lo gastado en el mes.

Además:

- **Marca preferida**: en *Editar* de un producto escribe la marca que compras (Diana, Alquería…). Los precios de
  internet se buscan de esa marca y solo esa se vincula sola; si una tienda no la tiene, se queda con lo que había.
- **Enviar la lista por WhatsApp** (en *Plan*): arma el mensaje por tienda con cantidades y precios, para ti o para
  quien vaya a comprar.
- **Novedades** (arriba en *Productos*): lo que bajó o subió 5 % o más en los últimos días en los precios de internet (los que traes con «Traer precios» o los que
  llegan de otro de tus celulares; lo que anotas tú en la góndola no cuenta) y lo
  que sueles comprar cada tanto y ya te toca, con "+ Agregar". Se calcula en el celular a partir de tus compras cerradas.
- **Mis números** (en *Historial*): cuántas compras cerradas llevas, cuánto ahorraste frente a comprar todo en una sola tienda (solo cuentan las
  compras comparadas por completo y con precios de Riohacha; las parciales y las que usan un precio nacional de internet, como el de D1,
  se dicen aparte), cuántos precios de la góndola anotaste en los últimos 14 días y hace cuánto
  trajiste precios de internet. Es la forma de saber si la app de verdad te ahorra. Si fijas una **meta de ahorro al mes** (*Ajustes → Reglas*),
  muestra cómo vas este mes contra ella. Todo se calcula en el celular, con lo que ya está guardado; no se envía nada.
- **Anotar precios en la tienda** (en *Plan* y *Compra*): eliges la tienda, escaneas el código de barras con la
  cámara y escribes el precio. Un código que ya conoces en otra tienda (la marca es la misma en Olímpica y en D1)
  se reconoce con su tamaño; uno nuevo lo busca en internet, eliges a cuál de tus productos corresponde y de paso
  queda su precio online. Chrome de Android trae lector propio; en iPhone se baja una vez un lector de 1 MB desde
  la misma app. Sin cámara, se escribe el número de debajo de las barras.

Las tiendas se muestran con su logo (el ícono que publica cada una en su página; no se copia al repo). Si no carga,
se ve su letra: É, O, D1, M, A. Metro siempre se ve con su letra: su página de internet es la de Jumbo y no se usa su ícono.

La auditoría de experiencia de uso y las capturas antes y después de las mejoras están en `docs/ux/`.

## Desarrollo

```bash
npm ci
npm run dev          # app en http://localhost:5173/precios-mercado/
npm test             # pruebas (shared, web) y las de integración con un Postgres real
npm run typecheck
npm run build        # web/dist
npm run smoke        # prueba real contra las tiendas (necesita salida a exito.com, olimpica.com y d1.com.co)
npm run check:funcion # compila la función del servidor con Deno
```

El workflow **Smoke test VTEX** (Actions → Run workflow) hace la misma prueba desde los servidores de GitHub y guarda
las respuestas como fixtures.

## En pausa (decidido el 26-dic-2026)

Es una herramienta personal. Para que el trabajo vaya a lo que ahorra dinero, esto queda **en pausa o abandonado** hasta que haya una
razón concreta para retomarlo:

- **Abrir la app a otras personas**: invitar a un grupo, segunda cuenta, cuotas globales y lo que lista la sección «Si algún día se abre a
  más personas» de `docs/arquitectura-multiusuario.md`.
- **Precios de internet de Metro y Jumbo**: investigado el 15-oct-2026; Jumbo no atiende Riohacha. Metro y Ara se anotan en la góndola.
- **Más tiendas por internet** y **más trabajo en el mapa**.
- **Rondas de auditoría con agentes sobre la sincronización**, mientras no haya un segundo usuario real.
- **Consulta diaria de precios desde GitHub Actions** (el «plan B» que había): es lo que más probablemente provoque un bloqueo de las tiendas.
- **El backend de Google Apps Script** (un Sheet como base, con cargador y releases `gas-vN`): el código se borró el 26-dic-2026 porque la app
  solo usa Supabase. Sigue entero en la historia de git: el estado final es el commit `d62c476` (para verlo: `git checkout d62c476`); las etiquetas
  `gas-v3` a `gas-v5` son las versiones que se publicaron (anteriores a los cambios de octubre). Si algún día hace falta, se recupera de ahí.

**Si alguna vez instalaste ese script en tu cuenta de Google, borrar el código no lo apaga.** Sigue corriendo ahí: una implementación web pública, un
activador diario que consulta las tiendas desde servidores de Google y el cargador, que cada mañana baja y ejecuta lo último que haya en los
Releases de este repositorio, con permiso sobre tus hojas. Para apagarlo, en tu cuenta de Google (no se puede hacer desde aquí):
1. En el proyecto de Apps Script: **Implementar → Administrar implementaciones → Archivar** la implementación.
2. **Activadores** (el reloj, a la izquierda): borrar los de `tareaDiaria`, `continuarPrecios` y los del cargador.
3. En `myaccount.google.com/permissions`: quitar el acceso del proyecto. Y si no vas a usar más el Sheet, eliminar el proyecto.

Excepción: un fallo que impida comprar o que pierda datos se arregla siempre. Una decisión de la junta que vale la pena recordar:
antes de sumar una función nueva, mirar «Mis números» (Historial) para saber si la app de verdad se usa y te ahorra.

## Accesibilidad y letra grande

- Lo más chico de la app es de 13 px; con la letra grande del sistema (hasta 150 %) los botones no se salen de la
  pantalla, los nombres de los productos conservan ancho y la barra de abajo entra completa.
- Con una hoja abierta (anotar precio, agregar, etc.) lo de atrás queda inerte: el lector de pantalla y el teclado solo
  ven la hoja. Los avisos con “Deshacer” siguen a mano.
- Si lo último que enviaste lleva más de 15 segundos sin salir (señal “fantasma”: hay conexión pero no responde la nube),
  aparece “N por enviar · sin respuesta de la nube”.

