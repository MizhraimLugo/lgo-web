// curso-reenviar: reenvía a mano un correo al alumno (OT-3): la confirmación
// de lugar, para cuando un alumno dice que no le llegó, o un recordatorio,
// para probar las plantillas en una vista previa (las funciones programadas
// no corren en vistas previas). El reenvío no cambia las banderas de los
// recordatorios automáticos.
//
//   POST /.netlify/functions/curso-reenviar
//   Authorization: Bearer <CURSOS_ADMIN_TOKEN>
//   { "inscripcion": "<identificador de inscripción, columna L de Inscritos>",
//     "plantilla": "confirmacion" | "tres-dias" | "un-dia" | "una-hora" }   (opcional; confirmacion)
//
// Solo para inscripciones pagadas. La respuesta no trae datos personales.
// Sin CURSOS_ADMIN_TOKEN la función no hace nada.
import { timingSafeEqual } from 'node:crypto';
import { almacen, contextoDe, depsCorreos } from '../lib/cursos-servicios.js';
import { enviarConfirmacion, filaRegistro, plantilla as armar } from '../lib/cursos-correos.js';
import { PREFIJO_INSCRIPCION } from '../lib/cursos-registro.js';
import { cursos } from '../../src/data/cursos/index.ts';

function autorizado(req) {
  const esperado = process.env.CURSOS_ADMIN_TOKEN || '';
  const dado = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!esperado || esperado.length < 16 || !dado) return false;
  const a = Buffer.from(esperado);
  const b = Buffer.from(dado);
  return a.length === b.length && timingSafeEqual(a, b);
}

const PLANTILLAS = ['confirmacion', 'tres-dias', 'un-dia', 'una-hora'];

const json = (status, cuerpo) => new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { ok: false, msg: 'Método no permitido' });
  if (!autorizado(req)) return json(401, { ok: false, msg: 'no autorizado' });

  let cuerpo = {};
  try { cuerpo = JSON.parse((await req.text()) || '{}'); } catch { /* cuerpo inválido */ }
  const id = String(cuerpo.inscripcion || '');
  const plantilla = String(cuerpo.plantilla || 'confirmacion');
  if (!PLANTILLAS.includes(plantilla)) return json(400, { ok: false, msg: 'plantilla inválida' });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json(400, { ok: false, msg: 'identificador inválido' });

  const store = almacen({ contexto: contextoDe(context) });
  const reg = await store.get(PREFIJO_INSCRIPCION + id);
  const inscripcion = reg?.data;
  if (!inscripcion) return json(404, { ok: false, msg: 'inscripción no encontrada' });
  if (inscripcion.estado !== 'pagada') return json(409, { ok: false, msg: 'la inscripción no está pagada' });
  const curso = cursos.find((c) => c.edicion?.clave === inscripcion.claveEdicion);
  if (!curso) return json(404, { ok: false, msg: 'edición no encontrada' });

  const deps = depsCorreos({ contexto: contextoDe(context), store });
  deps.notas = [deps.notas, 'reenvío manual'].filter(Boolean).join(' · ');
  try {
    if (plantilla === 'confirmacion') {
      await enviarConfirmacion(deps, { curso, inscripcion, consecutivo: inscripcion.consecutivo ?? null });
    } else {
      const ahora = new Date();
      try {
        const m = armar(plantilla, { curso, inscripcion, enlaceSesion: (process.env.CURSOS_ENLACE_SESION || '').trim() });
        await deps.correo({ para: inscripcion.correo, ...m });
        await deps.registro(filaRegistro({ ahora, curso, plantilla, inscripcionId: id, ok: true, notas: deps.notas })).catch(() => {});
      } catch (err) {
        await deps.registro(filaRegistro({ ahora, curso, plantilla, inscripcionId: id, ok: false, error: err?.message, notas: deps.notas })).catch(() => {});
        throw err;
      }
    }
    console.log('curso-reenviar: enviado', { inscripcion: id, plantilla });
    return json(200, { ok: true });
  } catch (err) {
    console.error('curso-reenviar: error', { inscripcion: id, error: err?.message || err });
    return json(502, { ok: false, msg: 'no se pudo enviar' });
  }
};
