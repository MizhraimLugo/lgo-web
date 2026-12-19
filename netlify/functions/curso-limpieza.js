// curso-limpieza (programada, diaria): borra las inscripciones que se
// quedaron pendientes (nunca se pagaron) después de 30 días. Las pagadas y los
// registros de pago se conservan.
//
// Formato actual de Netlify Functions; el horario está en netlify.toml.
import { almacen } from '../lib/cursos-servicios.js';
import { limpiarPendientes } from '../lib/cursos-registro.js';

export default async () => {
  const borradas = await limpiarPendientes(almacen());
  console.log('curso-limpieza: pendientes borradas', borradas);
  return new Response(JSON.stringify({ borradas }), { status: 200 });
};
