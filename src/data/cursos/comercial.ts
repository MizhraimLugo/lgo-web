// Página comercial de un curso: marcadores, vigencia de inscripciones,
// botón de inscripción y datos estructurados (Course, Event, FAQPage).
//
// Todo se calcula al compilar con los datos del archivo del curso: cambiar
// precio, fecha o bono ahí cambia la página y los datos estructurados.

import type { Curso, Edicion, PaginaComercial, Precio } from './tipos.ts';
import {
  aceptaPago,
  cierrePasado,
  diaSemana,
  duracion,
  edicionPasada,
  fechaCorta,
  fechaLarga,
  finCierreISO,
  horaTexto,
  horarioConZona,
  instanteISO,
  montoCorto,
  muestraEdicion,
  rangoHorario,
  textoInstructor
} from './formato.ts';

type CursoComercial = Curso & { comercial: PaginaComercial };

export const tieneComercial = (curso: Curso): curso is CursoComercial => !!curso.comercial;

/** Marcadores que dependen de la edición: un texto que los usa se oculta
 *  cuando las inscripciones ya no están vigentes. */
const MARCADORES_DE_EDICION = [
  'dia', 'diaSemana', 'fechaLarga', 'horaInicio', 'horario', 'horarioZona',
  'cierre', 'bonoLimite', 'bonoTexto'
];

/** "16 de diciembre de 2026" */
function fechaSinDia(fechaISO: string): string {
  return fechaLarga(fechaISO).replace(/^\S+ /, '');
}

/**
 * Inscripciones vigentes: el curso muestra edición (no está en lista de
 * espera), la sesión no ha terminado y el último día de inscripciones no ha
 * pasado. Se evalúa al compilar: el sitio es estático.
 */
export function inscripcionVigente(
  curso: Curso,
  ahora: Date = new Date()
): curso is Curso & { edicion: Edicion; precio: Precio } {
  if (!muestraEdicion(curso)) return false;
  return !edicionPasada(curso.edicion, ahora) && !cierrePasado(curso.edicion, ahora);
}

/** Valores de los marcadores para un curso. */
export function valores(curso: Curso): Record<string, string> {
  const v: Record<string, string> = {
    actualizado: fechaSinDia(curso.actualizado)
  };
  v.tituloCorto = curso.tituloCorto;
  if (curso.instructor) v.instructor = textoInstructor(curso.instructor);
  if (curso.precio) v.precio = montoCorto(curso.precio);
  const e = curso.edicion;
  if (e) {
    v.dia = fechaCorta(e.fechaISO);
    v.diaSemana = diaSemana(e.fechaISO);
    v.fechaLarga = fechaLarga(e.fechaISO);
    v.horaInicio = horaTexto(e.horaInicio);
    v.horario = rangoHorario(e.horaInicio, e.horaFin);
    v.horarioZona = horarioConZona(e);
    v.duracion = duracion(e);
    if (e.cierreInscripcionesISO) v.cierre = fechaCorta(e.cierreInscripcionesISO);
    if (e.bono) {
      v.bonoLimite = String(e.bono.limite);
      v.bonoTexto = e.bono.texto;
    }
  }
  return v;
}

/** Llena los marcadores. Falla el build si alguno no tiene valor. */
export function rellenar(texto: string, curso: Curso): string {
  const v = valores(curso);
  return texto.replace(/\{(\w+)\}/g, (_, clave: string) => {
    if (!(clave in v)) {
      throw new Error(`Marcador sin valor en el curso ${curso.clave}: {${clave}}`);
    }
    return v[clave];
  });
}

/** True si el texto depende de la edición (fecha, cierre o bono). */
export function dependeDeEdicion(texto: string): boolean {
  return MARCADORES_DE_EDICION.some((m) => texto.includes(`{${m}}`));
}

/**
 * Prepara una lista de textos: quita los que dependen de la edición cuando
 * las inscripciones no están vigentes y llena los marcadores del resto.
 */
export function textos(lista: string[], curso: Curso, vigente: boolean): string[] {
  return lista.filter((t) => vigente || !dependeDeEdicion(t)).map((t) => rellenar(t, curso));
}

/** Liga del botón de inscripción: el pago si ya existe (OT-2); si no,
 *  WhatsApp con el mensaje precargado. */
export function enlaceInscripcion(curso: CursoComercial, whatsappUrl: string): {
  href: string;
  externo: boolean;
} {
  if (aceptaPago(curso) && curso.edicion?.enlacePago) {
    return { href: curso.edicion.enlacePago, externo: false };
  }
  return { href: enlaceWhatsapp(curso, whatsappUrl), externo: true };
}

export function enlaceWhatsapp(curso: CursoComercial, whatsappUrl: string): string {
  const mensaje = rellenar(curso.comercial.mensajeWhatsapp, curso);
  return `${whatsappUrl}?text=${encodeURIComponent(mensaje)}`;
}

/** Subtítulo completo, tal como se ve: "Deducciones que sí cuentan: en 3 horas…" */
export function subtituloTexto(curso: CursoComercial): string {
  const s = curso.comercial.subtitulo;
  return rellenar(`${s.nombre} ${s.texto}`, curso);
}

/** Meta descripción: la del curso si las inscripciones siguen vigentes; si
 *  no, el subtítulo (la de la OT-7 anuncia fecha y precio). */
export function descripcionSeo(curso: CursoComercial, vigente: boolean): string {
  const d = curso.comercial.seo.descripcion;
  return vigente || !dependeDeEdicion(d) ? rellenar(d, curso) : subtituloTexto(curso);
}

type Sitio = {
  /** URL absoluta del sitio, sin diagonal final. */
  url: string;
  /** Nombre de la organización que organiza. */
  organizacion: string;
};

/** Persona que imparte, para Event y CourseInstance. */
function persona(curso: Curso, sitio: Sitio) {
  if (!curso.instructor) return undefined;
  return {
    '@type': 'Person',
    name: curso.instructor.nombre,
    jobTitle: curso.instructor.cargo,
    worksFor: { '@id': `${sitio.url}/#organization` }
  };
}

/**
 * Datos estructurados de la página comercial: Course (con CourseInstance),
 * Event y FAQPage. Con inscripciones no vigentes quedan solo Course sin
 * fechas ni oferta, y FAQPage. Usan los mismos valores que la pantalla.
 */
export function jsonLdComercial(
  curso: CursoComercial,
  sitio: Sitio,
  opciones: { path: string; imagen: string; vigente: boolean }
): Record<string, unknown>[] {
  const url = sitio.url + opciones.path;
  const imagen = sitio.url + opciones.imagen;
  const modo = curso.formato.tipo === 'presencial' ? 'onsite' : 'online';
  const imparte = persona(curso, sitio);
  const organizador = { '@id': `${sitio.url}/#organization` };

  const course: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: curso.titulo,
    description: subtituloTexto(curso),
    url,
    image: imagen,
    provider: organizador,
    inLanguage: 'es-MX',
    educationalLevel: curso.publico
  };

  const salida: Record<string, unknown>[] = [course];

  if (opciones.vigente && muestraEdicion(curso)) {
    const e = curso.edicion;
    const inicio = instanteISO(e, e.horaInicio);
    const fin = instanteISO(e, e.horaFin);
    const precio = curso.precio.monto;
    const oferta = {
      '@type': 'Offer',
      price: precio,
      priceCurrency: curso.precio.moneda,
      availability: 'https://schema.org/InStock',
      url,
      ...(finCierreISO(e) ? { validThrough: finCierreISO(e) } : {})
    };

    course.offers = { ...oferta, category: 'Paid' };
    course.hasCourseInstance = {
      '@type': 'CourseInstance',
      courseMode: modo,
      startDate: inicio,
      endDate: fin,
      ...(modo === 'online' ? { location: { '@type': 'VirtualLocation', url } } : {}),
      ...(imparte ? { instructor: imparte } : {})
    };

    salida.push({
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: curso.tituloCorto,
      description: subtituloTexto(curso),
      url,
      image: [imagen],
      startDate: inicio,
      endDate: fin,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode:
        modo === 'online'
          ? 'https://schema.org/OnlineEventAttendanceMode'
          : 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'VirtualLocation', url },
      inLanguage: 'es-MX',
      organizer: {
        '@type': 'Organization',
        '@id': `${sitio.url}/#organization`,
        name: sitio.organizacion,
        url: sitio.url + '/'
      },
      ...(imparte ? { performer: imparte } : {}),
      offers: oferta
    });
  } else {
    course.hasCourseInstance = { '@type': 'CourseInstance', courseMode: modo };
  }

  const p = curso.comercial.preguntas;
  salida.push({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url,
    dateModified: curso.actualizado,
    mainEntity: [...p.deducciones, ...p.curso].map((q) => ({
      '@type': 'Question',
      name: rellenar(q.pregunta, curso),
      acceptedAnswer: { '@type': 'Answer', text: rellenar(q.respuesta, curso) }
    }))
  });

  return salida;
}
