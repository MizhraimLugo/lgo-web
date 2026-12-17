// curso-limpieza (programada, diaria): borra las inscripciones que se
// quedaron pendientes (nunca se pagaron) después de 30 días. Las pagadas y los
// registros de pago se conservan.
import { almacen } from '../lib/cursos-servicios.js';
import { limpiarPendientes } from '../lib/cursos-registro.js';

export const handler = async (event) => {
  const borradas = await limpiarPendientes(almacen(event));
  console.log('curso-limpieza: pendientes borradas', borradas);
  return { statusCode: 200, body: JSON.stringify({ borradas }) };
};
