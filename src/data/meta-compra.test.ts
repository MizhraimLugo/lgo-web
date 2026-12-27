// Pruebas de la confirmación de compra para el pixel de Meta.
//   node --test src/data/meta-compra.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ESPERAS_MS, confirmarCompra, type CompraConfirmada, type EstadoCompra } from './meta-compra.ts';

const PAGADA: EstadoCompra = { aprobada: true, valor: 450, moneda: 'MXN', evento: 'ev-1' };

function deps(respuestas: (EstadoCompra | null | Error)[], enviadas = new Set<string>()) {
  const d = {
    consultas: 0,
    enviados: [] as CompraConfirmada[],
    esperas: [] as number[],
    permiso: true,
    permitido: () => d.permiso,
    consultar: async () => {
      const r = respuestas[Math.min(d.consultas++, respuestas.length - 1)];
      if (r instanceof Error) throw r;
      return r;
    },
    yaEnviada: (e: string) => enviadas.has(e),
    marcar: (e: string) => { enviadas.add(e); },
    enviar: (c: CompraConfirmada) => { d.enviados.push(c); },
    esperar: async (ms: number) => { d.esperas.push(ms); }
  };
  return d;
}

test('pago confirmado: una compra con valor, moneda y evento del servidor', async () => {
  const d = deps([PAGADA]);
  assert.equal(await confirmarCompra(d), 'enviada');
  assert.deepEqual(d.enviados, [{ valor: 450, moneda: 'MXN', evento: 'ev-1' }]);
  assert.equal(d.consultas, 1);
});

test('la notificación llega tarde o la consulta falla: se reintenta', async () => {
  const d = deps([{ aprobada: false }, new Error('red'), null, PAGADA]);
  assert.equal(await confirmarCompra(d), 'enviada');
  assert.equal(d.consultas, 4);
});

test('sin confirmar: se detiene en el límite y no manda nada', async () => {
  const d = deps([{ aprobada: false }]);
  assert.equal(await confirmarCompra(d), 'sin confirmar');
  assert.equal(d.consultas, ESPERAS_MS.length);
  assert.ok(d.esperas.reduce((a, b) => a + b, 0) <= 60_000);
  assert.equal(d.enviados.length, 0);
});

test('recarga: el mismo evento no se manda dos veces', async () => {
  const enviadas = new Set<string>();
  await confirmarCompra(deps([PAGADA], enviadas));
  const d = deps([PAGADA], enviadas);
  assert.equal(await confirmarCompra(d), 'repetida');
  assert.equal(d.enviados.length, 0);
});

test('fuera de plazo o respuesta incompleta: no manda', async () => {
  for (const r of [{ aprobada: true, valor: 450, moneda: 'MXN' }, { aprobada: true, evento: 'ev-1' }]) {
    const d = deps([r]);
    assert.equal(await confirmarCompra(d), 'fuera de plazo');
    assert.equal(d.enviados.length, 0);
  }
});

test('sin consentimiento no consulta; si se retira a media consulta, no manda', async () => {
  const a = deps([PAGADA]);
  a.permiso = false;
  assert.equal(await confirmarCompra(a), 'sin permiso');
  assert.equal(a.consultas, 0);

  const b = deps([PAGADA]);
  const consultar = b.consultar;
  b.consultar = async () => { b.permiso = false; return consultar(); };
  assert.equal(await confirmarCompra(b), 'sin permiso');
  assert.equal(b.enviados.length, 0);
});
