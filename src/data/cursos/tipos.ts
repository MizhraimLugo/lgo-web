// Tipos de la fuente única de cursos. Ver README.md de esta carpeta.

/**
 * Estado comercial del curso. Decide qué se muestra:
 * - lista-espera: sin fecha ni precio; botón de lista de espera.
 * - fecha-anunciada: muestra fecha, precio y datos clave; el botón sigue
 *   siendo de lista de espera (todavía no se puede pagar).
 * - inscripciones-abiertas: ya se puede pagar. Solo se usa cuando existe
 *   `edicion.enlacePago` (OT-2). Los correos y la operación leen este estado
 *   como "se puede pagar".
 * - cerrado / grabado: muestran los datos de la edición; botón de lista.
 */
export type EstadoCurso =
  | 'lista-espera'
  | 'fecha-anunciada'
  | 'inscripciones-abiertas'
  | 'cerrado'
  | 'grabado';

export type Formato = {
  /** Clase visual de la insignia y modalidad del JSON-LD. */
  tipo: 'gratuito' | 'online' | 'presencial';
  /** Texto largo, p. ej. "En vivo por videollamada". Etiqueta de la página. */
  texto: string;
  /** Texto corto, p. ej. "En vivo". Etiqueta de la tarjeta. */
  textoCorto: string;
  /** Fila "Formato" del bloque de datos clave. */
  detalle?: string;
};

export type Edicion = {
  /** Clave de la edición, p. ej. CUR-DED-2027-01. */
  clave: string;
  /** Fecha de la sesión, AAAA-MM-DD. */
  fechaISO: string;
  /** HH:MM, 24 horas, en `zonaHoraria`. */
  horaInicio: string;
  horaFin: string;
  /** Zona IANA. Debe existir en ZONAS (formato.ts). */
  zonaHoraria: string;
  cupo: number;
  /** Mínimo de inscritos para abrir la edición. No se muestra. */
  minimo: number;
  /** Fecha de corte de inscripciones, AAAA-MM-DD. No se muestra. */
  fechaCorteISO: string;
  /** Último día de inscripciones, AAAA-MM-DD. Se muestra y va en el
   *  `validThrough` de la oferta. Pasado este día, la página deja solo la
   *  lista de espera. */
  cierreInscripcionesISO?: string;
  /** Bono para los primeros inscritos. Se muestra mientras las
   *  inscripciones siguen vigentes. */
  bono?: Bono;
  /** Liga de pago (OT-2). Sin ella no hay botón de pago. */
  enlacePago?: string;
  /** Recordatorios por correo a los inscritos pagados (OT-3). Los envía la
   *  función programada curso-recordatorios. No se muestran. */
  recordatorios?: Recordatorio[];
};

/** Recordatorio previo a la sesión (OT-3). Se programa con `diasAntes` +
 *  `hora` (en la zona de la edición) o con `minutosAntes` del inicio. */
export type Recordatorio = {
  /** Plantilla de correo: '3-dias' | '1-dia' | '1-hora'. */
  clave: 'tres-dias' | 'un-dia' | 'una-hora';
  diasAntes?: number;
  /** HH:MM, 24 horas, en la zona de la edición. */
  hora?: string;
  minutosAntes?: number;
};

export type Bono = {
  /** Lo que reciben, p. ej. "una llamada de revisión de 30 minutos sin costo". */
  texto: string;
  /** Cuántos inscritos lo reciben. */
  limite: number;
  /** Cómo y cuándo se agenda; lo lleva el correo de confirmación (OT-3). */
  agenda?: string;
};

export type Instructor = {
  nombre: string;
  cargo: string;
  organizacion: string;
};

/** Pregunta frecuente: solo la respuesta publicada (el sustento interno no
 *  entra al repositorio). */
export type Pregunta = { pregunta: string; respuesta: string };

/** Punto del temario. */
export type PuntoTemario = { titulo: string; descripcion?: string };

export type Precio = {
  monto: number;
  moneda: 'MXN';
  ivaIncluido: boolean;
};

export type Curso = {
  clave: string;
  slug: string;
  titulo: string;
  tituloCorto: string;
  /** Párrafo de apertura (encabezado de la página y texto de la tarjeta). */
  promesa: string;
  /** A quién va dirigido. */
  publico: string;
  estado: EstadoCurso;
  formato: Formato;
  /** Etiqueta que se muestra mientras el estado es lista-espera. */
  etiquetaListaEspera: string;
  edicion?: Edicion;
  precio?: Precio;
  instructor?: Instructor;
  /** Temario: título y, opcionalmente, descripción de cada punto. */
  temario: PuntoTemario[];
  /** Textos de la sección "Condiciones". */
  condiciones: string[];
  /** Razón social que factura. */
  entidadFactura?: string;
  /** Fecha de la última actualización de los datos, AAAA-MM-DD. */
  actualizado: string;

  /** Párrafos de la descripción extendida. */
  descripcion: string[];
  /** "Lo que te llevas al terminar". */
  resultados: string[];
  /** Texto del recuadro de lista de espera; si falta, se usa el genérico. */
  avisoListaEspera?: string;
  /** Texto del botón de lista de espera. */
  cta: string;

  /** Página comercial (encabezado oscuro, tarjeta de precio, barra fija).
   *  Si el curso la tiene, /cursos/[slug]/ la usa en lugar de la plantilla
   *  general. */
  comercial?: PaginaComercial;
};

/**
 * Textos de la página comercial. Admiten marcadores que se llenan con los
 * datos del curso al compilar (ver `rellenar` en comercial.ts):
 *   {precio} $450 · {dia} 25 de febrero · {diaSemana} jueves
 *   {fechaLarga} Jueves 25 de febrero de 2027 · {horaInicio} 5:00 p.m.
 *   {horario} 5:00 a 8:00 p.m. · {horarioZona} 5:00 a 8:00 p.m., hora del centro de México
 *   {duracion} 3 horas · {cierre} 24 de febrero
 *   {bonoLimite} 30 · {bonoTexto} una llamada de revisión…
 *   {actualizado} 16 de diciembre de 2026
 * Un texto con marcadores de fecha, cierre o bono se oculta cuando las
 * inscripciones ya no están vigentes.
 */
export type PaginaComercial = {
  seo: { titulo: string; descripcion: string };
  /** H1. */
  encabezado: string;
  /** Etiqueta naranja sobre el H1. */
  etiqueta: string;
  /** Subtítulo: el nombre del curso en negritas y el resto del texto. */
  subtitulo: { nombre: string; texto: string };
  botones: {
    /** Botón de inscripción largo (encabezado, tres pruebas, cierre). */
    inscripcion: string;
    /** Botón de inscripción corto (tarjeta, banda, barra fija). */
    inscripcionCorto: string;
    diagnostico: { texto: string; href: string };
  };
  /** Mensaje precargado de WhatsApp mientras no hay liga de pago. */
  mensajeWhatsapp: string;
  /** Línea bajo los botones del encabezado. */
  retorno: string;
  /** Datos sueltos bajo el encabezado. */
  hechos: string[];
  tarjeta: { titulo: string; lista: string[]; bono: string };
  dolores: {
    titulo: string;
    items: string[];
    remate: { antes: string; enfasis: string; despues: string };
  };
  resultados: { titulo: string };
  temario: { titulo: string };
  banda: { texto: string; enfasis: string };
  incluye: {
    titulo: string;
    items: string[];
    respaldo: { titulo: string; texto: string };
  };
  paraQuien: {
    titulo: string;
    si: { titulo: string; items: string[] };
    no: { titulo: string; items: string[] };
  };
  detras: {
    titulo: string;
    items: { nombre: string; texto: string; href?: string }[];
    /** Línea del instructor; admite {instructor}. */
    imparte: string;
  };
  pruebas: {
    titulo: string;
    parrafos: string[];
    items: { titulo: string; texto: string }[];
  };
  preguntas: {
    tituloDeducciones: string;
    deducciones: Pregunta[];
    tituloCurso: string;
    curso: Pregunta[];
    nota: string;
  };
  cierre: { titulo: string; linea: string; bono: string; vigencia: string; transferencia: string };
  listaEspera: { titulo: string };
  barra: { precio: string; texto: string };
  pie: string;
};
