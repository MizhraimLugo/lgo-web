// curso-disponibilidad: ¿se puede inscribir ahora? La página es estática; este
// endpoint le dice al navegador si ya cerró (fecha) o se llenó el cupo interno.
// GET ?curso=<clave> → { abierto: boolean }. El cupo no se revela.
//
// Formato actual de Netlify Functions (Request → Response): Blobs queda
// configurado por Netlify con lectura fuerte. Ver cursos-servicios.js.
import { almacen, contextoDe } from '../lib/cursos-servicios.js';
import { disponibilidad } from '../lib/cursos-registro.js';
import { cursoPorClave } from '../../src/data/cursos/index.ts';

export default async (req, context) => {
  const curso = cursoPorClave(String(new URL(req.url).searchParams.get('curso') || ''));
  if (!curso) return json(404, { abierto: false });
  try {
    const d = await disponibilidad(almacen({ contexto: contextoDe(context) }), curso);
    return json(200, { abierto: d.abierto });
  } catch (err) {
    console.error('curso-disponibilidad: error', err?.message || err);
    // Ante la duda no se cierra la página: curso-inscripcion vuelve a verificar.
    return json(200, { abierto: true, verificado: false });
  }
};

function json(status, cuerpo) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'content-type': 'application/json', 'Cache-Control': 'no-store' }
  });
}
