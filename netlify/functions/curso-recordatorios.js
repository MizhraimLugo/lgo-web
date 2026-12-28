// curso-recordatorios (programada, cada hora): envía los recordatorios previos
// a la sesión (OT-3) a los inscritos pagados. Las fechas salen de
// `edicion.recordatorios` de cada curso (src/data/cursos/); cada inscrito
// recibe cada recordatorio una sola vez. El de una hora antes lleva el enlace
// de la videollamada (CURSOS_ENLACE_SESION); si falta, no se envía y se avisa
// a contacto@lgo.mx una sola vez.
//
// Formato actual de Netlify Functions; el horario está en netlify.toml.
import { almacen, contextoDe, depsCorreos } from '../lib/cursos-servicios.js';
import { enviarRecordatorios, recordatoriosVencidos } from '../lib/cursos-correos.js';
import { cursos } from '../../src/data/cursos/index.ts';

export default async (_req, context) => {
  const ahora = new Date();
  const store = almacen({ contexto: contextoDe(context) });
  const resultado = {};
  for (const curso of cursos) {
    if (!curso.edicion || !recordatoriosVencidos(curso, ahora).length) continue;
    try {
      resultado[curso.edicion.clave] = await enviarRecordatorios(
        depsCorreos({ contexto: contextoDe(context), store }),
        curso,
        ahora,
        { enlaceSesion: (process.env.CURSOS_ENLACE_SESION || '').trim() }
      );
    } catch (err) {
      console.error('curso-recordatorios: error', curso.edicion.clave, err?.message || err);
      resultado[curso.edicion.clave] = { error: true };
    }
  }
  console.log('curso-recordatorios:', resultado);
  return new Response(JSON.stringify(resultado), { status: 200 });
};
