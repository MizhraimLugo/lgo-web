// curso-limpieza (programada, diaria): borra las inscripciones que se
// quedaron pendientes (nunca se pagaron) después de 30 días. Las pagadas y los
// registros de pago se conservan.
//
// Formato actual de Netlify Functions; el horario está en netlify.toml.
import { almacen, contextoDe } from '../lib/cursos-servicios.js';
import { limpiarPendientes } from '../lib/cursos-registro.js';

export default async (_req, context) => {
  const borradas = await limpiarPendientes(almacen({ contexto: contextoDe(context) }));
  console.log('curso-limpieza: pendientes borradas', borradas);
  return new Response(JSON.stringify({ borradas }), { status: 200 });
};
