# App de gestión — Elegance Photographie

App interna de gestión para Elegance Photographie (fotografía y video de bodas y eventos). Es una copia independiente de la app de Dreamcatcher Films: **otro repositorio, otra base de datos y otro sitio de Netlify**; no comparten datos ni configuración. La usan el dueño y su equipo, **sobre todo desde el móvil**. No la usan los clientes finales. El proyecto lo desarrolla Clem para venderlo al videógrafo, con cuota de mantenimiento.

## Objetivo principal

1. **Móvil primero.** Es una PWA instalable (icono en la pantalla de inicio, pantalla completa, sin barra del navegador). Se diseña primero para 390 px de ancho; el escritorio es secundario.
2. **Supabase es la base de datos** (proyecto `elegance-photographie`, organización Elegance Photographie, plan Pro). Los datos vinieron de Airtable (base `appV0PordtxxqzY5C`), que ya no se usa. La app lee el esquema (tablas, campos, tipos y opciones, en el formato de la Metadata API de Airtable) de la tabla `app_esquema` y genera las galerías de forma genérica; `lib/mapa.ts` dice dónde vive cada campo. Las galerías principales tienen además una configuración de diseño a medida (ver "Galerías").
3. **Mantenimiento sencillo.** Código claro, pocas dependencias y configuración en un solo lugar.

## Stack

- Next.js (App Router) + TypeScript, desplegado en Netlify (sitio `ep-app`, rama `main`).
- PWA: manifest, service worker, iconos, `viewport-fit=cover` y safe areas para iPhone.
- Supabase como único backend: Postgres por SQL directo (`pg`, `lib/datos.ts`) y Storage para los archivos (bucket privado `adjuntos`, enlaces firmados de 24 h). **Nunca** llamar a la base desde el navegador: todo pasa por rutas de servidor (Route Handlers / Server Actions), con las claves en variables de entorno. Las tablas tienen RLS activado y sin políticas: solo el servidor (service_role / conexión directa) accede.
- `lib/datos.ts` devuelve los registros con la forma que tenía Airtable (`{ id, createdTime, fields }` con los campos por nombre, vacíos omitidos) y conserva los IDs `rec…`: el resto de la app no sabe de dónde vienen los datos.
- Autenticación: email + contraseña con **código de invitación personal** (Equipo → `Código de invitación`, `Estado invitación` Pendiente/Usada/Cancelada, `Clave (cifrada)` con scrypt). El administrador genera, reenvía o cancela el código desde la ficha de cada persona; cancelar cierra su sesión. Solo pueden entrar los emails de **Equipo** con `Activo` marcado; el email no puede repetirse y la sesión guarda el ID de la fila. El rol sale de `Equipo.Rol`.
- Estilos: CSS propio o Tailwind, respetando los tokens de diseño de abajo.

### Variables de entorno

```
DATABASE_URL=               # Supabase → Connect → "Transaction pooler" (puerto 6543), con la contraseña de la base
SUPABASE_URL=https://icbewzujzrwbngmlwmto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=  # clave service_role (solo servidor)
AUTH_SECRET=
TELEGRAM_BOT_TOKEN=          # token de @Eleganceapp_bot
TELEGRAM_ADMIN_CHAT_ID=      # grupo "Eventos Elegance": -5184336877
TELEGRAM_VIDEOS_CHAT_ID=     # grupo "VIDEOS ELEGANCE": -1003944478257
TUGIROSUITE_URL=https://tugirosuite.com
TUGIROSUITE_API_KEY=         # tgs_… de la cuenta de Elegance en TuGiroSuite (secreta)
MEJORAS_TUGIRO_TOKEN=        # mej_… token de esta app en la oficina de Tu Giro Digital (secreto)
```

### Cambios de estructura

- Campo u opción nueva: migración en `supabase/migrations/` (columna o tabla puente), entrada en `app_esquema` (mismo formato que la Metadata API de Airtable) y línea en `lib/mapa.ts`.
- Los campos calculados (fechas automáticas, autor, saldos de Contabilidad) se calculan en `lib/datos.ts` o en vistas SQL (`contabilidad_saldos`).
- La función `supabase/functions/migrar-airtable` y la tabla `migracion_clave` solo sirvieron para importar desde Airtable.

## Tablas (esquema heredado de Airtable "Elegance Photographie CRM")

Consultar siempre `app_esquema`; esta tabla es una referencia y puede quedar desactualizada. Los IDs (`tbl…`, `fld…`, `rec…`) son los de Airtable y se conservan. Los nombres de campo son distintos a los de Dreamcatcher: todos se configuran en `config/galerias.ts`.

| Tabla | ID (tabla Supabase) | Campo principal | Notas |
| --- | --- | --- | --- |
| Clientes | tbl6nQUYzRSY8PWZ4 (`clientes`) | nombre del cliente | fecha del evento, Venue, Costo total (calculado), Email, Aplica IVA, Depósito, Balance, ESTADO DEL CLIENTE (selección múltiple), servicios → SERVICIOS, Team Members → Equipo |
| Tareas | tbl4okeRHTWLcbwC7 (`tareas`) | tarea | Fecha Limite, Estado de Tarea, Responsables → Equipo, Cliente Asociado → Clientes |
| VIDEOS (hace de Entrega) | tblltg6JFKtSwnXnm (`entregas`) | NOMBRE DEL CLIENTE | Status (selección simple), FECHA DE ENTREGA ORIGINAL, Cliente, Responsable Entrega |
| Leads | tbl7sBK5QD0ZHIDMA (`leads`) | nombre del lead | fecha de evento, estado, 1er–4to Contacto → Equipo |
| Contabilidad | tbl0hZCWeLtmriphU (`contabilidad`) | Concepto | Cliente, DEPOSITO, Fecha Depósito, Fecha Balance; Monto Total = costo total de sus clientes (vista `clientes_totales`); Monto Pendiente = fórmula |
| Gastos | tblVtMgHzjUYHX5nv (`gastos`) | GASTOS | Cantidad, Categoría, Comprobante, Persona que hizo el pago, Aprobación |
| Equipo | tbljsGsSe2Ep1Fnjy (`equipo`) | Nombre | Rol, Email, Activo, campos de invitación (ocultos) |
| SERVICIOS (en la app: **PAQUETES**) | tblst8FBjp9HUIU5v (`servicios`) | Nombre del Paquete | Catálogo de paquetes enlazado desde Clientes (campo «Paquetes»); Precio de lista sin impuestos; Categoría, Orden (el del PDF de precios 2026) y Archivado |
| Calendario | tblSpztRvvebMefcg (`calendario`) | nombre del evento | Oculta en la app (`TABLAS_OCULTAS`): la app tiene su propio calendario |

Reglas:
- Los campos calculados (fórmula, rollup, lookup, count) son de solo lectura en la app.
- Ignorar los campos cuyo nombre termine en "(antiguo)" si todavía existen.
- Los campos de enlace se editan con un selector que busca en la tabla enlazada; los de Equipo se muestran como avatares con iniciales.

## Permisos

- **Administrador:** acceso a todo, incluidas Contabilidad, Gastos y Equipo.
- **Equipo:** solo Tareas y Calendario (en el calendario ve eventos, entregas y tareas, sin poder abrir Clientes ni Entrega). En sus tareas ve nombre, fecha, venue y servicio del cliente, nunca precios ni otros datos (`resumenClientes`). Sin panel de inicio, Clientes, Entrega, Leads, Contabilidad, Gastos ni Equipo.
- El rol se elige en la ficha de la persona (Equipo → "Rol y acceso a la app").
- Los permisos se comprueban en el servidor, no solo ocultando botones.

## Galerías

Motor genérico: cualquier tabla de la base se muestra como lista de tarjetas, con su ficha de detalle y un formulario de alta/edición generados a partir del tipo de cada campo. Encima, configuración a medida (un único archivo, p. ej. `config/galerias.ts`) para las galerías principales:

- **Clientes:** tarjetas con nombre, estado (chip de color), fecha del evento, servicio, venue, avatares del team y precio. Filtros por estado. La ficha muestra todos los campos y accesos a las tareas, entregas y pagos del cliente.
- **Costo y pagos** (ficha de cliente, solo administrador): precio de cada paquete para ese cliente (`cliente_servicios.precio`; empieza con el de lista y se puede cambiar, p. ej. con descuento), depósito y balance. Los paquetes van **sin impuestos**; el IVA (16 %) y un % adicional libre se eligen por separado para el depósito y para el balance (`clientes.deposito_iva/deposito_extra/balance_iva/balance_extra`, fracción 0.03 = 3 %) y se calculan sobre cada pago: paquetes 2000 · depósito 1000 + IVA 160 = 1160 · balance 1000. Vista `clientes_totales` (mismo cálculo que `lib/impuestos.ts`); Costo total = total a cobrar. Si ningún paquete tiene precio se usa el costo que venía de Airtable. `clientes.aplica_iva` ya no se usa. Todo en USD.
- **Contrato e invoice** (misma ficha): TuGiroSuite (`lib/tugirosuite.ts`, API `/api/v1/contracts`) rellena el contrato (con o sin dron) y el invoice del depósito como borradores (manda el detalle de impuestos de cada pago en `pagos`); se revisan los PDF (`/api/contratos/<id>`) y se **eligen los documentos a enviar** (p. ej. solo el invoice; `documentos` en `/send`). Si va el invoice del depósito, el depósito queda pagado (`Depósito pagado` = hoy). El número queda en `clientes.tugirosuite_contrato_id`.
- **Invoice del balance**: «Preparar invoice del balance» (TuGiroSuite `POST /contracts/<no>/invoices`, `tipo: "balance"`) lo crea con la fecha de hoy y los montos actuales; se manda solo desde «Documentos a enviar».
- **Mensaje para clientes** (Más → Mensaje para clientes): asunto y mensaje (machote) de los correos, el mismo para todos (`app_ajustes`), con variables `{nombre}`, `{fecha}`, `{documentos}`, `{deposito}`, `{balance}`, `{total}` (`lib/envios.ts`).
- **Documentos enviados**: cada envío (y cada «Firmar y enviar») queda en `documentos_enviados`: en la ficha del cliente y en Más → Documentos enviados. Cada PDF se abre desde ahí (`/api/contratos/<id>?doc=…&no=<contrato>`).
- **Borrar y volver a generar**: con el contrato ya enviado (o firmado), «Borrar y volver a generar» lo borra (`DELETE /contracts/<no>`): en TuGiroSuite queda **anulado** (sus enlaces de firma dejan de funcionar y los PDF se conservan) y la ficha vuelve a «Preparar contrato e invoice». Lo enviado sigue en «Documentos enviados» con el chip «Anulado». Un borrador se descarta sin dejar rastro.
- **Resumen del servicio** (misma ficha): se eligen detalles de las «Opciones del resumen» de sus SERVICIOS (una por línea) y se puede escribir texto libre (`clientes.resumen_opciones` + `clientes.solicitud_especial`). Va al contrato debajo de los servicios, junto con la descripción de cada servicio: las opciones como «Service details» y el texto como «Special requests».
- **Información importante para el equipo** (misma ficha, debajo del resumen, y en el formulario del cliente): notas internas sobre la pareja (`clientes.info_equipo`). **No va en el contrato**; va en el aviso del grupo. Las notas de un lead convertido en cliente van aquí, no a «solicitud especial».
- **Documentos firmados:** los contratos se crean con `autofirma: false`: cuando el cliente firma, la ficha muestra «Firmar y enviar»; TuGiroSuite pone la firma de Elegance y manda la versión final al cliente y a Elegance. Los PDF se abren dentro de la app (`components/VisorPdf.tsx`, pdf.js) con una X para cerrar.
- **Paquetes:** los del PDF «Elegance Photographie Pricing 2026», en su orden (`servicios.orden`). Los viejos están **archivados** (`servicios.archivado`): no salen en la lista ni en el selector (`archivado` en la galería), pero los clientes que ya los tienen los conservan con su precio. «Ver archivados» los muestra.
- **Días y horarios** (ficha de cliente, solo administrador): de 1 a 7 días (`clientes.jornadas`, `lib/jornadas.ts`, tipo en `lib/horario.ts`); cada día tiene **Fotografía** (fecha, inicio y fin) y, opcional, **Videografía** (`videoFecha`, `videoInicio`, `videoFin`; sin fecha se usa la de fotografía) para cuando foto y video empiezan en momentos distintos. La fecha de fotografía del día 1 es la fecha del evento. En el calendario sale un evento por día con su horario (y uno aparte si el video es otro día).
- **Horas extra de video** (Costo y pagos): horas (en medias horas) y precio por hora de cada cliente (`clientes.horas_extra_video`, `precio_hora_video`). Horas × precio se suma al subtotal en `clientes_totales` (`horas_video_monto`) y va al contrato como una línea más («Extra hours – Video»). El aviso del grupo muestra las horas, sin precio.
- **Wedding planner:** nombre y comisión en monto (`clientes.planner_nombre`, `planner_comision`); solo informativa: en Costo y pagos se ve «Neto para Elegance» (paquetes − comisión), sin cambiar lo que paga el cliente.
- **Varios correos del cliente** (Costo y pagos): botón «+» junto al email para agregar hasta 5 más (`clientes.emails_extra`); se mandan como `cc` en `/send` y en `/countersign` de TuGiroSuite para que reciban contrato, invoices y versión firmada.
- **Tareas:** lista agrupada ("Esta semana" / "Próximas" / "Hechas"), marcar como hecha con un toque, fecha límite en rojo si vence pronto.
- **Entrega:** tarjetas filtrables por status, con los cambios deseados destacados.
- **Leads:** tarjetas con los cuatro contactos como pasos (1º–4º) y quién hizo cada uno; acción para convertir un lead en cliente.
- **Contabilidad** (solo administrador): total pendiente arriba y una tarjeta por cliente con total, depósito, pendiente y fecha de balance.
- **Gastos** (solo administrador): lista con categoría, fecha, quién pagó y monto; botón destacado "Foto del ticket" que sube la imagen a Comprobante.
- **Archivos** (`components/SubirArchivo.tsx`, `components/Adjuntos.tsx`): cada archivo tiene una ✕ para borrarlo (`DELETE /api/adjuntos`, borra la fila y el archivo del bucket). En cualquier campo de adjuntos se suben fotos (también HEIC), PDF, Word, Excel, PowerPoint, texto y zip, varios a la vez; hasta 5 MB por archivo (límite de las funciones de Netlify). Las fotos se reducen a JPEG antes de subir.
- **Mejoras de la app** (Más, solo administrador): formulario MEJORAS de Tu Giro Digital (`components/MejorasTuGiro.tsx`, script `https://oficina-tugiro.netlify.app/mejoras-widget.js`); las solicitudes de cambios a la app llegan a la oficina de Tu Giro. El token va en `MEJORAS_TUGIRO_TOKEN`, nunca en el código.
- **Equipo** (solo administrador): personas, rol y número de eventos. La ficha oculta los enlaces inversos y el Telegram Chat ID (`ocultar` en la configuración de Equipo).

- **Inicio** (`/inicio`): "Lo que necesita decisión": entregas "En revisión" (visto bueno → "Aprobada"), gastos por encima de `DECISIONES.limiteGasto` (los aprueba un socio distinto de quien pagó), pagos vencidos (saldo de Contabilidad con fecha de balance pasada hace más de 7 días), clientes próximos sin team y fechas duplicadas. Más "Tus próximos eventos" y "Tus tareas".
- **Calendario** (`/calendario`): mes con eventos, leads, entregas, vencimientos de tareas y cobros de balance (admin); enlace `webcal://…/api/calendario/<token>.ics` personal para suscribirse.

Navegación móvil: barra inferior con Inicio, Clientes, Tareas, Entrega, Leads y "Más" (Calendario, Contabilidad, Gastos, Equipo y cualquier tabla nueva). En escritorio, barra lateral.

## Diseño (del prototipo aprobado)

- Marca en `MARCA` de `config/galerias.ts`: mientras no hay logo se muestra "Elegance Photographie" en texto; con logo, ponerlo en `public/marca/` y rellenar `MARCA.logo`. Iconos provisionales "EP" en `public/icons/`.
- Paleta provisional (la misma base neutra que Dreamcatcher, hasta tener el logo de Elegance): fondo `#F2F5F5`; tarjetas `#FFFFFF` con borde `#DDE4E5`; texto `#2B2F32`; texto secundario `#687175`.
- Acento pizarra `#4A565D` (botones principales); azul niebla del logo `#E4ECED`; barra lateral de escritorio `#2B3033`.
- Tipografía: Fraunces para títulos y nombres de clientes; Hanken Grotesk para el resto.
- Esquinas de 12–16 px, botones táctiles de al menos 44 px e inputs de 16 px (para que iOS no haga zoom).
- Chips de estado: Reservado `#E4ECF5`/`#274766`, Anticipo pagado `#FBEBD9`/`#7A3F0C`, En edición `#EFE6F3`/`#55336A`, Entregado `#E3EEDF`/`#2F5226`. Las opciones nuevas de un select toman un color por defecto.
- Referencia visual: el prototipo en el lienzo de diseño de Claude (versión móvil y escritorio).

## Plan de trabajo

1. Proyecto base: Next.js, PWA, despliegue en Vercel y variables de entorno.
2. Cliente de Airtable en el servidor: lectura del esquema, listado, detalle, creación y edición de registros, subida de adjuntos y caché.
3. Login con email, contraseña y código de invitación, y control por rol a partir de Equipo.
4. Motor genérico de galerías (lista, ficha y formulario por tipo de campo).
5. Diseño a medida de Clientes, Tareas, Entrega y Leads, en móvil primero.
6. Contabilidad, Gastos y Equipo.
7. Pruebas en iPhone y Android reales, instalación como app y ajustes.
8. Fase 2: automatizaciones con bot de Telegram, dentro de la propia app (ver "Automatizaciones").

## Automatizaciones

Viven en la app (`lib/automatizaciones.ts`, `lib/telegram.ts`) y sustituyen a los escenarios de Make "ELEGANCE APP 1/2" y "VIDEOS ELEGANCE 1/2". Las ejecutan tareas programadas de Netlify (`netlify/functions/auto-*.mjs`) que llaman a `/api/automatizaciones`; el bot (@Eleganceapp_bot) recibe mensajes y botones en `/api/telegram`. Parámetros en `AUTOMATIZACIONES` de `config/galerias.ts`.

- Nuevo cliente → aviso al grupo de administradores ("Eventos Elegance", `TELEGRAM_ADMIN_CHAT_ID`) con fecha (y horario; si el evento es de varios días, cada día con su fecha y horario: `lineasFecha` de `lib/jornadas.ts`), venue, servicios, team, solicitudes especiales, información importante para el equipo y estado, **sin precios** (el grupo lo ve todo el equipo). (Antes ELEGANCE APP 1.) Con videografía aparte, cada día lleva su línea 📸 Fotografía y 🎥 Videografía.
- «Enviar aviso al grupo» (ficha del cliente) → el mismo aviso con el encabezado **🔄🔄 ACTUALIZACIÓN INFO 🔄🔄**, para distinguirlo del aviso de cliente nuevo.
- Cliente que pasa a CONFIRMADO → aviso al mismo grupo, una sola vez (`Aviso confirmado`). (Antes ELEGANCE APP 2.)
- Video nuevo en VIDEOS → mensaje al grupo "VIDEOS ELEGANCE" (`TELEGRAM_VIDEOS_CHAT_ID`) con los cambios y el botón "✅ MARCAR COMO ENTREGADO"; al tocarlo, el video pasa a ENTREGADO y se avisa en el grupo. También funcionan los botones antiguos de Make (`entregado|rec…`). (Antes VIDEOS ELEGANCE 1 y 2.)
- Team members → invitación por Telegram con botón (o respuesta "confirmo"); se guarda en `Clientes.Confirmados`.
- Videos → aviso al responsable 7 días antes de la fecha de entrega.
- Sin recordatorios de contacto de leads: se quitaron a petición del cliente (no se mandan al grupo).
- Sin informe contable por Telegram: se quitó a petición del cliente (la contabilidad no se manda al grupo).
- La entrega automática a 9 semanas de Dreamcatcher está desactivada (`crearEntregaAuto: false`): en Elegance, VIDEOS son videos con cambios pedidos.
- Campos internos ocultos en la app: `CAMPOS_OCULTOS`.

Trabajar fase por fase, con una versión desplegada y probable en el móvil al final de cada una.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
