// Archivo de calendario (.ics, RFC 5545) de la sesión de un curso, para el
// botón "Agregar a mi calendario" de la página de pago aprobado (OT-2).
// Fecha y hora salen de la edición; no lleva el enlace de la videollamada
// (se envía por correo unos días antes).

import type { Curso, Edicion } from './tipos.ts';
import { instanteISO } from './formato.ts';

/** "20270225T230000Z" */
function utc(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Escapa texto según RFC 5545 (barra, punto y coma, coma, saltos). */
function texto(t: string): string {
  return t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Contenido .ics de la sesión. Líneas con CRLF, como pide el formato. */
export function icsSesion(curso: Curso & { edicion: Edicion }, dominio: string): string {
  const e = curso.edicion;
  const lineas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Grupo LGO//Cursos//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.clave}@${dominio}`,
    `DTSTAMP:${utc(`${curso.actualizado}T00:00:00Z`)}`,
    `DTSTART:${utc(instanteISO(e, e.horaInicio))}`,
    `DTEND:${utc(instanteISO(e, e.horaFin))}`,
    `SUMMARY:${texto(curso.tituloCorto)}`,
    `LOCATION:${texto(curso.formato.texto)}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ];
  return lineas.join('\r\n') + '\r\n';
}
