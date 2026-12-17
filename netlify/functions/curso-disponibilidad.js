// curso-disponibilidad: ¿se puede inscribir ahora? La página es estática; este
// endpoint le dice al navegador si ya cerró (fecha) o se llenó el cupo interno.
// GET ?curso=<clave> → { abierto: boolean }. El cupo no se revela.
import { almacen } from '../lib/cursos-servicios.js';
import { disponibilidad } from '../lib/cursos-registro.js';
import { cursoPorClave } from '../../src/data/cursos/index.ts';

export const handler = async (event) => {
  const curso = cursoPorClave(String(event.queryStringParameters?.curso || ''));
  if (!curso) return json(404, { abierto: false });
  try {
    const d = await disponibilidad(almacen(event), curso);
    return json(200, { abierto: d.abierto });
  } catch (err) {
    console.error('curso-disponibilidad: error', err?.message || err);
    // Ante la duda no se cierra la página: curso-inscripcion vuelve a verificar.
    return json(200, { abierto: true, verificado: false });
  }
};

function json(status, cuerpo) {
  return { statusCode: status, headers: { 'content-type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(cuerpo) };
}
