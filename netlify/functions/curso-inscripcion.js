// curso-inscripcion: recibe el formulario de inscripción de un curso, guarda
// la inscripción como "pendiente" y crea la preferencia de Checkout Pro.
// El precio, la edición y el cierre salen de src/data/cursos/ (fuente única),
// nunca del navegador. Aquí NO se registra a nadie como inscrito: eso solo lo
// hace curso-webhook cuando Mercado Pago confirma el pago.
//
// Acepta form-urlencoded (sin JavaScript: responde 303 a Mercado Pago o de
// regreso al formulario) o JSON (responde { init_point } o { error }).
//
// Formato actual de Netlify Functions (Request → Response): Blobs queda
// configurado por Netlify con lectura fuerte. Ver cursos-servicios.js.
import { randomUUID } from 'node:crypto';
import { preferenceApi } from '../lib/mp.js';
import { almacen, contextoDe, nombreAlmacen, baseUrl } from '../lib/cursos-servicios.js';
import { validarFormulario, disponibilidad, crearInscripcion, cuerpoPreferencia, leerOrigen } from '../lib/cursos-registro.js';
import { cursoPorClave } from '../../src/data/cursos/index.ts';

export default async (req, context) => {
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405 });

  const esJson = (req.headers.get('content-type') || '').toLowerCase().includes('application/json');
  let entrada = {};
  try {
    const crudo = await req.text();
    entrada = esJson ? JSON.parse(crudo || '{}') : Object.fromEntries(new URLSearchParams(crudo));
  } catch { return responder(esJson, null, 400, { error: 'datos' }); }

  const curso = cursoPorClave(String(entrada.curso || ''));
  if (!curso || !curso.comercial || !curso.edicion || !curso.precio) return responder(esJson, null, 400, { error: 'curso' });
  const formulario = `/cursos/${curso.slug}/inscripcion/`;

  // Trampa para robots: se responde sin crear nada.
  if (entrada._honey) return responder(esJson, formulario, 200, { error: 'datos' });

  const v = validarFormulario(entrada);
  if (!v.ok) return responder(esJson, formulario, 422, { error: 'datos', campos: v.campos });

  if (!process.env.MP_ACCESS_TOKEN) {
    console.error('curso-inscripcion: falta MP_ACCESS_TOKEN');
    return responder(esJson, formulario, 500, { error: 'pago' });
  }

  try {
    const store = almacen({ contexto: contextoDe(context) });
    const disp = await disponibilidad(store, curso);
    if (!disp.abierto) return responder(esJson, formulario, 409, { error: 'cerrado', motivo: disp.motivo });

    // Origen de campaña (utm_*): solo para la hoja; nunca bloquea la inscripción.
    const origen = leerOrigen(entrada);
    const inscripcion = await crearInscripcion(store, curso, v.datos, { id: randomUUID(), evento: randomUUID(), origen });
    const pref = await preferenceApi().create({
      body: cuerpoPreferencia({ curso, inscripcion, base: baseUrl(req), titulo: curso.tituloCorto || curso.titulo })
    });
    const init = pref.init_point || pref.sandbox_init_point;
    if (!init) throw new Error('Preferencia sin init_point');
    console.log('curso-inscripcion: preferencia creada', { inscripcion: inscripcion.id, edicion: inscripcion.claveEdicion, almacen: nombreAlmacen(contextoDe(context)) });
    return esJson
      ? json(200, { init_point: init })
      : new Response(null, { status: 303, headers: { Location: init, 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('curso-inscripcion: error', err?.message || err);
    return responder(esJson, formulario, 502, { error: 'pago' });
  }
};

function responder(esJson, formulario, status, cuerpo) {
  if (esJson || !formulario) return json(status, cuerpo);
  return new Response(null, {
    status: 303,
    headers: { Location: `${formulario}?error=${encodeURIComponent(cuerpo.error)}`, 'Cache-Control': 'no-store' }
  });
}

function json(status, cuerpo) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'content-type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
