// ════════════════════════════════════════════════════════════════
//  PRUEBAS EN NAVEGADOR — eventos de Meta en el curso con cobro
// ════════════════════════════════════════════════════════════════
//
// Compila el sitio con dos píxeles FICTICIOS, lo sirve en local y lo recorre
// con el Chrome instalado. Nada sale a Meta ni a Mercado Pago:
//   · los envíos a facebook.com se interceptan y se cuentan;
//   · fbevents.js se sustituye por uno mínimo (con FBEVENTOS=real se descarga
//     el de Meta; sus envíos se siguen interceptando);
//   · las funciones responden con la lógica real de netlify/lib/
//     cursos-registro.js sobre un almacén, una hoja y avisos en memoria.
// Los pagos de prueba de punta a punta se hacen aparte, en la vista previa.
//
//   npm run test:navegador            (SIN_COMPILAR=1 reutiliza dist/)
//   CHROME=<ruta al ejecutable>       si Chrome no está en su lugar habitual

import { chromium } from 'playwright-core';
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import { crearInscripcion, estadoCompra, leerReferencia, procesarPago, referenciaExterna, validarFormulario } from '../netlify/lib/cursos-registro.js';
import { CONSENT_KEY, CONSENT_VERSION } from '../src/data/analytics.ts';
import { ESPERAS_MS } from '../src/data/meta-compra.ts';
import { deducciones as curso } from '../src/data/cursos/deducciones.ts';

const REAL = '100000000000001';
const PRUEBAS = '100000000000002';
const NOMBRE = curso.tituloCorto;
const VALOR = String(curso.precio.monto);
const MONEDA = curso.precio.moneda;
const RUTA = `/cursos/${curso.slug}/`;

if (!process.env.SIN_COMPILAR) {
  execSync('npm run build', {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, PUBLIC_META_PIXEL_ID: REAL, PUBLIC_META_PIXEL_ID_PRUEBAS: PRUEBAS }
  });
}

// ── Servidor en memoria ─────────────────────────────────────────

function nuevoServicio() {
  const m = new Map();
  let n = 0;
  const poner = (k, d) => { m.set(k, { data: structuredClone(d), etag: String(++n) }); return true; };
  const store = {
    get: async (k) => (m.has(k) ? structuredClone(m.get(k)) : null),
    set: async (k, d) => { poner(k, d); },
    setIfNew: async (k, d) => !m.has(k) && poner(k, d),
    setIfMatch: async (k, d, e) => m.get(k)?.etag === e && poner(k, d),
    list: async (p) => [...m.keys()].filter((k) => k.startsWith(p))
  };
  const filas = [];
  const hoja = { existePago: async (id) => filas.some((f) => f[8] === id), agregarFila: async (f) => { filas.push(f); } };
  const nada = async () => {};
  const avisos = { pagoAprobado: nada, cupoLleno: nada, revisar: nada, alumno: nada, publicar: nada };
  return {
    store, filas, inscripciones: 0, consultas: 0, ordenes: [],
    /** Notificación de Mercado Pago, ya validada. */
    notificar: (referencia, status = 'approved', id = 900001) => procesarPago({ store, hoja, avisos }, {
      curso,
      pago: {
        id, status, external_reference: referencia, transaction_amount: curso.precio.monto,
        currency_id: MONEDA, date_approved: new Date().toISOString(), payment_type_id: 'credit_card'
      }
    })
  };
}
const servicios = new Map(); // un servicio por prueba, según su cookie

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const dist = path.resolve('dist');

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const s = servicios.get(/prueba=([\w-]+)/.exec(req.headers.cookie || '')?.[1]);
  const json = (status, o) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  let crudo = '';
  for await (const t of req) crudo += t;

  switch (url.pathname) {
    case '/pago': res.writeHead(200, { 'content-type': 'text/html' }); return res.end('Mercado Pago simulado');
    case '/.netlify/functions/curso-disponibilidad': return json(200, { abierto: true });
    case '/.netlify/functions/curso-inscripcion': {
      const v = validarFormulario(JSON.parse(crudo));
      if (!v.ok) return json(422, { error: 'datos', campos: v.campos });
      const i = await crearInscripcion(s.store, curso, v.datos, { id: randomUUID(), evento: randomUUID() });
      s.inscripciones++;
      s.referencia = referenciaExterna(curso.edicion.clave, i.id);
      return json(200, { init_point: `http://127.0.0.1:${puerto}/pago` });
    }
    case '/.netlify/functions/curso-estado': {
      s.consultas++;
      const ref = leerReferencia(JSON.parse(crudo).referencia);
      return json(200, ref ? await estadoCompra(s.store, curso, ref.inscripcionId) : { aprobada: false });
    }
    case '/.netlify/functions/mp-estado': s.ordenes.push(JSON.parse(crudo)); return json(200, { pagado: false });
  }
  try {
    const f = path.join(dist, decodeURIComponent(url.pathname), url.pathname.endsWith('/') ? 'index.html' : '');
    const cuerpo = await readFile(f);
    res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' });
    res.end(cuerpo);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => servidor.listen(0, ok));
const puerto = servidor.address().port;
const SITIO = `http://localhost:${puerto}`;

// ── Navegador ───────────────────────────────────────────────────

// Meta queda además sin salida de red: un envío no interceptado falla.
const navegador = await chromium.launch({
  headless: true,
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: [`--host-resolver-rules=MAP lgo.mx 127.0.0.1, MAP *.facebook.com 127.0.0.1:9, MAP facebook.com 127.0.0.1:9`]
});

/** Lo mínimo de fbevents.js: vacía la cola y manda cada evento con la dirección completa. */
const FBEVENTS = `(() => {
  let id, permiso = true; const f = window.fbq;
  f.callMethod = (que, nombre, datos, opc) => {
    if (que === 'init') id = nombre;
    if (que === 'consent') permiso = nombre === 'grant';
    if (que !== 'track' || !permiso) return;
    const q = new URLSearchParams({ id, ev: nombre, dl: location.href, rl: document.referrer });
    for (const [k, v] of Object.entries(datos || {})) q.set('cd[' + k + ']', v);
    if (opc?.eventID) q.set('eid', opc.eventID);
    fetch('https://www.facebook.com/tr/?' + q, { mode: 'no-cors', keepalive: true }).catch(() => {});
  };
  while (f.queue.length) f.callMethod(...f.queue.shift());
})();`;

async function visita({ acepta = true, meta = 'normal' } = {}) {
  const id = randomUUID();
  const s = nuevoServicio();
  servicios.set(id, s);
  const ctx = await navegador.newContext({ locale: 'es-MX' });
  await ctx.addCookies(['localhost', 'lgo.mx'].map((domain) => ({ name: 'prueba', value: id, domain, path: '/' })));
  const eventos = [];
  await ctx.route(/facebook\.com\//, async (r) => {
    const q = new URLSearchParams(`${new URL(r.request().url()).search}&${r.request().postData() || ''}`);
    if (q.get('ev')) {
      eventos.push({
        ev: q.get('ev'), pixel: q.get('id'), dl: q.get('dl'), rl: q.get('rl') || '', eid: q.get('eid'),
        nombre: q.get('cd[content_name]'), valor: q.get('cd[value]'), moneda: q.get('cd[currency]')
      });
    }
    await r.fulfill({ status: 200, body: '' });
  });
  if (meta === 'bloqueado') await ctx.route(/connect\.facebook\.net/, (r) => r.abort());
  else if (meta === 'colgado') await ctx.route(/connect\.facebook\.net/, () => {});
  else if (process.env.FBEVENTOS !== 'real') {
    await ctx.route(/connect\.facebook\.net/, (r) => r.fulfill({ contentType: 'text/javascript', body: FBEVENTS }));
  }
  await ctx.route(/wa\.me|whatsapp\.com/, (r) => r.fulfill({ status: 200, body: 'WhatsApp' }));
  // Los reintentos (un minuto en total) corren cien veces más rápido.
  await ctx.addInitScript((esperas) => {
    const original = window.setTimeout;
    window.setTimeout = (f, ms, ...a) => original(f, esperas.includes(ms) ? ms / 100 : ms, ...a);
  }, ESPERAS_MS.filter(Boolean));
  if (acepta) {
    await ctx.addInitScript(([k, version]) => {
      if (!localStorage.getItem(k)) {
        localStorage.setItem(k, JSON.stringify({ version, analiticas: false, publicitarias: true, fecha: new Date().toISOString() }));
      }
    }, [CONSENT_KEY, CONSENT_VERSION]);
  }
  const p = await ctx.newPage();
  const cuenta = (ev) => eventos.filter((e) => e.ev === ev).length;
  return {
    s, ctx, p, eventos, cuenta,
    ultimo: (ev) => eventos.findLast((e) => e.ev === ev),
    async ir(ruta, sitio = SITIO) { await p.goto(sitio + ruta); await p.waitForTimeout(1200); },
    async llega(ev, n = 1) {
      for (let i = 0; i < 80 && cuenta(ev) < n; i++) await p.waitForTimeout(50);
      await p.waitForTimeout(400); // margen para ver si sale uno de más
      assert.equal(cuenta(ev), n, `${ev}: se esperaban ${n}, salieron ${cuenta(ev)}`);
    },
    async sinMas(n) { // agota los reintentos
      for (let i = 0; i < 100 && s.consultas < n; i++) await p.waitForTimeout(50);
      await p.waitForTimeout(400);
      assert.equal(s.consultas, n, 'consultas a curso-estado');
    },
    async llenar() {
      await p.fill('[name=nombre]', 'Persona de prueba');
      await p.fill('[name=correo]', 'prueba@example.com');
      await p.fill('[name=telefono]', '3300000000');
      await p.check('[name=factura][value=no]');
      await p.check('[data-inscripcion] input[type=checkbox][required]');
    },
    async pagar() {
      await this.ir(`${RUTA}inscripcion/`);
      await this.llenar();
      await p.click('[data-enviar]');
      await p.waitForURL('**/pago');
    }
  };
}

const regreso = (ref, extra = 'status=approved&collection_status=approved') =>
  `${RUTA}inscripcion/aprobado/?collection_id=900001&${extra}&payment_id=900001&external_reference=${encodeURIComponent(ref)}&utm_source=meta&fbclid=abc`;
const TODAS = ESPERAS_MS.length;
const total = (e) => [e.nombre, e.valor, e.moneda];
const COMPLETO = [NOMBRE, VALOR, MONEDA];

// ── Casos ───────────────────────────────────────────────────────

const casos = {
  '1. Sin aceptar cookies no sale ningún evento': async () => {
    const v = await visita({ acepta: false });
    await v.pagar();
    await v.s.notificar(v.s.referencia);
    await v.ir(regreso(v.s.referencia));
    await v.ir(RUTA);
    assert.deepEqual(v.eventos, []);
    assert.equal(v.s.consultas, 0);
  },
  '2. Al aceptar en la página del curso: un PageView y un ViewContent': async () => {
    const v = await visita({ acepta: false });
    await v.ir(`${RUTA}?utm_source=meta&fbclid=abc`);
    await v.p.click('[data-cookie-todas]');
    await v.llega('ViewContent');
    await v.llega('PageView');
    assert.deepEqual(total(v.ultimo('ViewContent')), COMPLETO);
    assert.match(v.ultimo('ViewContent').dl, /utm_source=meta&fbclid=abc/);
    assert.equal(v.ultimo('ViewContent').pixel, PRUEBAS);
    assert.equal(v.eventos.length, 2);
  },
  '3. Abrir el formulario no manda InitiateCheckout ni Purchase': async () => {
    const v = await visita();
    await v.ir(`${RUTA}inscripcion/`);
    assert.deepEqual(v.eventos.map((e) => e.ev), ['PageView']);
  },
  '4. InitiateCheckout: con errores, ninguno; con datos válidos, uno': async () => {
    const v = await visita();
    await v.ir(`${RUTA}inscripcion/`);
    await v.p.click('[data-enviar]'); // lo detiene el navegador
    await v.llenar();
    await v.p.fill('[name=telefono]', '123');
    await v.p.$eval('[data-inscripcion]', (f) => { f.reportValidity = () => true; f.noValidate = true; });
    await v.p.click('[data-enviar]'); // lo rechaza el servidor
    await v.p.waitForSelector('[name=telefono][aria-invalid]');
    assert.equal(v.cuenta('InitiateCheckout'), 0);
    await v.p.fill('[name=telefono]', '3300000000');
    await v.p.click('[data-enviar]');
    await v.p.waitForURL('**/pago');
    await v.llega('InitiateCheckout');
    assert.deepEqual(total(v.ultimo('InitiateCheckout')), COMPLETO);
    assert.equal(v.cuenta('Purchase'), 0);
  },
  '5. Pago aprobado: un Purchase con su identificador y dirección limpia': async () => {
    const v = await visita();
    await v.pagar();
    await v.s.notificar(v.s.referencia);
    await v.ir(regreso(v.s.referencia));
    await v.llega('Purchase');
    const e = v.ultimo('Purchase');
    assert.deepEqual(total(e), COMPLETO);
    assert.match(e.eid, /^[0-9a-f-]{36}$/);
    assert.ok(!v.s.referencia.includes(e.eid));
    await v.ir(`${RUTA}inscripcion/`);
    for (const x of v.eventos) assert.doesNotMatch(x.dl + x.rl, /payment|collection|external|status|900001/);
    assert.match(e.dl, /\?utm_source=meta&fbclid=abc$/);
  },
  '5b. La notificación llega después que la persona: se reintenta': async () => {
    const v = await visita();
    await v.pagar();
    await v.p.goto(SITIO + regreso(v.s.referencia));
    while (v.s.consultas < 2) await v.p.waitForTimeout(10);
    await v.s.notificar(v.s.referencia);
    await v.llega('Purchase');
  },
  '6. Recargar, volver atrás o abrir la liga de nuevo no repite Purchase': async () => {
    const v = await visita();
    await v.pagar();
    await v.s.notificar(v.s.referencia);
    await v.ir(regreso(v.s.referencia));
    await v.llega('Purchase');
    await v.p.reload();
    await v.p.waitForTimeout(1000);
    assert.equal(v.s.consultas, 2, 'la recarga sí vuelve a consultar');
    await v.ir(RUTA);
    await v.p.goBack();
    await v.p.waitForTimeout(1000);
    await v.ir(regreso(v.s.referencia));
    await v.llega('Purchase');
  },
  '7. Confirmación sin pago o con parámetros falsos: ningún Purchase': async () => {
    const v = await visita();
    await v.ir(`${RUTA}inscripcion/aprobado/`);
    await v.ir(`${RUTA}inscripcion/aprobado/?status=approved&payment_id=1`);
    assert.equal(v.s.consultas, 0);
    await v.ir(regreso(referenciaExterna(curso.edicion.clave, randomUUID())));
    await v.sinMas(TODAS);
    assert.equal(v.cuenta('Purchase'), 0);
  },
  '8. Pago pendiente y pago rechazado: ningún Purchase': async () => {
    for (const status of ['pending', 'rejected']) {
      const v = await visita();
      await v.pagar();
      await v.s.notificar(v.s.referencia, status);
      await v.ir(regreso(v.s.referencia).replace('/aprobado/', status === 'pending' ? '/pendiente/' : '/rechazado/'));
      assert.equal(v.s.consultas, 0);
      await v.ir(regreso(v.s.referencia)); // aunque abra la de aprobado
      await v.sinMas(TODAS);
      assert.equal(v.cuenta('Purchase'), 0);
      for (const x of v.eventos) assert.doesNotMatch(x.dl, /external|payment/);
    }
  },
  '9. Notificación repetida: una fila y un Purchase': async () => {
    const v = await visita();
    await v.pagar();
    await v.s.notificar(v.s.referencia);
    await v.ir(regreso(v.s.referencia));
    await v.s.notificar(v.s.referencia);
    await v.s.notificar(v.s.referencia);
    await v.p.reload();
    await v.p.waitForTimeout(1000);
    assert.equal(v.s.filas.length, 1);
    await v.llega('Purchase');
  },
  '10. Clic en WhatsApp: un Contact con el nombre del curso en cada página': async () => {
    for (const r of ['', 'inscripcion/', 'inscripcion/aprobado/', 'inscripcion/pendiente/', 'inscripcion/rechazado/']) {
      const v = await visita();
      await v.ir(RUTA + r);
      const enlace = v.p.locator('main a[href*="wa.me"], main a[href*="api.whatsapp.com"]').filter({ visible: true }).first();
      await enlace.click();
      await enlace.click(); // doble clic: dentro de la ventana de 2 s
      await v.llega('Contact');
      assert.equal(v.ultimo('Contact').nombre, NOMBRE);
    }
  },
  '11. Retirar el consentimiento a media visita: ya no sale nada': async () => {
    const v = await visita();
    await v.pagar();
    await v.p.goto(SITIO + regreso(v.s.referencia));
    while (v.s.consultas < 1) await v.p.waitForTimeout(10);
    await v.p.evaluate(() => {
      document.querySelector('[data-configurar-cookies]').click();
      document.querySelector('[data-cookie-necesarias]').click();
    });
    await v.p.waitForTimeout(200);
    const antes = v.eventos.length;
    await v.s.notificar(v.s.referencia);
    await v.p.locator('main a[href*="wa.me"], main a[href*="api.whatsapp.com"]').first().click();
    await v.ir(RUTA);
    assert.equal(v.eventos.length, antes);
    assert.equal(v.cuenta('Purchase') + v.cuenta('Contact'), 0);
  },
  '12. Meta bloqueado o sin responder: la inscripción y el cobro siguen': async () => {
    for (const meta of ['bloqueado', 'colgado']) {
      const v = await visita({ meta });
      await v.p.goto(`${SITIO}${RUTA}inscripcion/`, { waitUntil: 'domcontentloaded' });
      await v.p.waitForTimeout(500);
      await v.llenar();
      await v.p.click('[data-enviar]');
      await v.p.waitForURL('**/pago', { timeout: 5000 });
      await v.s.notificar(v.s.referencia);
      assert.equal(v.s.inscripciones, 1);
      assert.equal(v.s.filas.length, 1);
    }
  },
  'A. El pixel real solo se usa en lgo.mx': async () => {
    const v = await visita();
    await v.ir(RUTA, `http://lgo.mx:${puerto}`);
    await v.llega('ViewContent');
    assert.ok(v.eventos.every((e) => e.pixel === REAL));
  },
  'B. /contratos: la orden no llega a Meta y el regreso del pago funciona': async () => {
    const v = await visita();
    await v.ir('/contratos/?orden=orden-123&payment_id=900001&status=approved&utm_source=meta');
    await v.p.reload();
    await v.p.waitForTimeout(1200);
    assert.ok(v.s.ordenes.length >= 2);
    for (const o of v.s.ordenes) assert.deepEqual(o, { orden_id: 'orden-123', payment_id: '900001' });
    assert.ok(v.cuenta('PageView') >= 2);
    for (const e of v.eventos) assert.doesNotMatch(e.dl + e.rl, /orden|payment|status/);
    await v.ir('/contratos/?doc=arrendamiento');
    assert.match(v.p.url(), /doc=arrendamiento/);
  },
  'C. Modalidad 40 sigue igual: ViewContent con su nombre, sin valor': async () => {
    const v = await visita();
    await v.ir('/pensiones/amparo-modalidad-40/');
    await v.llega('ViewContent');
    assert.deepEqual(total(v.ultimo('ViewContent')), ['Amparo Modalidad 40', null, null]);
  }
};

// ── Ejecución, de cuatro en cuatro ──────────────────────────────

const pendientes = Object.entries(casos);
const resultados = new Map();
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let c = pendientes.shift(); c; c = pendientes.shift()) {
    try { await c[1](); resultados.set(c[0], null); } catch (err) { resultados.set(c[0], err); }
  }
}));
await navegador.close();
servidor.closeAllConnections();
servidor.close();

for (const nombre of Object.keys(casos)) {
  const err = resultados.get(nombre);
  console.log(`${err ? '✗' : '✓'} ${nombre}${err ? `\n    ${String(err.message).split('\n').slice(0, 6).join('\n    ')}` : ''}`);
}
const fallas = [...resultados.values()].filter(Boolean).length;
console.log(`\n${resultados.size - fallas} de ${resultados.size} pasan`);
process.exitCode = fallas ? 1 : 0;
