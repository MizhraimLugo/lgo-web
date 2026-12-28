# Netlify Functions

Endpoints serverless del sitio: el autoservicio de `/contratos` y la captura de
leads de `/pensiones/amparo-modalidad-40`. El sitio sigue **estático (SSG)**;
estas funciones corren aparte y se sirven en `/.netlify/functions/<nombre>`.

## Funciones

| Función | Estado | Qué hace | Variables |
|---|---|---|---|
| `health` | ✅ | Health check | — |
| `registrar-lead` | ✅ | Lead a ClickUp ("LGO Abogados") + correo a contacto@lgo.mx | `CLICKUP_API_TOKEN`, `CLICKUP_LIST_ID`, `LEAD_EMAIL_TO`, `LEAD_EMAIL_FROM`, `RESEND_API_KEY` |
| `chat` | ✅ | Asistente con Claude: recomienda el documento y lo **llena conversando** (tool use) | `ANTHROPIC_API_KEY` |
| `mp-crear-preferencia` | ✅ | Crea la preferencia de Checkout Pro (precio del catálogo server-side) | `MP_ACCESS_TOKEN`, `MP_ENV` |
| `mp-webhook` | ✅ | Notificación de pago: valida firma, verifica el pago y emite el token | `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` |
| `mp-estado` | ✅ | El frontend consulta si el pago está aprobado y obtiene el token | `MP_ACCESS_TOKEN` |
| `registrar-documento` | ✅ (interino) | Tras pago verificado, envía el documento al despacho (ClickUp + correo) | ClickUp + Resend |
| `generar` | ⬜ Paso 5 | Genera el .docx con docxtemplater (re-verifica el token) | — |
| `curso-inscripcion` | ✅ | Formulario de inscripción a un curso → inscripción pendiente + preferencia de Checkout Pro (precio de `src/data/cursos/`) | `MP_ACCESS_TOKEN` |
| `curso-webhook` | ✅ | **Único alta de inscritos**: firma validada + pago consultado → una fila en la hoja "Inscritos" + aviso a contacto@lgo.mx | `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `GOOGLE_SA_*`, `CURSOS_SHEET_*`, Resend, `CURSOS_BUILD_HOOK_URL` |
| `curso-disponibilidad` | ✅ | ¿Sigue abierta la inscripción? (cierre por fecha o cupo interno, sin revelar el cupo) | — |
| `curso-estado` | ✅ | ¿Está pagada esta inscripción? Para medir la compra en la página de pago aprobado; sin datos del alumno | — |
| `curso-limpieza` | ✅ programada (diaria) | Borra inscripciones pendientes de más de 30 días | — |
| `curso-cierre-publicar` | ✅ programada (00:10 CDMX) | Republica el sitio una vez al pasar el cierre de una edición | `CURSOS_BUILD_HOOK_URL` |
| `curso-recordatorios` | ✅ programada (cada hora) | Recordatorios previos a la sesión (OT-3) a los inscritos pagados, una vez cada uno | Resend, `CURSOS_EMAIL_ALUMNO_FROM`, `CURSOS_ENLACE_SESION`, `GOOGLE_SA_*`, `CURSOS_SHEET_ID` |
| `curso-reenviar` | ✅ | Reenvío manual de la confirmación (o de un recordatorio, para probar plantillas) a una inscripción pagada | `CURSOS_ADMIN_TOKEN` + las de `curso-recordatorios` |
| `m40-lead` | ✅ | Lead de la autoevaluación de Modalidad 40 → tarea en la lista "Amparo M40" | `CLICKUP_API_TOKEN`, `CLICKUP_M40_LIST_ID` |

> `m40-lead` usa su **propia** lista (`CLICKUP_M40_LIST_ID`): `CLICKUP_LIST_ID`
> ya apunta a la lista de `/contratos`. Si la lista aún no tiene la etiqueta de
> clasificación o el estatus `Lead`, la función reintenta el alta sin ellos y lo
> anota en la descripción — un lead nunca se pierde por una lista a medio
> configurar. Sus constantes de fecha y clasificación están atadas a
> `src/data/amparo-m40.ts` por `src/data/amparo-m40.test.ts`.

## Flujo de pago (Checkout Pro)

```
chat llena el documento → "Pagar y generar"
  → mp-crear-preferencia (guarda la orden en Blobs, precio del catálogo)
  → Checkout Pro (init_point) — la pantalla de cobro la hospeda Mercado Pago
  → vuelve por back_url a /contratos/?orden=<id>
  → mp-estado verifica el pago (directo contra MP) y devuelve el token
  → registrar-documento (token válido → entrega; marca la orden consumida)
mp-webhook hace lo mismo de forma asíncrona (respaldo idempotente).
```

El **estado de las órdenes** vive en **Netlify Blobs** (`contratos-ordenes`):
`pending → paid` (con token de un solo uso) `→ consumed`.

## Cursos: inscripción y cobro (OT-2)

```
/cursos/<slug>/ → "Quiero mi lugar" → /cursos/<slug>/inscripcion/ (formulario)
  → curso-inscripcion: valida, revisa cierre y cupo, guarda la inscripción
    "pendiente" en Blobs (cursos-inscripciones) y crea la preferencia
  → Checkout Pro (tarjeta de crédito o débito y saldo de Mercado Pago, un solo pago)
  → regreso a /cursos/<slug>/inscripcion/{aprobado,pendiente,rechazado}/ (solo informa)
curso-webhook (notificación de Mercado Pago) → el ÚNICO que registra:
  firma válida → pago consultado en la API → aprobado y monto del curso
  → consecutivo (orden de confirmación) → fila en "Inscritos" → aviso interno
```

- **Una fila por pago**, aunque la notificación llegue repetida o simultánea:
  el pago se reclama con escritura condicional en Blobs y antes de escribir se
  busca su identificador en la columna I de la hoja.
- **Cierre**: fin del día `cierreInscripcionesISO` (hora del centro de México)
  y cupo interno `edicion.cupo` de pagos aprobados. Al llegar al cupo se avisa
  a contacto@lgo.mx y se republica el sitio (build hook). Mientras tanto, la
  página consulta `curso-disponibilidad` y oculta los botones.
- **Pagos aprobados fuera de cierre o de cupo**: fila con estatus
  `Revisar: fuera de cierre` / `Revisar: fuera de cupo` (o `Revisar: pago
  duplicado`), sin consecutivo, y aviso. Nunca se reembolsa en automático.
- Si la hoja falla, el webhook responde 500 y Mercado Pago reintenta.
- Correo al alumno (OT-3): `alAprobarInscripcion` en
  `netlify/lib/cursos-servicios.js` envía la confirmación de lugar. Ver
  "Cursos: correos al alumno (OT-3)".
- **Almacén por contexto:** producción usa `cursos-inscripciones`; vistas
  previas, ramas y local usan `cursos-inscripciones-pruebas` (según
  `context.deploy.context`). Así un pago de prueba no consume el consecutivo
  ni el cupo reales. La hoja se separa con `CURSOS_SHEET_TAB` por contexto en
  Netlify (p. ej. "Inscritos (pruebas)" en Deploy Previews). Los registros de
  `curso-inscripcion` y `curso-webhook` dicen qué almacén usaron.
- Las funciones `curso-*` usan el **formato actual** de Netlify Functions
  (`export default async (req) => Response`), no el clásico `handler`: así
  Netlify configura Blobs con `uncachedEdgeURL`, que exigen las lecturas con
  consistencia fuerte. Con `handler` + `connectLambda(event)` esas lecturas
  fallan. Las funciones de /contratos siguen con `handler`.
- Lógica en `netlify/lib/cursos-registro.js`; pruebas:
  `node --test netlify/lib/cursos-registro.test.mjs netlify/lib/cursos-servicios.test.mjs`.
- **Medición (pixel de Meta)**: la página de pago aprobado pregunta a
  `curso-estado` antes de mandar `Purchase`; el identificador del evento nace
  con la inscripción y se entrega hasta 24 h después del pago. Los estatus
  "Revisar" no cuentan. Pruebas en navegador: `npm run test:navegador`.
- Los datos de inscritos no se escriben en los registros de las funciones:
  solo identificadores.

## Probar en local

1. Copia `.env.example` → `.env` y rellena las claves (Mercado Pago en **TEST**).
2. `netlify dev` (Astro en :4321 + funciones en :8888 + Blobs local).
3. `GET http://localhost:8888/.netlify/functions/health` → `{ ok: true }`.

> ⚠️ **El webhook no llega a `localhost`.** Mercado Pago no puede alcanzar
> `localhost:8888`, así que en local el desbloqueo lo cubre `mp-estado`
> (verifica el pago directo). Para probar el webhook en sí: usa el **simulador
> de webhooks** de MP o un túnel (ngrok). El webhook es el respaldo asíncrono.

## Pasar a PRODUCCIÓN (Mercado Pago)

- Cambia a credenciales **LIVE**: `MP_ACCESS_TOKEN` y `MP_PUBLIC_KEY` de
  producción, y `MP_ENV=production`.
- Genera un `MP_WEBHOOK_SECRET` para la app de producción (Tus integraciones →
  Webhooks) y configúralo.
- Las variables se ponen en Netlify (Site settings → Environment variables).
  Nunca en el repo ni en el frontend.

## Notas

- Secretos solo en variables de entorno (`MP_ACCESS_TOKEN`, `ANTHROPIC_API_KEY`,
  etc.). El frontend nunca recibe precios ni secretos: solo `contrato_id`.
- El pago se verifica **siempre server-side** antes de entregar el documento.
- Dependencias: `mercadopago` (SDK oficial) y `@netlify/blobs`. Las demás
  funciones usan `fetch` nativo.


## Cursos: correos al alumno (OT-3)

Lógica en `netlify/lib/cursos-correos.js` (sin red; pruebas en
`cursos-correos.test.mjs`). Textos: OT-3 v1.3, sin emojis, firma institucional.

- **Confirmación de lugar**: la dispara `curso-webhook` una sola vez por pago
  aprobado (bandera `avisoAlumno`). Lleva el bono si el consecutivo está dentro
  de `edicion.bono.limite` y la petición de constancia si pidió factura. Hasta
  3 intentos; si fallan, aviso a contacto@lgo.mx y se reenvía a mano (ver
  "Reenvío manual"). Otra notificación del mismo pago no lo reintenta.
- **Recordatorios**: `edicion.recordatorios` en `src/data/cursos/<curso>.ts`.
  `curso-recordatorios` corre cada hora; cada inscrito pagado recibe cada uno
  una vez (reclamo con escritura condicional sobre su inscripción). Quien se
  inscribe después de la hora de un recordatorio no lo recibe. El de una hora
  antes necesita `CURSOS_ENLACE_SESION`; si falta, no sale y se avisa una vez.
  Las funciones programadas solo corren en producción.
- **Registro**: cada envío y cada error en la pestaña
  `CURSOS_SHEET_REGISTRO_TAB` (por omisión "Registro de automatización"), con
  el identificador de inscripción, nunca el correo. Fuera de producción, la
  columna Notas dice "prueba".
- **Reenvío manual**:
  `curl -X POST https://lgo.mx/.netlify/functions/curso-reenviar -H "Authorization: Bearer $CURSOS_ADMIN_TOKEN" -d '{"inscripcion":"<columna L>"}'`.
  Con `"plantilla": "tres-dias" | "un-dia" | "una-hora"` manda ese recordatorio
  (para probar plantillas en una vista previa) sin tocar las banderas.
- **Calendario en un toque**: `/cursos/<slug>/calendario/` (Google Calendar,
  Apple con el `.ics`, Outlook). Es el enlace de los correos y del WhatsApp.

Variables nuevas: `CURSOS_EMAIL_ALUMNO_FROM` (p. ej.
`Grupo LGO · Cursos <cursos@send.lgo.mx>`: el dominio debe ser el verificado en Resend, el mismo de `LEAD_EMAIL_FROM`),
`CURSOS_EMAIL_REPLY_TO` (opcional; por omisión contacto@lgo.mx),
`CURSOS_ADMIN_TOKEN` (16 caracteres o más), `CURSOS_ENLACE_SESION` (antes del
día de la sesión) y, opcional, `CURSOS_SHEET_REGISTRO_TAB`.
