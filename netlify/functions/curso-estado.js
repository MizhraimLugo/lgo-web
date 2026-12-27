// curso-estado: ¿está pagada esta inscripción? Lo pregunta la página de pago
// aprobado para medir la compra (Purchase del pixel de Meta), porque cualquiera
// puede abrir esa página o inventar los parámetros de la dirección.
//
//   POST { "referencia": "<external_reference de Mercado Pago>" }
//   → { aprobada, valor, moneda, evento }   (sin confirmar: { aprobada: false })
//
// La referencia solo sirve para buscar. No devuelve ningún dato del alumno, y
// una referencia desconocida responde igual que una sin pagar. No escribe nada.
import { almacen, contextoDe } from '../lib/cursos-servicios.js';
import { estadoCompra, leerReferencia } from '../lib/cursos-registro.js';
import { cursos } from '../../src/data/cursos/index.ts';

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { aprobada: false });
  let referencia = null;
  try { referencia = JSON.parse((await req.text()) || '{}').referencia; } catch { /* cuerpo inválido */ }

  const ref = leerReferencia(referencia);
  const curso = ref && cursos.find((c) => c.edicion?.clave === ref.claveEdicion);
  if (!curso) return json(200, { aprobada: false });

  try {
    return json(200, await estadoCompra(almacen({ contexto: contextoDe(context) }), curso, ref.inscripcionId));
  } catch (err) {
    console.error('curso-estado: error', err?.message || err);
    return json(503, { aprobada: false });
  }
};

function json(status, cuerpo) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'content-type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
