// ════════════════════════════════════════════════════════════════
//  CORREOS AL ALUMNO — lógica de negocio (OT-3)
// ════════════════════════════════════════════════════════════════
//
// Sin dependencias de red, igual que cursos-registro.js: recibe el almacén,
// el envío de correo, el registro y el aviso interno como parámetros, y
// cursos-correos.test.mjs la ejercita completa con dobles en memoria.
//
//  · Confirmación de lugar: una sola vez por pago aprobado. La dispara
//    procesarPago (cursos-registro.js) a través de alAprobarInscripcion, que
//    ya garantiza una sola llamada por pago aunque el webhook se repita.
//  · Recordatorios: los envía la función programada curso-recordatorios. Cada
//    inscrito pagado recibe cada recordatorio una sola vez: el envío se
//    "reclama" con escritura condicional sobre su inscripción.
//  · Cada envío y cada error se anotan en "Registro de automatización" con el
//    identificador de inscripción, nunca con el correo del alumno.
//  · Textos: OT-3 v1.3 (21-dic-2026), con las reglas de comunicación de Edgar
//    (sin emojis; firma institucional sin nombre ni datos de contacto;
//    documentos solo a contacto@lgo.mx).

import {
  duracion,
  rangoHorario,
  fechaCorta,
  fechaLarga,
  horaTexto,
  instanteISO,
  montoCorto,
  ZONAS
} from '../../src/data/cursos/formato.ts';
import { urlPaginaCalendario } from '../../src/data/cursos/inscripcion.ts';
import { business } from '../../src/data/business.ts';
import { PREFIJO_INSCRIPCION } from './cursos-registro.js';

export const AUTOMATIZACION = 'OT-3 Correos al alumno';

/** Intentos por correo antes de avisar a contacto@lgo.mx. */
export const MAX_INTENTOS = 3;

/** Un reclamo "enviando" más viejo que esto se considera abandonado. */
export const RECLAMO_VENCE_MS = 15 * 60 * 1000;

const FIRMA = 'Atentamente,\nLGO Abogados & Consultores\nDivisión Legal de Grupo LGO';
const AVISO_GENERAL = 'El contenido del curso es general; la situación de cada contribuyente se revisa caso por caso.';

// ── Datos para las plantillas ───────────────────────────────────

/** "Almendra" a partir de "almendra magallón". */
export function primerNombre(nombre) {
  const p = String(nombre || '').trim().split(/\s+/)[0] || '';
  return p ? p[0].toLocaleUpperCase('es-MX') + p.slice(1) : '';
}

const saludo = (inscripcion) => {
  const n = primerNombre(inscripcion?.nombre);
  return n ? `Hola, ${n}:` : 'Hola:';
};

/** URL completa de la página para agregar la sesión al calendario. */
export const enlaceCalendario = (curso) => `${business.url}${urlPaginaCalendario(curso.slug)}`;

const horaInicio = (e) => horaTexto(e.horaInicio);
const zonaNombre = (e) => ZONAS[e.zonaHoraria]?.nombre || e.zonaHoraria;
const diaSemana = (e) => fechaLarga(e.fechaISO).split(' ')[0].toLowerCase();

/** ¿Este consecutivo recibe el bono? */
export const tieneBono = (curso, consecutivo) =>
  !!curso.edicion?.bono && Number.isInteger(consecutivo) && consecutivo >= 1 && consecutivo <= curso.edicion.bono.limite;

// ── Plantillas ──────────────────────────────────────────────────

/**
 * Asunto y texto de una plantilla.
 * nombre: 'confirmacion' | 'tres-dias' | 'un-dia' | 'una-hora'.
 */
export function plantilla(nombre, { curso, inscripcion, consecutivo, enlaceSesion }) {
  const e = curso.edicion;
  const titulo = curso.tituloCorto;
  const precio = montoCorto(curso.precio);

  if (nombre === 'confirmacion') {
    const parrafos = [
      saludo(inscripcion),
      `Tu lugar en "${titulo}" está confirmado. Recibimos tu pago de ${precio}.`,
      `Sesión ${curso.formato.texto.toLowerCase()}\n${fechaLarga(e.fechaISO)}, ${rangoHorario(e.horaInicio, e.horaFin)}, hora del ${zonaNombre(e)}.\nAgrega la sesión a tu calendario: ${enlaceCalendario(curso)}`,
      'El enlace para entrar te llega por este medio el día de la sesión, una hora antes. La sesión queda grabada y la grabación completa es tuya, aunque no puedas asistir.'
    ];
    if (tieneBono(curso, consecutivo)) {
      parrafos.push(`Eres de los primeros ${e.bono.limite} inscritos: tienes ${e.bono.texto} con el Lic. ${curso.instructor.nombre}.${e.bono.agenda ? ` ${e.bono.agenda}` : ''}`);
    }
    if (inscripcion?.factura === 'si') {
      parrafos.push(`Para tu factura, envía a ${business.email} un correo con el asunto "Factura curso ${titulo}" y dos datos: tu Constancia de Situación Fiscal en PDF y el uso de CFDI que necesitas. No la envíes por WhatsApp.`);
    }
    parrafos.push(
      `Si después del curso contratas tu contabilidad o una revisión con Grupo LGO dentro de los 60 días siguientes, los ${precio} se descuentan de tu primera factura.`,
      `Cualquier duda, responde a este correo o escríbenos por WhatsApp al ${business.phone}.`,
      FIRMA,
      AVISO_GENERAL
    );
    return { asunto: `Tu lugar está confirmado · ${titulo}`, texto: parrafos.join('\n\n') };
  }

  if (nombre === 'tres-dias') {
    return {
      asunto: `Faltan 3 días · ${titulo}`,
      texto: [
        saludo(inscripcion),
        `El ${diaSemana(e)} ${fechaCorta(e.fechaISO)} a las ${horaInicio(e)} (${zonaNombre(e)}) es la sesión. Para aprovecharla, ten a la mano algunas facturas de gastos de tu negocio de los últimos meses: en clase aprendes a revisarlas.`,
        `El enlace para entrar te llega el ${diaSemana(e)} una hora antes. Si no la tienes en tu calendario: ${enlaceCalendario(curso)}`,
        FIRMA
      ].join('\n\n')
    };
  }

  if (nombre === 'un-dia') {
    return {
      asunto: `Mañana es la sesión · ${titulo}`,
      texto: [
        saludo(inscripcion),
        `Te esperamos mañana ${fechaCorta(e.fechaISO)}, de ${rangoHorario(e.horaInicio, e.horaFin)} (${zonaNombre(e)}). Son ${duracion(e)} con una pausa. Conéctate desde una computadora si puedes, para ver bien los ejemplos.`,
        'El enlace te llega mañana una hora antes.',
        FIRMA
      ].join('\n\n')
    };
  }

  if (nombre === 'una-hora') {
    if (!enlaceSesion) throw new Error('Falta el enlace de la sesión');
    return {
      asunto: `En una hora empezamos · ${titulo}`,
      texto: [
        saludo(inscripcion),
        `En una hora empezamos. Entra aquí: ${enlaceSesion}`,
        `Abrimos la sala 10 minutos antes. Si algo falla con el enlace, escríbenos por WhatsApp al ${business.phone}.`,
        FIRMA
      ].join('\n\n')
    };
  }

  throw new Error(`Plantilla desconocida: ${nombre}`);
}

// ── Registro ────────────────────────────────────────────────────

/** "2027-02-22 10:00" en la zona de la edición (desfase fijo). */
export function fechaHoraLocal(d, zonaHoraria = 'America/Mexico_City') {
  const desfase = ZONAS[zonaHoraria]?.desfase || '-06:00';
  const [h, m] = desfase.slice(1).split(':').map(Number);
  const signo = desfase[0] === '-' ? -1 : 1;
  const local = new Date(d.getTime() + signo * (h * 60 + m) * 60000);
  return local.toISOString().slice(0, 16).replace('T', ' ');
}

/** Fila para "Registro de automatización" (mismas columnas que la hoja). */
export function filaRegistro({ ahora, curso, plantilla: p, inscripcionId, ok, error, notas }) {
  return [
    fechaHoraLocal(ahora, curso?.edicion?.zonaHoraria),
    curso?.edicion?.clave || '',
    AUTOMATIZACION,
    p,
    inscripcionId || '',
    ok ? 'Enviado' : 'Error',
    ok ? '' : String(error || '').slice(0, 300),
    '',
    notas || ''
  ];
}

// ── Envío con reintentos ────────────────────────────────────────

/**
 * Envía un correo al alumno con hasta `intentos` intentos inmediatos.
 * Devuelve { ok: true } o { ok: false, error }.
 */
async function enviarConReintentos(correo, mensaje, intentos) {
  let ultimo;
  for (let i = 0; i < intentos; i++) {
    try {
      await correo(mensaje);
      return { ok: true };
    } catch (err) {
      ultimo = err?.message || String(err);
    }
  }
  return { ok: false, error: ultimo };
}

const anotar = async (registro, fila) => {
  try { await registro(fila); } catch (err) { console.error('cursos-correos: no se pudo anotar en el registro', err?.message || err); }
};

// ── Confirmación ────────────────────────────────────────────────

/**
 * Correo de confirmación de lugar. deps: { correo, registro, aviso, notas? }.
 * info: { curso, inscripcion, consecutivo }. Hasta MAX_INTENTOS intentos; si
 * todos fallan, avisa a contacto@lgo.mx y lanza el error (procesarPago lo
 * registra). Ya no se reintenta solo: con la fila escrita, procesarPago trata
 * otra notificación del mismo pago como repetida. Sigue el reenvío manual.
 */
export async function enviarConfirmacion(deps, info, ahora = new Date()) {
  const { curso, inscripcion, consecutivo } = info;
  const { asunto, texto } = plantilla('confirmacion', { curso, inscripcion, consecutivo });
  const r = await enviarConReintentos(deps.correo, { para: inscripcion.correo, asunto, texto }, MAX_INTENTOS);
  await anotar(deps.registro, filaRegistro({
    ahora, curso, plantilla: 'confirmacion', inscripcionId: inscripcion.id, ok: r.ok, error: r.error, notas: deps.notas
  }));
  if (!r.ok) {
    await deps.aviso(
      `Correo no enviado · ${curso.edicion.clave} · confirmación`,
      `No se pudo enviar la confirmación de lugar después de ${MAX_INTENTOS} intentos (${r.error}).\nIdentificador de inscripción: ${inscripcion.id}\nConsecutivo: ${consecutivo ?? ''}\n\nSe puede reenviar a mano con la función curso-reenviar.`
    ).catch(() => {});
    throw new Error(`confirmación no enviada: ${r.error}`);
  }
  return { ok: true };
}

// ── Recordatorios ───────────────────────────────────────────────

/** Momento programado de un recordatorio (Date). */
export function momentoRecordatorio(edicion, r) {
  if (Number.isFinite(r.minutosAntes)) {
    return new Date(new Date(instanteISO(edicion, edicion.horaInicio)).getTime() - r.minutosAntes * 60000);
  }
  const [a, m, d] = edicion.fechaISO.split('-').map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d - (r.diasAntes || 0))).toISOString().slice(0, 10);
  return new Date(instanteISO({ ...edicion, fechaISO: dia }, r.hora || '10:00'));
}

/** Recordatorios que ya tocan y cuya sesión no ha empezado. */
export function recordatoriosVencidos(curso, ahora = new Date()) {
  const e = curso.edicion;
  if (!e?.recordatorios?.length) return [];
  const inicio = new Date(instanteISO(e, e.horaInicio));
  if (ahora >= inicio) return [];
  return e.recordatorios
    .map((r) => ({ ...r, momento: momentoRecordatorio(e, r) }))
    .filter((r) => r.momento <= ahora);
}

/**
 * Envía los recordatorios que ya tocan a los inscritos pagados de la edición.
 * deps: { store, correo, registro, aviso, notas? }. opciones: { enlaceSesion }.
 * Devuelve { enviados, errores, omitidos, sinEnlace }.
 */
export async function enviarRecordatorios(deps, curso, ahora = new Date(), opciones = {}) {
  const { store } = deps;
  const e = curso.edicion;
  const res = { enviados: 0, errores: 0, omitidos: 0, sinEnlace: false };
  const vencidos = recordatoriosVencidos(curso, ahora);
  if (!vencidos.length) return res;

  const llaves = await store.list(PREFIJO_INSCRIPCION);

  for (const r of vencidos) {
    if (r.clave === 'una-hora' && !opciones.enlaceSesion) {
      res.sinEnlace = true;
      // Un solo aviso por edición, aunque la función corra varias veces.
      if (await store.setIfNew(`correos/sin-enlace/${e.clave}`, { aviso: ahora.toISOString() })) {
        await anotar(deps.registro, filaRegistro({ ahora, curso, plantilla: r.clave, ok: false, error: 'Falta el enlace de la videollamada (CURSOS_ENLACE_SESION)', notas: deps.notas }));
        await deps.aviso(
          `Falta el enlace de la sesión · ${e.clave}`,
          'Es hora de mandar el recordatorio de una hora antes y no está cargado el enlace de la videollamada (variable CURSOS_ENLACE_SESION en Netlify). No se envió a nadie.\n\nCarga el enlace y vuelve a publicar: la función revisa cada hora mientras la sesión no empiece.'
        ).catch(() => {});
      }
      continue;
    }

    for (const llave of llaves) {
      const reg = await store.get(llave);
      const insc = reg?.data;
      if (!insc || insc.estado !== 'pagada' || insc.claveEdicion !== e.clave) continue;
      // Inscrito después de la hora del recordatorio: su confirmación ya
      // trae fecha, hora y calendario.
      if (insc.pagado && new Date(insc.pagado) > r.momento) { res.omitidos++; continue; }

      const previo = insc.correos?.[r.clave];
      if (previo?.estado === 'enviado') continue;
      if ((previo?.intentos || 0) >= MAX_INTENTOS) continue;
      if (previo?.estado === 'enviando' && ahora - new Date(previo.desde) < RECLAMO_VENCE_MS) continue;

      // Reclamar el envío: si otra invocación se adelantó, no se duplica.
      const intentos = (previo?.intentos || 0) + 1;
      const reclamado = { ...insc, correos: { ...insc.correos, [r.clave]: { estado: 'enviando', desde: ahora.toISOString(), intentos } } };
      if (!(await store.setIfMatch(llave, reclamado, reg.etag))) continue;

      let mensaje;
      let envio;
      try {
        mensaje = plantilla(r.clave, { curso, inscripcion: insc, enlaceSesion: opciones.enlaceSesion });
        envio = await enviarConReintentos(deps.correo, { para: insc.correo, ...mensaje }, 1);
      } catch (err) {
        envio = { ok: false, error: err?.message || String(err) };
      }

      const estado = envio.ok
        ? { estado: 'enviado', enviado: ahora.toISOString(), intentos }
        : { estado: 'error', error: String(envio.error).slice(0, 200), desde: ahora.toISOString(), intentos };
      await store.set(llave, { ...reclamado, correos: { ...reclamado.correos, [r.clave]: estado } });
      await anotar(deps.registro, filaRegistro({ ahora, curso, plantilla: r.clave, inscripcionId: insc.id, ok: envio.ok, error: envio.error, notas: deps.notas }));

      if (envio.ok) { res.enviados++; continue; }
      res.errores++;
      if (intentos >= MAX_INTENTOS) {
        await deps.aviso(
          `Correo no enviado · ${e.clave} · ${r.clave}`,
          `El recordatorio "${r.clave}" no se pudo enviar después de ${MAX_INTENTOS} intentos (${envio.error}).\nIdentificador de inscripción: ${insc.id}\n\nNo se vuelve a intentar en automático.`
        ).catch(() => {});
      }
    }
  }
  return res;
}
