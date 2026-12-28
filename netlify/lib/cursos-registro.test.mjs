// Pruebas de la lógica de inscripción y cobro (OT-2), con dobles en memoria.
// node --test netlify/lib/cursos-registro.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ESTATUS, COLUMNAS, procesarPago, disponibilidad, crearInscripcion, cuerpoPreferencia,
  validarFormulario, limpiarPendientes, referenciaExterna, tomarConsecutivo, EN_PROCESO_MS,
  estadoCompra, PLAZO_EVENTO_MS, leerOrigen, textoOrigen, limpiarValorOrigen
} from './cursos-registro.js';
import { deducciones } from '../../src/data/cursos/deducciones.ts';

const curso = { ...deducciones, estado: 'inscripciones-abiertas' };
const E = curso.edicion;
const ANTES = new Date('2027-01-10T18:00:00Z');
const DESPUES = new Date('2027-02-25T06:30:00Z'); // 00:30 del 25 en CDMX

/** Almacén en memoria con etags y escrituras condicionales, como Blobs. */
function almacenMemoria() {
  const m = new Map();
  let n = 0;
  return {
    m,
    async get(k) { const v = m.get(k); return v ? { data: structuredClone(v.data), etag: v.etag } : null; },
    async set(k, data) { m.set(k, { data: structuredClone(data), etag: String(++n) }); },
    async setIfNew(k, data) { if (m.has(k)) return false; m.set(k, { data: structuredClone(data), etag: String(++n) }); return true; },
    async setIfMatch(k, data, e) { const v = m.get(k); if (!v || v.etag !== e) return false; m.set(k, { data: structuredClone(data), etag: String(++n) }); return true; },
    async delete(k) { m.delete(k); },
    async list(p) { return [...m.keys()].filter((k) => k.startsWith(p)); }
  };
}

function hojaMemoria({ fallar = 0 } = {}) {
  const filas = [];
  let pendientesDeFallo = fallar;
  return {
    filas,
    async existePago(id) { return filas.some((f) => f[8] === String(id)); },
    async agregarFila(f) {
      if (pendientesDeFallo > 0) { pendientesDeFallo--; throw new Error('hoja caída'); }
      await new Promise((r) => setTimeout(r, 1));
      filas.push(f);
    }
  };
}

function avisosMemoria() {
  const enviados = [];
  const reg = (tipo) => async (info) => { enviados.push({ tipo, estatus: info?.estatus, motivo: info?.motivo, consecutivo: info?.consecutivo }); };
  return { enviados, pagoAprobado: reg('pagoAprobado'), cupoLleno: reg('cupoLleno'), revisar: reg('revisar'), alumno: reg('alumno'), publicar: reg('publicar') };
}

const datos = { nombre: 'Persona de prueba', correo: 'prueba@example.com', telefono: '3300000000', negocio: '', factura: 'no', privacidad: true, comercial: false };
let sec = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++sec).padStart(12, '0')}`;

async function preparar(opts = {}) {
  const store = almacenMemoria();
  const hoja = hojaMemoria(opts.hoja);
  const avisos = avisosMemoria();
  return { store, hoja, avisos, deps: { store, hoja, avisos } };
}

async function nuevoPago(store, extra = {}) {
  const insc = await crearInscripcion(store, curso, datos, { id: uuid(), evento: `evento-${sec}`, ahora: ANTES });
  return {
    insc,
    pago: {
      id: 100000 + sec,
      status: 'approved',
      transaction_amount: 450,
      currency_id: 'MXN',
      payment_type_id: 'credit_card',
      payment_method_id: 'visa',
      date_approved: '2027-01-10T12:00:00.000-06:00',
      external_reference: referenciaExterna(E.clave, insc.id),
      ...extra
    }
  };
}

test('pago aprobado: una fila con consecutivo 1, inscripción pagada y aviso interno', async () => {
  const { store, hoja, avisos, deps } = await preparar();
  const { insc, pago } = await nuevoPago(store);
  const r = await procesarPago(deps, { curso, pago, ahora: ANTES });
  assert.equal(r.resultado, ESTATUS.aprobado);
  assert.equal(hoja.filas.length, 1);
  const f = hoja.filas[0];
  assert.equal(f.length, COLUMNAS.length);
  assert.deepEqual(
    [f[0], f[1], f[6], f[7], f[8], f[9], f[10], f[11]],
    ['2027-01-10 12:00', 'CUR-DED-2027-01', 'No', 'Tarjeta de crédito (visa)', String(pago.id), 'Aprobado', 1, insc.id]
  );
  assert.equal((await store.get(`inscripcion/${insc.id}`)).data.estado, 'pagada');
  assert.deepEqual(avisos.enviados.map((a) => a.tipo), ['pagoAprobado', 'alumno']);
});

test('notificación repetida: una sola fila y un solo aviso', async () => {
  const { store, hoja, avisos, deps } = await preparar();
  const { pago } = await nuevoPago(store);
  await procesarPago(deps, { curso, pago, ahora: ANTES });
  const r = await procesarPago(deps, { curso, pago, ahora: ANTES });
  assert.equal(r.resultado, 'repetido');
  assert.equal(hoja.filas.length, 1);
  assert.equal(avisos.enviados.filter((a) => a.tipo === 'pagoAprobado').length, 1);
});

test('confirmación al alumno fallida: el alta queda y otra notificación no la reintenta', async () => {
  const { store, hoja, avisos, deps } = await preparar();
  let intentos = 0;
  avisos.alumno = async () => { intentos++; throw new Error('correo caído'); };
  const { insc, pago } = await nuevoPago(store);
  assert.equal((await procesarPago(deps, { curso, pago, ahora: ANTES })).resultado, ESTATUS.aprobado);
  assert.equal((await procesarPago(deps, { curso, pago, ahora: ANTES })).resultado, 'repetido');
  assert.equal(intentos, 1);
  assert.equal(hoja.filas.length, 1);
  assert.equal((await store.get(`inscripcion/${insc.id}`)).data.estado, 'pagada');
});

test('notificaciones simultáneas del mismo pago: una sola fila', async () => {
  const { store, hoja, deps } = await preparar();
  const { pago } = await nuevoPago(store);
  const rs = await Promise.all(Array.from({ length: 5 }, () => procesarPago(deps, { curso, pago, ahora: ANTES })));
  assert.equal(hoja.filas.length, 1);
  assert.equal(rs.filter((r) => r.resultado === ESTATUS.aprobado).length, 1);
  // Las demás piden reintento (en proceso) o ya lo ven como repetido.
  assert.ok(rs.every((r) => r.resultado === ESTATUS.aprobado || r.resultado === 'repetido' || r.reintentar));
});

test('pagos distintos simultáneos: consecutivos 1..n sin huecos ni repetidos', async () => {
  const { store, hoja, deps } = await preparar();
  const pagos = [];
  for (let i = 0; i < 12; i++) pagos.push((await nuevoPago(store)).pago);
  await Promise.all(pagos.map((pago) => procesarPago(deps, { curso, pago, ahora: ANTES })));
  const cons = hoja.filas.map((f) => f[10]).sort((a, b) => a - b);
  assert.deepEqual(cons, Array.from({ length: 12 }, (_, i) => i + 1));
});

test('pago pendiente o rechazado: ninguna fila', async () => {
  const { store, hoja, avisos, deps } = await preparar();
  for (const status of ['pending', 'in_process', 'rejected']) {
    const { pago } = await nuevoPago(store, { status });
    const r = await procesarPago(deps, { curso, pago, ahora: ANTES });
    assert.match(r.resultado, /no aprobado/);
  }
  assert.equal(hoja.filas.length, 0);
  assert.equal(avisos.enviados.length, 0);
});

test('monto distinto: ninguna fila y aviso de revisión', async () => {
  const { store, hoja, avisos, deps } = await preparar();
  const { pago } = await nuevoPago(store, { transaction_amount: 1 });
  const r = await procesarPago(deps, { curso, pago, ahora: ANTES });
  assert.equal(r.resultado, 'monto distinto');
  assert.equal(hoja.filas.length, 0);
  assert.equal(avisos.enviados[0].tipo, 'revisar');
});

test('referencia de otra edición u otro sistema: se ignora', async () => {
  const { hoja, deps } = await preparar();
  for (const ref of ['otra-cosa', `CUR-OTRO-01:${uuid()}`, null]) {
    const r = await procesarPago(deps, { curso, pago: { id: 1, status: 'approved', external_reference: ref }, ahora: ANTES });
    assert.equal(r.resultado, 'otra referencia');
  }
  assert.equal(hoja.filas.length, 0);
});

test('pago aprobado después del cierre: "Revisar: fuera de cierre", sin consecutivo, con aviso', async () => {
  const { store, hoja, avisos, deps } = await preparar();
  const { pago } = await nuevoPago(store, { date_approved: '2027-02-25T00:00:30.000-06:00' });
  const r = await procesarPago(deps, { curso, pago, ahora: DESPUES });
  assert.equal(r.resultado, ESTATUS.fueraDeCierre);
  assert.equal(hoja.filas[0][9], 'Revisar: fuera de cierre');
  assert.equal(hoja.filas[0][10], '');
  assert.deepEqual(avisos.enviados.map((a) => a.tipo), ['revisar']);
  assert.equal(await (await import('./cursos-registro.js')).leerContador(store, E.clave), 0);
});

test('cupo lleno: el pago 100 cierra y avisa; el 101 queda "Revisar: fuera de cupo"', async () => {
  const { store, hoja, avisos, deps } = await preparar();
  await store.set(`contador/${E.clave}`, { aprobados: E.cupo - 1 });
  const a = await nuevoPago(store);
  const r1 = await procesarPago(deps, { curso, pago: a.pago, ahora: ANTES });
  assert.equal(r1.consecutivo, E.cupo);
  assert.deepEqual(avisos.enviados.map((x) => x.tipo), ['pagoAprobado', 'alumno', 'cupoLleno', 'publicar']);
  assert.deepEqual(await disponibilidad(store, curso, ANTES), { abierto: false, motivo: 'cupo' });

  const b = await nuevoPago(store);
  const r2 = await procesarPago(deps, { curso, pago: b.pago, ahora: ANTES });
  assert.equal(r2.resultado, ESTATUS.fueraDeCupo);
  assert.equal(hoja.filas[1][9], 'Revisar: fuera de cupo');
  assert.equal(hoja.filas[1][10], '');
  assert.equal(avisos.enviados.at(-1).tipo, 'revisar');
});

test('segundo pago aprobado de la misma inscripción: "Revisar: pago duplicado"', async () => {
  const { store, hoja, deps } = await preparar();
  const { pago } = await nuevoPago(store);
  await procesarPago(deps, { curso, pago, ahora: ANTES });
  const r = await procesarPago(deps, { curso, pago: { ...pago, id: pago.id + 50000 }, ahora: ANTES });
  assert.equal(r.resultado, ESTATUS.pagoDuplicado);
  assert.equal(hoja.filas.length, 2);
  assert.equal(hoja.filas[1][10], '');
});

test('hoja caída: pide reintento y el reintento escribe una sola fila con el mismo consecutivo', async () => {
  const { store, hoja, avisos, deps } = await preparar({ hoja: { fallar: 1 } });
  const { pago } = await nuevoPago(store);
  const r1 = await procesarPago(deps, { curso, pago, ahora: ANTES });
  assert.equal(r1.reintentar, true);
  assert.equal(hoja.filas.length, 0);
  assert.equal(avisos.enviados.length, 0);
  const r2 = await procesarPago(deps, { curso, pago, ahora: new Date(ANTES.getTime() + 1000) });
  assert.equal(r2.resultado, ESTATUS.aprobado);
  assert.equal(r2.consecutivo, 1);
  assert.equal(hoja.filas.length, 1);
});

test('reintentos simultáneos tras una falla de la hoja: una sola fila', async () => {
  const { store, hoja, deps } = await preparar({ hoja: { fallar: 1 } });
  const { pago } = await nuevoPago(store);
  await procesarPago(deps, { curso, pago, ahora: ANTES });
  const t = new Date(ANTES.getTime() + 1000);
  await Promise.all(Array.from({ length: 5 }, () => procesarPago(deps, { curso, pago, ahora: t })));
  assert.equal(hoja.filas.length, 1);
  assert.equal(hoja.filas[0][10], 1);
});

test('reclamo abandonado (la invocación murió antes de fijar la fila): otra lo retoma', async () => {
  const { store, hoja, deps } = await preparar();
  const { insc, pago } = await nuevoPago(store);
  await store.set(`pago/${pago.id}`, { pagoId: String(pago.id), inscripcionId: insc.id, reclamado: ANTES.toISOString(), hoja: false });
  const pronto = await procesarPago(deps, { curso, pago, ahora: new Date(ANTES.getTime() + 1000) });
  assert.equal(pronto.reintentar, true);
  const despues = await procesarPago(deps, { curso, pago, ahora: new Date(ANTES.getTime() + EN_PROCESO_MS + 1000) });
  assert.equal(despues.resultado, ESTATUS.aprobado);
  assert.equal(hoja.filas.length, 1);
});

test('pago sin inscripción guardada: aviso de revisión, sin fila', async () => {
  const { hoja, avisos, deps } = await preparar();
  const pago = { id: 9, status: 'approved', transaction_amount: 450, currency_id: 'MXN', external_reference: referenciaExterna(E.clave, uuid()) };
  const r = await procesarPago(deps, { curso, pago, ahora: ANTES });
  assert.equal(r.resultado, 'sin inscripción');
  assert.equal(hoja.filas.length, 0);
  assert.equal(avisos.enviados[0].tipo, 'revisar');
});

test('disponibilidad: estado, cierre (fin del 24-feb hora de CDMX) y cupo', async () => {
  const store = almacenMemoria();
  assert.deepEqual(await disponibilidad(store, { ...curso, estado: 'fecha-anunciada' }, ANTES), { abierto: false, motivo: 'estado' });
  assert.deepEqual(await disponibilidad(store, curso, ANTES), { abierto: true });
  assert.deepEqual(await disponibilidad(store, curso, new Date('2027-02-25T05:59:58Z')), { abierto: true });
  assert.deepEqual(await disponibilidad(store, curso, new Date('2027-02-25T05:59:59Z')), { abierto: false, motivo: 'cierre' });
  assert.equal(await tomarConsecutivo(store, E.clave, 2), 1);
  assert.equal(await tomarConsecutivo(store, E.clave, 2), 2);
  assert.equal(await tomarConsecutivo(store, E.clave, 2), null);
  assert.equal((await disponibilidad(store, { ...curso, edicion: { ...E, cupo: 2 } }, ANTES)).motivo, 'cupo');
});

test('preferencia: precio de los datos, solo tarjeta y saldo, un pago, vence al cierre', async () => {
  const store = almacenMemoria();
  const insc = await crearInscripcion(store, curso, datos, { id: uuid(), ahora: ANTES });
  const p = cuerpoPreferencia({ curso, inscripcion: insc, base: 'https://ejemplo.netlify.app', titulo: curso.tituloCorto, ahora: ANTES });
  assert.equal(p.items[0].unit_price, curso.precio.monto);
  assert.equal(p.items[0].currency_id, 'MXN');
  assert.equal(p.items[0].quantity, 1);
  assert.equal(p.external_reference, `${E.clave}:${insc.id}`);
  assert.deepEqual(p.payment_methods.excluded_payment_types.map((x) => x.id), ['ticket', 'atm', 'bank_transfer', 'digital_currency']);
  assert.equal(p.payment_methods.installments, 1);
  assert.equal(p.expiration_date_to, '2027-02-24T23:59:59.000-06:00');
  assert.equal(p.expiration_date_from, '2027-01-10T12:00:00.000-06:00');
  assert.equal(p.back_urls.success, 'https://ejemplo.netlify.app/cursos/deducciones-que-si-cuentan/inscripcion/aprobado/');
  assert.equal(p.notification_url, 'https://ejemplo.netlify.app/.netlify/functions/curso-webhook?source_news=webhooks');
  assert.equal(p.auto_return, 'approved');
  assert.equal(cuerpoPreferencia({ curso, inscripcion: insc, base: 'http://localhost:8888', titulo: 'x', ahora: ANTES }).auto_return, undefined);
});

test('formulario: campos obligatorios, aviso de privacidad y factura', () => {
  assert.deepEqual(validarFormulario({}).campos, ['nombre', 'correo', 'telefono', 'factura', 'privacidad']);
  const ok = validarFormulario({ nombre: '  Ana  Pérez ', correo: 'ANA@Example.com', telefono: '33 1234 5678', factura: 'si', aviso: 'Sí' });
  assert.equal(ok.ok, true);
  assert.equal(ok.datos.nombre, 'Ana Pérez');
  assert.equal(ok.datos.correo, 'ana@example.com');
  assert.equal(ok.datos.factura, 'si');
});

test('limpieza: borra pendientes de más de 30 días y conserva pagadas y recientes', async () => {
  const store = almacenMemoria();
  const vieja = await crearInscripcion(store, curso, datos, { id: uuid(), ahora: new Date('2026-11-01T00:00:00Z') });
  const reciente = await crearInscripcion(store, curso, datos, { id: uuid(), ahora: new Date('2026-12-10T00:00:00Z') });
  const pagada = await crearInscripcion(store, curso, datos, { id: uuid(), ahora: new Date('2026-11-01T00:00:00Z') });
  await store.set(`inscripcion/${pagada.id}`, { ...pagada, estado: 'pagada' });
  assert.equal(await limpiarPendientes(store, new Date('2026-12-17T00:00:00Z')), 1);
  assert.equal(await store.get(`inscripcion/${vieja.id}`), null);
  assert.ok(await store.get(`inscripcion/${reciente.id}`));
  assert.ok(await store.get(`inscripcion/${pagada.id}`));
});

// ── Estado para medir la compra (curso-estado) ──

const PAGADO = new Date('2027-01-10T18:00:00Z');

test('estado de compra: aprobada con valor, moneda y evento, y nada del alumno', async () => {
  const { store, deps } = await preparar();
  const { insc, pago } = await nuevoPago(store);
  assert.deepEqual(await estadoCompra(store, curso, insc.id, PAGADO), { aprobada: false });
  await procesarPago(deps, { curso, pago, ahora: ANTES });
  await procesarPago(deps, { curso, pago, ahora: ANTES }); // repetida: mismo evento
  assert.deepEqual(await estadoCompra(store, curso, insc.id, PAGADO), {
    aprobada: true, valor: curso.precio.monto, moneda: curso.precio.moneda, evento: insc.evento
  });
});

test('estado de compra: pendiente, rechazado, "Revisar" y desconocida responden igual', async () => {
  const { store, deps } = await preparar();
  for (const extra of [
    { status: 'pending' }, { status: 'rejected' }, { transaction_amount: 1 },
    { date_approved: '2027-02-25T00:00:30.000-06:00' } // fuera de cierre
  ]) {
    const { insc, pago } = await nuevoPago(store, extra);
    await procesarPago(deps, { curso, pago, ahora: ANTES });
    assert.deepEqual(await estadoCompra(store, curso, insc.id, PAGADO), { aprobada: false });
  }
  await store.set(`contador/${E.clave}`, { aprobados: E.cupo });
  const lleno = await nuevoPago(store);
  await procesarPago(deps, { curso, pago: lleno.pago, ahora: ANTES });
  assert.deepEqual(await estadoCompra(store, curso, lleno.insc.id, PAGADO), { aprobada: false });
  assert.deepEqual(await estadoCompra(store, curso, uuid(), PAGADO), { aprobada: false });
});

test('estado de compra: pasado el plazo, o sin identificador, ya no entrega evento', async () => {
  const { store, deps } = await preparar();
  const { insc, pago } = await nuevoPago(store);
  await procesarPago(deps, { curso, pago, ahora: ANTES });
  const tarde = await estadoCompra(store, curso, insc.id, new Date(PAGADO.getTime() + PLAZO_EVENTO_MS));
  assert.equal(tarde.aprobada, true);
  assert.equal('evento' in tarde, false);

  const vieja = await crearInscripcion(store, curso, datos, { id: uuid(), ahora: ANTES });
  await store.set(`inscripcion/${vieja.id}`, { ...vieja, estado: 'pagada', pagado: PAGADO.toISOString() });
  assert.equal('evento' in (await estadoCompra(store, curso, vieja.id, PAGADO)), false);
});

test('curso-estado: referencia inválida o ajena, sin confirmar y sin caché', async () => {
  const { default: estado } = await import('../functions/curso-estado.js');
  const pedir = (cuerpo) => estado(new Request('https://x/', { method: 'POST', body: cuerpo }), {});
  for (const c of ['', 'no json', '{}', '{"referencia":5}', JSON.stringify({ referencia: `CUR-OTRO-01:${uuid()}` })]) {
    const r = await pedir(c);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await r.json(), { aprobada: false });
  }
  assert.equal((await estado(new Request('https://x/'), {})).status, 405);
});

// ── Origen de campaña ───────────────────────────────────────────

const UTM4 = { utm_source: 'fb', utm_medium: 'paid', utm_campaign: 'Curso deducciones', utm_content: 'Anuncio A' };

async function pagoConOrigen(entrada) {
  const { store, hoja, deps } = await preparar();
  const insc = await crearInscripcion(store, curso, datos, { id: uuid(), evento: `evento-${sec}`, origen: leerOrigen(entrada), ahora: ANTES });
  const pago = {
    id: 100000 + sec, status: 'approved', transaction_amount: 450, currency_id: 'MXN',
    payment_type_id: 'credit_card', payment_method_id: 'visa',
    external_reference: referenciaExterna(E.clave, insc.id), date_approved: '2027-01-10T18:00:00.000Z'
  };
  await procesarPago(deps, { curso, pago, ahora: ANTES });
  return { store, hoja, insc, pago, deps };
}

test('origen: columna M "Origen" al final; A-L sin cambios', () => {
  assert.equal(COLUMNAS.length, 13);
  assert.equal(COLUMNAS[12], 'Origen');
  assert.equal(String.fromCharCode(64 + COLUMNAS.length), 'M');
  assert.equal(COLUMNAS.indexOf('Identificador del pago'), 8); // existePago sigue en la columna I
  assert.deepEqual(COLUMNAS.slice(0, 12), [
    'Fecha y hora', 'Clave de edición', 'Nombre', 'Correo', 'Teléfono', 'Negocio',
    'Requiere factura', 'Medio de pago', 'Identificador del pago', 'Estatus',
    'Consecutivo', 'Identificador de inscripción'
  ]);
});

test('origen: los cuatro parámetros llegan a la fila', async () => {
  const { hoja, insc } = await pagoConOrigen(UTM4);
  assert.equal(hoja.filas.length, 1);
  assert.equal(hoja.filas[0][12], 'fb / paid / Curso deducciones / Anuncio A');
  assert.equal(hoja.filas[0][11], insc.id);
});

test('origen: sin parámetros, "Sin dato"; no supone orgánico', async () => {
  const { hoja, insc } = await pagoConOrigen({});
  assert.equal(hoja.filas[0][12], 'Sin dato');
  assert.equal('origen' in insc, false);
});

test('origen: algunos parámetros, se ve cuál falta', async () => {
  const { utm_campaign, ...sinCampana } = UTM4;
  assert.equal((await pagoConOrigen(sinCampana)).hoja.filas[0][12], 'fb / paid / sin dato / Anuncio A');
  assert.equal((await pagoConOrigen({ utm_source: 'ig' })).hoja.filas[0][12], 'ig / sin dato / sin dato / sin dato');
});

test('origen: valores largos se recortan a 80 y nada empieza como fórmula', () => {
  assert.equal(limpiarValorOrigen('a'.repeat(500)).length, 80);
  for (const malo of ['=HYPERLINK("https://x","y")', '+1', '-2+3', '@SUMA(A1)', '  =1', '=-=@x']) {
    const v = limpiarValorOrigen(malo);
    assert.doesNotMatch(v, /^[=+\-@]/, malo);
  }
  assert.equal(limpiarValorOrigen('<script>alert(1)</script>'), 'script alert(1) script');
  assert.equal(limpiarValorOrigen('Campaña_2027 | enero (v2)'), 'Campaña_2027 | enero (v2)');
  const o = leerOrigen({ utm_source: '=' + 'x'.repeat(300), utm_medium: 'paid' });
  assert.equal(o.fuente.length, 80);
  assert.equal(o.medio, 'paid');
});

test('origen: solo los cuatro utm; fbclid y otros parámetros no se guardan', () => {
  const o = leerOrigen({ ...UTM4, fbclid: 'IwAR123', utm_term: 'x', utm_id: '9', gclid: 'g', correo: 'a@b.mx' });
  assert.deepEqual(o, { fuente: 'fb', medio: 'paid', campana: 'Curso deducciones', anuncio: 'Anuncio A' });
});

test('origen: entrada rara o vacía nunca lanza ni impide la inscripción', async () => {
  for (const e of [null, undefined, 'texto', 5, [], { utm_source: 7 }, { utm_source: { a: 1 } }, { utm_source: '' }, { utm_source: '   ' }, { utm_source: '===' }]) {
    assert.equal(leerOrigen(e), null, JSON.stringify(e));
  }
  const raro = Object.defineProperty({}, 'utm_source', { get() { throw new Error('x'); } });
  assert.equal(leerOrigen(raro), null);
  const { hoja } = await pagoConOrigen({ utm_source: { a: 1 }, utm_medium: ['x'] });
  assert.equal(hoja.filas.length, 1);
  assert.equal(hoja.filas[0][12], 'Sin dato');
});

test('origen: entrada directa a la inscripción (formulario sin JavaScript) se lee igual', () => {
  const entrada = Object.fromEntries(new URLSearchParams('curso=deducciones&nombre=X&utm_source=ig&utm_medium=paid&utm_campaign=Cierre%20febrero&utm_content=Video%201'));
  assert.deepEqual(leerOrigen(entrada), { fuente: 'ig', medio: 'paid', campana: 'Cierre febrero', anuncio: 'Video 1' });
});

test('origen: pago notificado dos veces, una sola fila con origen', async () => {
  const { hoja, pago, deps } = await pagoConOrigen(UTM4);
  await procesarPago(deps, { curso, pago, ahora: ANTES });
  assert.equal(hoja.filas.length, 1);
  assert.equal(hoja.filas[0][12], 'fb / paid / Curso deducciones / Anuncio A');
});

test('origen: inscripción guardada antes del cambio (sin campo origen) escribe "Sin dato"', async () => {
  const { store, hoja, deps } = await preparar();
  const id = uuid();
  const anterior = { id, curso: curso.clave, claveEdicion: curso.edicion.clave, ...datos, estado: 'pendiente', evento: 'e', creado: ANTES.toISOString() };
  await store.set(`inscripcion/${id}`, anterior);
  const pago = {
    id: 100000 + sec, status: 'approved', transaction_amount: 450, currency_id: 'MXN',
    payment_type_id: 'credit_card', payment_method_id: 'visa',
    external_reference: referenciaExterna(E.clave, id), date_approved: '2027-01-10T18:00:00.000Z'
  };
  const r = await procesarPago(deps, { curso, pago, ahora: ANTES });
  assert.equal(r.resultado, ESTATUS.aprobado);
  assert.equal(hoja.filas.length, 1);
  assert.equal(hoja.filas[0][12], 'Sin dato');
});

test('origen: el estado de compra (lo que ve Meta) no lleva el origen', async () => {
  const { store, insc } = await pagoConOrigen(UTM4);
  const e = await estadoCompra(store, curso, insc.id, ANTES);
  assert.doesNotMatch(JSON.stringify(e), /Curso deducciones|Anuncio A|utm|origen/i);
});

test('origen: textoOrigen vuelve a limpiar lo guardado', () => {
  assert.equal(textoOrigen({ fuente: '=x', medio: 'paid' }), 'x / paid / sin dato / sin dato');
  assert.equal(textoOrigen(null), 'Sin dato');
  assert.equal(textoOrigen('basura'), 'Sin dato');
});
