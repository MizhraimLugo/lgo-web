// ════════════════════════════════════════════════════════════════
//  CURSOS — fuente única
// ════════════════════════════════════════════════════════════════
//
// Un archivo por curso. De aquí leen la página del curso
// (/cursos/[slug]/), el índice /cursos/, las tarjetas del inicio y, más
// adelante, las plantillas de correo (OT-3).
//
// Para cambiar precio, fecha, cupo, temario o condiciones: editar solo el
// archivo del curso (p. ej. deducciones.ts). Para agregar un curso: crear su
// archivo y sumarlo a la lista de abajo (el orden es el de las tarjetas).

import { deducciones } from './deducciones.ts';
import { marca } from './marca.ts';
import { contratos } from './contratos.ts';
import { cobrarte } from './cobrarte.ts';
import { checklist } from './checklist.ts';
import type { Curso } from './tipos.ts';

export type {
  Curso, EstadoCurso, Edicion, Precio, Formato, Bono, Instructor, Pregunta, PuntoTemario, PaginaComercial, Recordatorio
} from './tipos.ts';
export * from './formato.ts';
export * from './comercial.ts';
export * from './inscripcion.ts';
export * from './calendario.ts';

export const cursos: Curso[] = [deducciones, marca, contratos, cobrarte, checklist];

export const urlCurso = (curso: Curso): string => `/cursos/${curso.slug}/`;

export const cursoPorClave = (clave: string): Curso | undefined =>
  cursos.find((c) => c.clave === clave);
