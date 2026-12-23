// Pruebas de los correos al alumno (OT-3), con dobles en memoria.
// node --test netlify/lib/cursos-correos.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  plantilla, enviarConfirmacion, enviarRecordatorios, momentoRecordatorio, recordatoriosVencidos,
  filaRegistro, primerNombre, tieneBono, fechaHoraLocal, MAX_INTENTOS, AUTOMATIZACION
} from './cursos-correos.js';
import { deducciones } from '../../src/data/cursos/deducciones.ts';

const curso = deducciones;
const E = curso.edicion;
const ID1 = '11111111-1111-4111-8111-111111111111';
const ID2 = '22222222-2222-4222-8222-222222222222';
const ID3 = '33333333-3333-4333-8333-333333333333';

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

function deps({ falla = 0 } = {}) {
  const enviados = [];
  const filas = [];
  const avisos = [];
  let fallas = falla;
  return {
    enviados, filas, avisos,
    store: almacenMemoria(),
    correo: async (m) => { if (fallas === Infinity || fallas-- > 0) throw new Error('Resend 500'); enviados.push(m); },
    registro: async (f) => { filas.push(f); },
    aviso: async (asunto, texto) => { avisos.push({ asunto, texto }); }
  };
}

const inscripcion = (id, extra = {}) => ({
  id, curso: 'deducciones', claveEdicion: E.clave, nombre: 'almendra magallón', correo: `${id.slice(0, 4)}@ejemplo.com`,
  telefono: '3300000000', factura: 'no', estado: 'pagada', pagado: '2026-12-21T06:43:00.000Z', consecutivo: 1, ...extra
});

// ── Plantillas ──

test('confirmación: datos de la fuente única, calendario de un toque, firma y sin emojis', () => {
  const { asunto, texto } = plantilla('confirmacion', { curso, inscripcion: inscripcion(ID1), consecutivo: 1 });
  assert.equal(asunto, 'Tu lugar está confirmado · Deducciones que sí cuentan');
  assert.match(texto, /^Hola, Almendra:/);
  assert.match(texto, /Recibimos tu pago de \$450\./);
  assert.match(texto, /Jueves 25 de febrero de 2027, 5:00 a 8:00 p\.m\., hora del centro de México\./);
  assert.match(texto, /https:\/\/lgo\.mx\/cursos\/deducciones-que-si-cuentan\/calendario\//);
  assert.match(texto, /Atentamente,\nLGO Abogados & Consultores\nDivisión Legal de Grupo LGO/);
  assert.match(texto, /situación de cada contribuyente se revisa caso por caso/);
  assert.doesNotMatch(texto, /wa\.me|\.ics/);
  assert.doesNotMatch(texto, /\p{Extended_Pictographic}/u);
});

test('confirmación: bono solo para los primeros 30, con cuándo se agenda', () => {
  const con = plantilla('confirmacion', { curso, inscripcion: inscripcion(ID1), consecutivo: 30 }).texto;
  assert.match(con, /Eres de los primeros 30 inscritos: tienes una llamada de revisión de 30 minutos sin costo con el Lic\. Edgar Lugo\. La agendamos contigo después de la sesión/);
  const sin = plantilla('confirmacion', { curso, inscripcion: inscripcion(ID1), consecutivo: 31 }).texto;
  assert.doesNotMatch(sin, /primeros 30/);
  assert.equal(tieneBono(curso, null), false);
});

test('confirmación: la constancia para factura se pide solo a contacto@lgo.mx', () => {
  const con = plantilla('confirmacion', { curso, inscripcion: inscripcion(ID1, { factura: 'si' }), consecutivo: 5 }).texto;
  assert.match(con, /envía a contacto@lgo\.mx .*Constancia de Situación Fiscal.*No la envíes por WhatsApp\./);
  const sin = plantilla('confirmacion', { curso, inscripcion: inscripcion(ID1), consecutivo: 5 }).texto;
  assert.doesNotMatch(sin, /Constancia/);
});

test('recordatorios: textos y enlace de la sesión obligatorio en el de una hora', () => {
  const tres = plantilla('tres-dias', { curso, inscripcion: inscripcion(ID1) });
  assert.match(tres.texto, /El jueves 25 de febrero a las 5:00 p\.m\. \(centro de México\) es la sesión\./);
  const uno = plantilla('un-dia', { curso, inscripcion: inscripcion(ID1) });
  assert.match(uno.texto, /Son 3 horas con una pausa\./);
  assert.throws(() => plantilla('una-hora', { curso, inscripcion: inscripcion(ID1) }), /enlace/);
  const hora = plantilla('una-hora', { curso, inscripcion: inscripcion(ID1), enlaceSesion: 'https://meet.google.com/abc-defg-hij' });
  assert.match(hora.texto, /Entra aquí: https:\/\/meet\.google\.com\/abc-defg-hij/);
});

test('primer nombre con mayúscula inicial', () => {
  assert.equal(primerNombre('  maría  josé pérez '), 'María');
  assert.equal(primerNombre(''), '');
  assert.match(plantilla('un-dia', { curso, inscripcion: { nombre: '' } }).texto, /^Hola:/);
});

// ── Programación ──

test('momentos de los recordatorios: 22-feb y 24-feb 10:00, 25-feb 4:00 p.m. (centro de México)', () => {
  const [tres, uno, hora] = E.recordatorios.map((r) => momentoRecordatorio(E, r).toISOString());
  assert.equal(tres, '2027-02-22T16:00:00.000Z');
  assert.equal(uno, '2027-02-24T16:00:00.000Z');
  assert.equal(hora, '2027-02-25T22:00:00.000Z');
});

test('vencidos: ninguno antes, se acumulan, y ninguno al empezar la sesión', () => {
  assert.deepEqual(recordatoriosVencidos(curso, new Date('2027-02-22T15:59:00Z')), []);
  assert.deepEqual(recordatoriosVencidos(curso, new Date('2027-02-22T16:00:00Z')).map((r) => r.clave), ['tres-dias']);
  assert.deepEqual(recordatoriosVencidos(curso, new Date('2027-02-25T22:00:00Z')).map((r) => r.clave), ['tres-dias', 'un-dia', 'una-hora']);
  assert.deepEqual(recordatoriosVencidos(curso, new Date('2027-02-25T23:00:00Z')), []);
});

// ── Envío de recordatorios ──

async function sembrar(d) {
  await d.store.set(`inscripcion/${ID1}`, inscripcion(ID1));
  await d.store.set(`inscripcion/${ID2}`, inscripcion(ID2, { consecutivo: 2 }));
  await d.store.set(`inscripcion/${ID3}`, inscripcion(ID3, { estado: 'pendiente' }));
  await d.store.set('inscripcion/otra', { id: 'otra', claveEdicion: 'OTRA-1', estado: 'pagada', correo: 'x@ejemplo.com' });
}

test('cada inscrito pagado de la edición recibe cada recordatorio una sola vez', async () => {
  const d = deps();
  await sembrar(d);
  const ahora = new Date('2027-02-22T16:00:00Z');
  const r1 = await enviarRecordatorios(d, curso, ahora);
  assert.equal(r1.enviados, 2);
  assert.deepEqual(d.enviados.map((m) => m.para).sort(), ['1111@ejemplo.com', '2222@ejemplo.com']);
  const r2 = await enviarRecordatorios(d, curso, new Date('2027-02-22T17:00:00Z'));
  assert.equal(r2.enviados, 0);
  assert.equal(d.enviados.length, 2);
  // El registro no lleva correos, solo identificadores.
  assert.equal(d.filas.length, 2);
  for (const f of d.filas) {
    assert.equal(f[2], AUTOMATIZACION);
    assert.equal(f[3], 'tres-dias');
    assert.equal(f[5], 'Enviado');
    assert.ok([ID1, ID2].includes(f[4]));
    assert.doesNotMatch(f.join('|'), /@/);
  }
});

test('quien se inscribe después de la hora del recordatorio no lo recibe en retroactivo', async () => {
  const d = deps();
  await d.store.set(`inscripcion/${ID1}`, inscripcion(ID1, { pagado: '2027-02-23T18:00:00.000Z' }));
  const r = await enviarRecordatorios(d, curso, new Date('2027-02-24T16:00:00Z'));
  assert.equal(r.omitidos, 1); // tres-dias
  assert.equal(r.enviados, 1); // un-dia
  assert.equal(d.enviados[0].asunto, 'Mañana es la sesión · Deducciones que sí cuentan');
});

test('sin enlace de la sesión: no sale el de una hora y se avisa una sola vez', async () => {
  const d = deps();
  await d.store.set(`inscripcion/${ID1}`, inscripcion(ID1, { correos: { 'tres-dias': { estado: 'enviado' }, 'un-dia': { estado: 'enviado' } } }));
  const ahora = new Date('2027-02-25T22:00:00Z');
  const r = await enviarRecordatorios(d, curso, ahora, { enlaceSesion: '' });
  assert.equal(r.sinEnlace, true);
  assert.equal(d.enviados.length, 0);
  await enviarRecordatorios(d, curso, new Date('2027-02-25T22:30:00Z'), { enlaceSesion: '' });
  assert.equal(d.avisos.length, 1);
  assert.match(d.avisos[0].asunto, /Falta el enlace de la sesión/);
  // Con el enlace cargado, sale.
  const r2 = await enviarRecordatorios(d, curso, new Date('2027-02-25T22:40:00Z'), { enlaceSesion: 'https://meet.google.com/x' });
  assert.equal(r2.enviados, 1);
});

test('un error se reintenta en la siguiente corrida y a los 3 intentos se avisa y se detiene', async () => {
  const d = deps({ falla: Infinity });
  await d.store.set(`inscripcion/${ID1}`, inscripcion(ID1));
  for (let h = 0; h < 5; h++) {
    await enviarRecordatorios(d, curso, new Date(Date.UTC(2027, 1, 22, 16 + h)));
  }
  const estado = (await d.store.get(`inscripcion/${ID1}`)).data.correos['tres-dias'];
  assert.equal(estado.estado, 'error');
  assert.equal(estado.intentos, MAX_INTENTOS);
  assert.equal(d.filas.length, MAX_INTENTOS);
  assert.equal(d.avisos.length, 1);
  assert.match(d.avisos[0].texto, new RegExp(ID1));
  assert.doesNotMatch(d.avisos[0].texto, /@ejemplo/);
});

test('un reclamo en curso de otra invocación no se duplica', async () => {
  const d = deps();
  await d.store.set(`inscripcion/${ID1}`, inscripcion(ID1, { correos: { 'tres-dias': { estado: 'enviando', desde: '2027-02-22T16:00:00.000Z', intentos: 1 } } }));
  const r = await enviarRecordatorios(d, curso, new Date('2027-02-22T16:05:00Z'));
  assert.equal(r.enviados, 0);
  // Abandonado (más de 15 minutos): se retoma.
  const r2 = await enviarRecordatorios(d, curso, new Date('2027-02-22T17:00:00Z'));
  assert.equal(r2.enviados, 1);
});

// ── Confirmación ──

test('confirmación: se envía con remitente del alumno y se registra', async () => {
  const d = deps({ falla: 1 });
  await enviarConfirmacion(d, { curso, inscripcion: inscripcion(ID1), consecutivo: 1 }, new Date('2026-12-21T06:43:00Z'));
  assert.equal(d.enviados.length, 1);
  assert.equal(d.enviados[0].para, '1111@ejemplo.com');
  assert.deepEqual(d.filas[0].slice(0, 6), ['2026-12-21 00:43', E.clave, AUTOMATIZACION, 'confirmacion', ID1, 'Enviado']);
});

test('confirmación: tras 3 fallos avisa a contacto y lanza para que el webhook la reintente', async () => {
  const d = deps({ falla: Infinity });
  await assert.rejects(() => enviarConfirmacion(d, { curso, inscripcion: inscripcion(ID1), consecutivo: 1 }), /confirmación no enviada/);
  assert.equal(d.avisos.length, 1);
  assert.equal(d.filas[0][5], 'Error');
});

test('fecha del registro en hora del centro de México', () => {
  assert.equal(fechaHoraLocal(new Date('2027-02-25T22:00:00Z')), '2027-02-25 16:00');
  assert.equal(filaRegistro({ ahora: new Date(), curso, plantilla: 'x', ok: true }).length, 9);
});
