// curso-cierre-publicar (programada, diaria): el sitio es estático, así que al
// terminar el día de cierre de una edición se pide una nueva publicación
// (build hook) para que la página ya salga como cerrada. Se dispara una sola
// vez por edición. El navegador ya oculta el botón antes, vía
// curso-disponibilidad; esto deja también el HTML al día.
import { almacen, publicarSitio } from '../lib/cursos-servicios.js';
import { finDeCierre } from '../lib/cursos-registro.js';
import { cursos } from '../../src/data/cursos/index.ts';

export const handler = async (event) => {
  const store = almacen(event);
  const ahora = new Date();
  let publicadas = 0;
  for (const curso of cursos) {
    const e = curso.edicion;
    const cierre = e && curso.estado === 'inscripciones-abiertas' ? finDeCierre(e) : null;
    if (!cierre || ahora < cierre) continue;
    const llave = `publicado-cierre/${e.clave}`;
    if (await store.get(llave)) continue;
    if (await publicarSitio()) {
      await store.set(llave, { fecha: ahora.toISOString() });
      publicadas++;
    }
  }
  console.log('curso-cierre-publicar:', publicadas ? 'publicación solicitada' : 'nada que publicar');
  return { statusCode: 200, body: JSON.stringify({ publicadas }) };
};
