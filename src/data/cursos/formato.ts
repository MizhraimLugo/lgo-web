// Funciones que convierten los datos de un curso en los textos que se ven en
// pantalla y en el JSON-LD. Así, cambiar fecha, hora o precio en el archivo del
// curso cambia la página, las tarjetas y los datos estructurados a la vez.
//
// "Ya pasó" se calcula contra el momento del build: el sitio es estático, así
// que la etiqueta se actualiza cuando se vuelve a publicar.

import type { Curso, Edicion, Instructor, Precio } from './tipos.ts';

/** Zonas horarias admitidas: nombre que se muestra y desfase UTC fijo
 *  (México no aplica horario de verano desde 2022). */
export const ZONAS: Record<string, { nombre: string; desfase: string }> = {
  'America/Mexico_City': { nombre: 'centro de México', desfase: '-06:00' }
};

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

function zona(edicion: Edicion) {
  const z = ZONAS[edicion.zonaHoraria];
  if (!z) throw new Error(`Zona horaria sin configurar en cursos/formato.ts: ${edicion.zonaHoraria}`);
  return z;
}

function partesFecha(fechaISO: string) {
  const [a, m, d] = fechaISO.split('-').map(Number);
  const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return { a, m, d, diaSemana };
}

/** "Jueves 25 de febrero de 2027" */
export function fechaLarga(fechaISO: string): string {
  const { a, m, d, diaSemana } = partesFecha(fechaISO);
  const dia = DIAS[diaSemana];
  return `${dia[0].toUpperCase()}${dia.slice(1)} ${d} de ${MESES[m - 1]} de ${a}`;
}

/** "25 de febrero" */
export function fechaCorta(fechaISO: string): string {
  const { m, d } = partesFecha(fechaISO);
  return `${d} de ${MESES[m - 1]}`;
}

function hora12(hhmm: string) {
  const [h, min] = hhmm.split(':').map(Number);
  const meridiano = h < 12 ? 'a.m.' : 'p.m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { texto: `${h12}:${String(min).padStart(2, '0')}`, meridiano };
}

/** "5:00 a 8:00 p.m." · "11:00 a.m. a 1:00 p.m." */
export function rangoHorario(inicio: string, fin: string): string {
  const i = hora12(inicio);
  const f = hora12(fin);
  return i.meridiano === f.meridiano
    ? `${i.texto} a ${f.texto} ${f.meridiano}`
    : `${i.texto} ${i.meridiano} a ${f.texto} ${f.meridiano}`;
}

/** "5:00 p.m." */
export function horaTexto(hhmm: string): string {
  const h = hora12(hhmm);
  return `${h.texto} ${h.meridiano}`;
}

/** "jueves" */
export function diaSemana(fechaISO: string): string {
  return DIAS[partesFecha(fechaISO).diaSemana];
}

/** Duración de la sesión: "3 horas", "1 hora", "2 horas 30 minutos". */
export function duracion(edicion: Edicion): string {
  const minutos = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const total = minutos(edicion.horaFin) - minutos(edicion.horaInicio);
  const h = Math.floor(total / 60);
  const m = total % 60;
  const horas = h === 1 ? '1 hora' : `${h} horas`;
  if (m === 0) return horas;
  return h === 0 ? `${m} minutos` : `${horas} ${m} minutos`;
}

/** "Edgar Lugo, Socio Director de Grupo LGO" */
export function textoInstructor(instructor: Instructor): string {
  return `${instructor.nombre}, ${instructor.cargo} de ${instructor.organizacion}`;
}

/** "5:00 a 8:00 p.m., hora del centro de México" */
export function horarioConZona(edicion: Edicion): string {
  return `${rangoHorario(edicion.horaInicio, edicion.horaFin)}, hora del ${zona(edicion).nombre}`;
}

/** Fecha y hora ISO 8601 con desfase: "2027-02-25T17:00:00-06:00" */
export function instanteISO(edicion: Edicion, hora: string): string {
  return `${edicion.fechaISO}T${hora}:00${zona(edicion).desfase}`;
}

/** "$450" */
export function montoCorto(precio: Precio): string {
  return `$${precio.monto.toLocaleString('es-MX')}`;
}

/** "$450 MXN, IVA incluido" */
export function precioTexto(precio: Precio): string {
  const base = `${montoCorto(precio)} ${precio.moneda}`;
  return precio.ivaIncluido ? `${base}, IVA incluido` : base;
}

/** Fin del último día de inscripciones, ISO con desfase. */
export function finCierreISO(edicion: Edicion): string | undefined {
  if (!edicion.cierreInscripcionesISO) return undefined;
  return `${edicion.cierreInscripcionesISO}T23:59:59${zona(edicion).desfase}`;
}

/** True si el último día de inscripciones ya terminó respecto a `ahora`. */
export function cierrePasado(edicion: Edicion, ahora: Date = new Date()): boolean {
  const fin = finCierreISO(edicion);
  return fin ? Date.parse(fin) <= ahora.getTime() : false;
}

/** True si la sesión ya terminó respecto a `ahora`. */
export function edicionPasada(edicion: Edicion, ahora: Date = new Date()): boolean {
  return Date.parse(instanteISO(edicion, edicion.horaFin)) <= ahora.getTime();
}

/** La edición y el precio se muestran en todos los estados salvo lista-espera. */
export function muestraEdicion(
  curso: Curso
): curso is Curso & { edicion: Edicion; precio: Precio } {
  return curso.estado !== 'lista-espera' && !!curso.edicion && !!curso.precio;
}

/** Botón de pago: solo con inscripciones abiertas y liga de pago (OT-2). */
export function aceptaPago(curso: Curso): boolean {
  return curso.estado === 'inscripciones-abiertas' && muestraEdicion(curso) && !!curso.edicion.enlacePago;
}

/** Etiqueta del encabezado de la página del curso.
 *  "En vivo por videollamada · Jueves 25 de febrero de 2027 · 5:00 a 8:00 p.m. (centro de México)" */
export function etiquetaPagina(curso: Curso, ahora: Date = new Date()): string {
  if (!muestraEdicion(curso)) return curso.etiquetaListaEspera;
  const e = curso.edicion;
  if (edicionPasada(e, ahora)) return curso.formato.texto;
  return `${curso.formato.texto} · ${fechaLarga(e.fechaISO)} · ${rangoHorario(e.horaInicio, e.horaFin)} (${zona(e).nombre})`;
}

/** Etiqueta de la tarjeta. "En vivo · 25 de febrero" */
export function etiquetaTarjeta(curso: Curso, ahora: Date = new Date()): string {
  if (!muestraEdicion(curso)) return curso.etiquetaListaEspera;
  const e = curso.edicion;
  if (edicionPasada(e, ahora)) return curso.formato.textoCorto;
  return `${curso.formato.textoCorto} · ${fechaCorta(e.fechaISO)}`;
}

/** Texto del botón principal. */
export function textoCta(curso: Curso): string {
  return aceptaPago(curso) && curso.precio ? `Inscribirme · ${montoCorto(curso.precio)}` : curso.cta;
}

/** Filas del bloque de datos clave (vacío en lista-espera). */
export function datosClave(curso: Curso): { etiqueta: string; valor: string }[] {
  if (!muestraEdicion(curso)) return [];
  const e = curso.edicion;
  const filas = [
    { etiqueta: 'Fecha', valor: fechaLarga(e.fechaISO) },
    { etiqueta: 'Horario', valor: horarioConZona(e) },
    { etiqueta: 'Formato', valor: curso.formato.detalle ?? curso.formato.texto },
    { etiqueta: 'Imparte', valor: curso.instructor ? textoInstructor(curso.instructor) : '' },
    { etiqueta: 'Inversión', valor: precioTexto(curso.precio) },
    { etiqueta: 'Cupo', valor: `${e.cupo} lugares` }
  ];
  return filas.filter((f) => f.valor);
}

/** Fragmento JSON-LD de fecha, precio y modalidad (vacío en lista-espera).
 *  Usa los mismos valores que se ven en pantalla. */
export function jsonLdEdicion(curso: Curso): Record<string, unknown> {
  const modo = curso.formato.tipo === 'presencial' ? 'onsite' : 'online';
  if (!muestraEdicion(curso)) {
    return { hasCourseInstance: { '@type': 'CourseInstance', courseMode: modo } };
  }
  const e = curso.edicion;
  return {
    offers: {
      '@type': 'Offer',
      category: 'Paid',
      price: curso.precio.monto,
      priceCurrency: curso.precio.moneda
    },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: modo,
      startDate: instanteISO(e, e.horaInicio),
      endDate: instanteISO(e, e.horaFin),
      ...(modo === 'online' ? { location: { '@type': 'VirtualLocation' } } : {})
    }
  };
}
