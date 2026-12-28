// curso-webhook: notificaciones de pago de Mercado Pago para los cursos.
// Único lugar donde se da de alta a un inscrito.
// 1) Valida la firma x-signature (obligatoria: sin MP_WEBHOOK_SECRET no se procesa).
// 2) Consulta el pago real en la API de Mercado Pago (no confía en la notificación).
// 3) cursos-registro.procesarPago: verifica aprobado + monto, asigna estatus y
//    consecutivo, escribe una sola fila en la hoja y envía los avisos.
// Responde 200 si el evento se procesó o se ignora; 500 si conviene que Mercado
// Pago reintente (hoja no disponible, otra notificación del mismo pago en curso).
//
// Formato actual de Netlify Functions (Request → Response): Blobs queda
// configurado por Netlify con lectura fuerte. Ver cursos-servicios.js.
import { paymentApi } from '../lib/mp.js';
import { validarFirma } from '../lib/mp-firma.js';
import { almacen, contextoDe, nombreAlmacen, cabeceras, hojaGoogle, avisosCorreo } from '../lib/cursos-servicios.js';
import { leerReferencia, procesarPago } from '../lib/cursos-registro.js';
import { cursos } from '../../src/data/cursos/index.ts';

export default async (req, context) => {
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405 });

  const q = Object.fromEntries(new URL(req.url).searchParams);
  let body = {};
  try { body = JSON.parse((await req.text()) || '{}'); } catch { /* puede venir sin cuerpo */ }

  const tipo = q.type || q.topic || body.type || body.topic;
  const dataId = q['data.id'] || body.data?.id || q.id;

  if (!process.env.MP_WEBHOOK_SECRET) {
    console.error('curso-webhook: falta MP_WEBHOOK_SECRET; no se procesa sin firma');
    return respuesta(500, 'sin secreto');
  }
  if (validarFirma({ headers: cabeceras(req) }, dataId) !== 'valid') {
    console.warn('curso-webhook: firma inválida');
    return respuesta(401, 'firma inválida');
  }
  if (tipo !== 'payment' || !dataId) return respuesta(200, 'evento ignorado');

  let pago;
  try {
    pago = await paymentApi().get({ id: dataId });
  } catch (err) {
    console.error('curso-webhook: no se pudo consultar el pago', err?.message || err);
    return respuesta(500, 'consulta fallida');
  }

  const ref = leerReferencia(pago.external_reference);
  const curso = ref && cursos.find((c) => c.edicion?.clave === ref.claveEdicion);
  if (!curso) return respuesta(200, 'no es de cursos');

  try {
    const r = await procesarPago(
      { store: almacen({ contexto: contextoDe(context) }), hoja: hojaGoogle(), avisos: avisosCorreo({ contexto: contextoDe(context) }) },
      { curso, pago }
    );
    console.log('curso-webhook:', { pago: String(pago.id), status: pago.status, resultado: r.resultado, almacen: nombreAlmacen(contextoDe(context)) });
    return respuesta(r.reintentar ? 500 : 200, r.resultado);
  } catch (err) {
    console.error('curso-webhook: error', err?.message || err);
    return respuesta(500, 'error');
  }
};

function respuesta(status, msg) {
  return new Response(JSON.stringify({ ok: status === 200, msg }), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}
