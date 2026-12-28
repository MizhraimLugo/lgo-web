// Pruebas de cómo se inicializa Netlify Blobs en las funciones de cursos.
// node --test netlify/lib/cursos-servicios.test.mjs
//
// Error que cubren (vista previa del PR 15): con el formato clásico `handler`
// + connectLambda(event), el contexto de Blobs no trae `uncachedEdgeURL` y
// toda lectura con consistencia fuerte falla. Las funciones de cursos usan el
// formato actual (Request → Response), donde Netlify deja el contexto completo
// en globalThis.netlifyBlobsContext.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { connectLambda } from '@netlify/blobs';
import { almacen, nombreAlmacen, STORE, STORE_PRUEBAS, avisosCorreo } from './cursos-servicios.js';

const FUNCIONES = ['curso-inscripcion', 'curso-webhook', 'curso-disponibilidad', 'curso-limpieza', 'curso-cierre-publicar', 'curso-recordatorios', 'curso-reenviar'];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64');

/** Contexto como lo deja Netlify en el formato actual de funciones. */
const CONTEXTO_ACTUAL = {
  siteID: 'sitio-prueba',
  token: 'token-prueba',
  edgeURL: 'https://edge.ejemplo.invalid',
  uncachedEdgeURL: 'https://uncached.ejemplo.invalid'
};

/** Evento como lo recibe una función clásica (`handler`). */
const EVENTO_CLASICO = {
  blobs: b64({ url: 'https://edge.ejemplo.invalid', token: 'token-prueba' }),
  headers: { 'x-nf-site-id': 'sitio-prueba', 'x-nf-deploy-id': 'deploy-prueba' }
};

const fetchOriginal = globalThis.fetch;
afterEach(() => {
  delete globalThis.netlifyBlobsContext;
  delete process.env.NETLIFY_BLOBS_CONTEXT;
  globalThis.fetch = fetchOriginal;
});

/** fetch falso: anota las URL y responde 404 (llave inexistente). */
function fetchFalso() {
  const urls = [];
  const fn = async (url) => { urls.push(String(url)); return new Response(null, { status: 404 }); };
  return { urls, fn };
}

test('formato actual: la lectura fuerte va al uncachedEdgeURL del almacén de cursos', async () => {
  globalThis.netlifyBlobsContext = b64(CONTEXTO_ACTUAL);
  const f = fetchFalso();
  const store = almacen({ contexto: 'production', fetch: f.fn });
  assert.equal(await store.get('contador/CUR-DED-2027-01'), null);
  assert.equal(f.urls.length, 1);
  assert.ok(f.urls[0].startsWith(`${CONTEXTO_ACTUAL.uncachedEdgeURL}/sitio-prueba/site:${STORE}/`), f.urls[0]);
});

test('almacén por contexto: solo producción usa el real', async () => {
  assert.equal(nombreAlmacen('production'), 'cursos-inscripciones');
  for (const c of ['deploy-preview', 'branch-deploy', 'dev', undefined, '']) {
    assert.equal(nombreAlmacen(c), 'cursos-inscripciones-pruebas', String(c));
  }
  globalThis.netlifyBlobsContext = b64(CONTEXTO_ACTUAL);
  const f = fetchFalso();
  await almacen({ contexto: 'deploy-preview', fetch: f.fn }).get('contador/CUR-DED-2027-01');
  assert.ok(f.urls[0].includes(`/site:${STORE_PRUEBAS}/`), f.urls[0]);
});

test('formato clásico con connectLambda: reproduce el error de la vista previa', async () => {
  connectLambda(EVENTO_CLASICO);
  const f = fetchFalso();
  const store = almacen({ fetch: f.fn });
  await assert.rejects(() => store.get('contador/CUR-DED-2027-01'), /uncachedEdgeURL/);
  assert.equal(f.urls.length, 0);
});

test('las funciones de cursos usan el formato actual y no connectLambda', () => {
  for (const nombre of FUNCIONES) {
    const codigo = readFileSync(new URL(`../functions/${nombre}.js`, import.meta.url), 'utf8');
    assert.match(codigo, /^export default async/m, `${nombre}: falta export default`);
    assert.doesNotMatch(codigo, /export const handler/, `${nombre}: sigue con handler clásico`);
    assert.doesNotMatch(codigo, /connectLambda|conectarBlobs/, `${nombre}: no debe usar connectLambda`);
    assert.match(codigo, /export default async \(\w+, context\)/, `${nombre}: debe recibir context`);
    assert.match(codigo, /almacen\(\{ contexto: contextoDe\(context\) \}\)/, `${nombre}: debe elegir almacén por contexto`);
  }
  const servicios = readFileSync(new URL('./cursos-servicios.js', import.meta.url), 'utf8');
  assert.doesNotMatch(servicios, /import\s*\{[^}]*connectLambda/, 'cursos-servicios no debe importar connectLambda');
});

test('curso-disponibilidad responde con lectura fuerte en el formato actual', async () => {
  const { default: disponibilidad } = await import('../functions/curso-disponibilidad.js');
  const pedir = () => disponibilidad(
    new Request('https://ejemplo.invalid/.netlify/functions/curso-disponibilidad?curso=deducciones'),
    { deploy: { context: 'deploy-preview' } }
  );

  // Formato actual: lee el contador (no existe → 0) sin error.
  globalThis.netlifyBlobsContext = b64(CONTEXTO_ACTUAL);
  const f = fetchFalso();
  globalThis.fetch = f.fn;
  const r = await pedir();
  assert.equal(r.status, 200);
  const cuerpo = await r.json();
  assert.equal(cuerpo.verificado, undefined, 'no debió caer en el respaldo por error');
  assert.ok(f.urls.some((u) => u.startsWith(CONTEXTO_ACTUAL.uncachedEdgeURL)), f.urls.join(', '));
  assert.ok(f.urls.every((u) => u.includes(`/site:${STORE_PRUEBAS}/`)), 'la vista previa no debe tocar el almacén real');
});

test('el aviso de pago aprobado nombra la pestaña configurada (la de pruebas en vistas previas)', async () => {
  const antes = { ...process.env };
  const fetchAntes = globalThis.fetch;
  let enviado;
  Object.assign(process.env, {
    CURSOS_SHEET_TAB: 'Inscritos (pruebas)',
    RESEND_API_KEY: 'x', LEAD_EMAIL_TO: 'a@example.com', LEAD_EMAIL_FROM: 'b@example.com'
  });
  globalThis.fetch = async (_url, op) => { enviado = JSON.parse(op.body); return new Response('{}'); };
  try {
    await avisosCorreo().pagoAprobado({ curso: { titulo: 'C', edicion: { clave: 'E-1' } }, consecutivo: 1 });
    assert.match(enviado.text, /hoja "Inscritos \(pruebas\)"/);
    delete process.env.CURSOS_SHEET_TAB;
    await avisosCorreo().pagoAprobado({ curso: { titulo: 'C', edicion: { clave: 'E-1' } }, consecutivo: 1 });
    assert.match(enviado.text, /hoja "Inscritos"\./);
  } finally {
    globalThis.fetch = fetchAntes;
    for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
    Object.assign(process.env, antes);
  }
});
