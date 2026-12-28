// Conexiones reales de las inscripciones a cursos (OT-2): almacén en Netlify
// Blobs, hoja "Inscritos" en Google Sheets (cuenta de servicio) y avisos por
// correo (Resend). La lógica de negocio vive en cursos-registro.js.
//
// Ningún secreto en el código: todo sale de variables de entorno de Netlify.
// Nada de datos personales en los registros (console.*): solo identificadores.
import { getStore } from '@netlify/blobs';
import { createHash, createSign } from 'node:crypto';
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { COLUMNAS } from './cursos-registro.js';
import { enviarConfirmacion } from './cursos-correos.js';

// ── Almacén ─────────────────────────────────────────────────────

export const STORE = 'cursos-inscripciones';
export const STORE_PRUEBAS = 'cursos-inscripciones-pruebas';

/**
 * Nombre del almacén según el contexto de Netlify (context.deploy.context).
 * Solo producción usa el almacén real; vistas previas, ramas y local usan el
 * de pruebas, para que un pago de prueba no consuma el consecutivo ni el cupo
 * reales. Ante un contexto desconocido se usa el de pruebas.
 */
export function nombreAlmacen(contexto) {
  return contexto === 'production' ? STORE : STORE_PRUEBAS;
}

/** Contexto de despliegue que Netlify pasa como segundo argumento. */
export const contextoDe = (context) => context?.deploy?.context;

// Las funciones de cursos usan el formato actual de Netlify Functions
// (`export default async (req) => Response`). En ese formato Netlify configura
// Blobs por sí solo (globalThis.netlifyBlobsContext), incluido el
// `uncachedEdgeURL` que exigen las lecturas con consistencia fuerte.
//
// NO usar aquí connectLambda(event) (formato clásico `handler`): el contexto
// que arma solo trae `url` y `token`, sin `uncachedEdgeURL`, y toda lectura
// fuerte falla con "has not been configured with a 'uncachedEdgeURL' property".
// cursos-servicios.test.mjs cubre ambos casos.

/** Almacén en Netlify Blobs con lectura fuerte y escrituras condicionales.
 *  `opciones.contexto` decide el almacén; `opciones.fetch` solo en pruebas. */
function almacenBlobs(opciones = {}) {
  const s = getStore({
    name: nombreAlmacen(opciones.contexto),
    consistency: 'strong',
    ...(opciones.fetch ? { fetch: opciones.fetch } : {})
  });
  return {
    async get(llave) {
      const r = await s.getWithMetadata(llave, { type: 'json' });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    async set(llave, valor) { await s.setJSON(llave, valor); },
    async setIfNew(llave, valor) { return (await s.setJSON(llave, valor, { onlyIfNew: true })).modified; },
    async setIfMatch(llave, valor, etag) { return (await s.setJSON(llave, valor, { onlyIfMatch: etag })).modified; },
    async delete(llave) { await s.delete(llave); },
    async list(prefijo) { return (await s.list({ prefix: prefijo })).blobs.map((b) => b.key); }
  };
}

/** Respaldo en archivos para `netlify dev` sin sitio enlazado. Solo desarrollo. */
function almacenArchivos() {
  const dir = join(tmpdir(), 'lgo-cursos-inscripciones');
  const ruta = (llave) => join(dir, encodeURIComponent(llave) + '.json');
  const etag = (txt) => createHash('sha1').update(txt).digest('hex');
  const leer = async (llave) => {
    try { const t = await readFile(ruta(llave), 'utf8'); return { data: JSON.parse(t), etag: etag(t) }; } catch { return null; }
  };
  const escribir = async (llave, valor) => { await mkdir(dir, { recursive: true }); await writeFile(ruta(llave), JSON.stringify(valor)); };
  return {
    get: leer,
    set: escribir,
    async setIfNew(llave, valor) { if (await leer(llave)) return false; await escribir(llave, valor); return true; },
    async setIfMatch(llave, valor, e) { const a = await leer(llave); if (!a || a.etag !== e) return false; await escribir(llave, valor); return true; },
    async delete(llave) { try { await unlink(ruta(llave)); } catch { /* ya no existe */ } },
    async list(prefijo) {
      try { return (await readdir(dir)).map((f) => decodeURIComponent(f.replace(/\.json$/, ''))).filter((k) => k.startsWith(prefijo)); } catch { return []; }
    }
  };
}

/** Almacén para una función: Blobs si el contexto existe; archivos en local.
 *  Las funciones pasan { contexto: contextoDe(context) }. */
export function almacen(opciones = {}) {
  try {
    const s = almacenBlobs(opciones);
    return conRespaldo(s);
  } catch (e) {
    if (/configured to use Netlify Blobs/i.test(String(e?.message || e))) return almacenArchivos();
    throw e;
  }
}

function conRespaldo(principal) {
  let actual = principal;
  const envolver = (fn) => async (...args) => {
    try { return await actual[fn](...args); } catch (e) {
      if (actual === principal && /configured to use Netlify Blobs/i.test(String(e?.message || e))) {
        console.warn('Netlify Blobs no disponible; almacén local de archivos (solo dev).');
        actual = almacenArchivos();
        return actual[fn](...args);
      }
      throw e;
    }
  };
  return Object.fromEntries(['get', 'set', 'setIfNew', 'setIfMatch', 'delete', 'list'].map((f) => [f, envolver(f)]));
}

// ── Google Sheets (cuenta de servicio) ──────────────────────────

const b64url = (x) => Buffer.from(x).toString('base64url');
let _token = null; // { valor, vence }

async function tokenGoogle() {
  if (_token && _token.vence > Date.now() + 60_000) return _token.valor;
  const correo = process.env.GOOGLE_SA_EMAIL;
  const llave = (process.env.GOOGLE_SA_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!correo || !llave) throw new Error('Faltan GOOGLE_SA_EMAIL o GOOGLE_SA_PRIVATE_KEY');
  const ahora = Math.floor(Date.now() / 1000);
  const encabezado = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const reclamos = b64url(JSON.stringify({
    iss: correo,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: ahora,
    exp: ahora + 3600
  }));
  const firma = createSign('RSA-SHA256').update(`${encabezado}.${reclamos}`).sign(llave, 'base64url');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${encabezado}.${reclamos}.${firma}`
    })
  });
  if (!r.ok) throw new Error(`Google token ${r.status}`);
  const j = await r.json();
  _token = { valor: j.access_token, vence: Date.now() + (j.expires_in || 3600) * 1000 };
  return _token.valor;
}

/** Pestaña de la hoja donde se registran los pagos (en vistas previas, la de pruebas). */
export const pestanaInscritos = () => process.env.CURSOS_SHEET_TAB || 'Inscritos';

/** Hoja "Inscritos": buscar un pago y agregar filas. */
export function hojaGoogle() {
  const id = process.env.CURSOS_SHEET_ID;
  const pestana = pestanaInscritos();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id || '')}/values/`;
  const rango = (r) => encodeURIComponent(`'${pestana.replace(/'/g, "''")}'!${r}`);
  const colPago = String.fromCharCode(65 + COLUMNAS.indexOf('Identificador del pago')); // I
  const ultima = String.fromCharCode(64 + COLUMNAS.length); // M

  async function llamar(url, opciones = {}) {
    if (!id) throw new Error('Falta CURSOS_SHEET_ID');
    const r = await fetch(url, {
      ...opciones,
      headers: { Authorization: `Bearer ${await tokenGoogle()}`, 'Content-Type': 'application/json', ...(opciones.headers || {}) }
    });
    if (!r.ok) throw new Error(`Google Sheets ${r.status}`);
    return r.json();
  }

  return {
    async existePago(pagoId) {
      const j = await llamar(`${base}${rango(`${colPago}2:${colPago}`)}?majorDimension=COLUMNS`);
      return (j.values?.[0] || []).some((v) => String(v) === String(pagoId));
    },
    async agregarFila(fila) {
      // RAW: el texto se guarda tal cual (sin interpretar fórmulas).
      await llamar(`${base}${rango(`A:${ultima}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
        method: 'POST',
        body: JSON.stringify({ values: [fila] })
      });
    }
  };
}

/** Pestaña "Registro de automatización" (OT-3): cada envío y cada error. */
export const pestanaRegistro = () => process.env.CURSOS_SHEET_REGISTRO_TAB || 'Registro de automatización';

/** Agrega una fila al registro de automatización. Sin datos personales:
 *  el destinatario es el identificador de inscripción. */
export function registroAutomatizacion() {
  return async (fila) => {
    const id = process.env.CURSOS_SHEET_ID;
    if (!id) throw new Error('Falta CURSOS_SHEET_ID');
    const rango = encodeURIComponent(`'${pestanaRegistro().replace(/'/g, "''")}'!A:I`);
    const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/${rango}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await tokenGoogle()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: [fila] })
    });
    if (!r.ok) throw new Error(`Google Sheets ${r.status}`);
  };
}

// ── Correo al alumno (OT-3) ─────────────────────────────────────

/**
 * Envío de correo al alumno por Resend. Remitente CURSOS_EMAIL_ALUMNO_FROM
 * (p. ej. "Grupo LGO · Cursos <cursos@send.lgo.mx>"; mismo dominio verificado que LEAD_EMAIL_FROM); las respuestas van a
 * CURSOS_EMAIL_REPLY_TO o, si no está, a contacto@lgo.mx.
 */
export function correoAlumno() {
  return async ({ para, asunto, texto }) => {
    const clave = process.env.RESEND_API_KEY;
    const de = process.env.CURSOS_EMAIL_ALUMNO_FROM;
    if (!clave || !de) throw new Error('Faltan variables de correo al alumno (RESEND_API_KEY, CURSOS_EMAIL_ALUMNO_FROM)');
    if (!para) throw new Error('Inscripción sin correo');
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: de,
        to: [para],
        reply_to: process.env.CURSOS_EMAIL_REPLY_TO || 'contacto@lgo.mx',
        subject: asunto,
        text: texto
      })
    });
    if (!r.ok) throw new Error(`Resend ${r.status}`);
  };
}

/** Nota del registro según el contexto: las vistas previas se marcan como prueba. */
export const notaContexto = (contexto) => (contexto === 'production' ? '' : `prueba (${contexto || 'local'})`);

/** Dependencias de los correos al alumno para una función. */
export function depsCorreos({ contexto, store } = {}) {
  return {
    store,
    correo: correoAlumno(),
    registro: registroAutomatizacion(),
    aviso: (asunto, texto) => enviarCorreo(asunto, texto),
    notas: notaContexto(contexto)
  };
}

// ── Avisos por correo ───────────────────────────────────────────

export async function enviarCorreo(asunto, texto) {
  const clave = process.env.RESEND_API_KEY;
  const para = process.env.LEAD_EMAIL_TO;
  const de = process.env.CURSOS_EMAIL_FROM || process.env.LEAD_EMAIL_FROM;
  if (!clave || !para || !de) throw new Error('Faltan variables de correo (RESEND_API_KEY, LEAD_EMAIL_TO, LEAD_EMAIL_FROM)');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: de, to: para.split(',').map((s) => s.trim()).filter(Boolean), subject: asunto, text: texto })
  });
  if (!r.ok) throw new Error(`Resend ${r.status}`);
}

const renglones = (pares) => pares.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}: ${v}`).join('\n');

function detalle({ curso, pago, inscripcion, estatus, consecutivo }) {
  return renglones([
    ['Curso', curso?.titulo],
    ['Edición', curso?.edicion?.clave],
    ['Estatus', estatus],
    ['Consecutivo', consecutivo],
    ['Nombre', inscripcion?.nombre],
    ['Correo', inscripcion?.correo],
    ['WhatsApp', inscripcion?.telefono],
    ['Negocio', inscripcion?.negocio],
    ['Requiere factura', inscripcion ? (inscripcion.factura === 'si' ? 'Sí' : 'No') : ''],
    ['Monto', pago ? `${pago.transaction_amount} ${pago.currency_id}` : ''],
    ['Identificador del pago', pago?.id],
    ['Identificador de inscripción', inscripcion?.id]
  ]);
}

/**
 * Hook de la OT-3: confirmación de lugar al inscrito. procesarPago lo llama a
 * lo más una vez por pago (bandera avisoAlumno). Si fallan sus intentos, se
 * avisa a contacto@lgo.mx y se reenvía a mano con curso-reenviar: una nueva
 * notificación del mismo pago no lo reintenta.
 */
export async function alAprobarInscripcion(info, opciones = {}) {
  return enviarConfirmacion(depsCorreos(opciones), info);
}

export function avisosCorreo(opciones = {}) {
  return {
    pagoAprobado: (info) => enviarCorreo(
      `Inscripción pagada · ${info.curso.edicion.clave} · #${info.consecutivo}`,
      `Mercado Pago confirmó un pago aprobado. La fila ya está en la hoja "${pestanaInscritos()}".\n\n${detalle(info)}`
    ),
    cupoLleno: (info) => enviarCorreo(
      `Cupo completo · ${info.curso.edicion.clave}`,
      `Se alcanzó el cupo interno de ${info.curso.edicion.cupo} pagos aprobados. La inscripción en línea quedó cerrada y se solicitó publicar de nuevo el sitio.\n\n${detalle(info)}`
    ),
    revisar: (info) => enviarCorreo(
      `Revisar pago · ${info.curso?.edicion?.clave || ''} · ${info.motivo}`,
      `Mercado Pago confirmó un pago que requiere revisión manual (${info.motivo}). No se hizo ningún reembolso automático.\n\n${detalle(info)}`
    ),
    alumno: (info) => alAprobarInscripcion(info, opciones),
    publicar: () => publicarSitio()
  };
}

/** Dispara una nueva publicación del sitio (build hook de Netlify). */
export async function publicarSitio() {
  const url = process.env.CURSOS_BUILD_HOOK_URL;
  if (!url) { console.warn('cursos: falta CURSOS_BUILD_HOOK_URL; no se republicó el sitio'); return false; }
  const r = await fetch(url, { method: 'POST', body: '{}' });
  if (!r.ok) throw new Error(`Build hook ${r.status}`);
  return true;
}

/** Cabeceras de un Request como objeto con llaves en minúsculas. */
export function cabeceras(req) {
  return Object.fromEntries(req.headers.entries());
}

/** URL base pública: el host del request (vista previa o producción), igual que /contratos. */
export function baseUrl(req) {
  const h = cabeceras(req);
  const host = h['x-forwarded-host'] || h.host;
  if (host) {
    const proto = host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https';
    return `${proto}://${host}`;
  }
  return new URL(req.url).origin;
}
