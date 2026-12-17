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
  /** Liga de pago (OT-2). Sin ella no hay botón de pago. */
  enlacePago?: string;
};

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
  instructor?: string;
  /** Títulos del temario ("Qué vemos en la sesión"). */
  temario: string[];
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
};
