// Textos del flujo de inscripción y cobro (OT-2), aprobados por Edgar el
// 17-dic-2026. Los comparten todos los cursos con página comercial; los
// marcadores ({tituloCorto}, {precio}) se rellenan con los datos del curso.
//
// "aprobado" es provisional: cambia cuando esté la OT-3 (correo al alumno).

export const TEXTOS_INSCRIPCION = {
  titulo: 'Inscripción · {tituloCorto}',
  campos: {
    nombre: 'Nombre completo',
    correo: 'Correo',
    telefono: 'WhatsApp',
    negocio: 'Nombre del negocio (opcional)',
    factura: '¿Requieres factura?',
    facturaSi: 'Sí',
    facturaNo: 'No',
    notaFactura: 'Si eliges sí, te pedimos tus datos fiscales por correo'
  },
  reembolso: 'No hay reembolsos. Si no puedes asistir, recibes la grabación completa de la sesión.',
  boton: 'Ir a pagar · {precio}',
  cerrado: 'Las inscripciones para esta fecha están cerradas.',
  /** Texto existente de /contratos, reutilizado para fallas al iniciar el pago. */
  errorPago: 'No se pudo iniciar el pago. Intenta de nuevo o escríbenos por WhatsApp.',
  /** Páginas de regreso de Mercado Pago. Textos aprobados por Edgar el
   *  19-dic-2026. "aprobado" cambia cuando esté la OT-3. No mencionan el bono:
   *  la página no conoce el consecutivo. */
  resultados: {
    aprobado: {
      titulo: 'Tu lugar está apartado.',
      texto: 'Recibimos tu pago de {precio}. Te contactaremos para confirmar tu lugar.'
    },
    pendiente: {
      titulo: 'Inscripción · {tituloCorto}',
      texto: 'Tu pago está en proceso. Te avisamos en cuanto Mercado Pago lo confirme.'
    },
    rechazado: {
      titulo: 'Inscripción · {tituloCorto}',
      texto: 'El pago no se completó. Puedes intentarlo de nuevo o escribirnos por WhatsApp.',
      boton: 'Intentar de nuevo'
    }
  },
  /** Tarjeta de la sesión: fecha y horario salen de la edición; el formato,
   *  de `formato.texto` del curso. */
  sesion: { grabacion: 'Queda grabado' },
  calendario: 'Agregar a mi calendario',
  queSigue: {
    titulo: 'Qué sigue',
    pasos: [
      'Te escribimos para confirmar tu lugar y enviarte tu factura si la pediste.',
      'Una hora antes de la sesión recibes por correo el enlace para entrar.',
      'El {dia}, conéctate a las {horaInicio}' // {horaInicio} ya termina en "p.m."
    ]
  },
  /** "Qué sigue" de la página de pago pendiente (texto aprobado 19-dic-2026). */
  queSiguePendiente:
    'Por lo general se confirma en unos minutos. Cuando se apruebe, te enviamos por correo tu confirmación y el enlace para agregar la sesión a tu calendario.',
  mientrasTanto: {
    titulo: 'Mientras tanto',
    texto: 'Haz el diagnóstico de salud empresarial y llega con tu semáforo',
    /** Texto aprobado 21-dic-2026; el resto del sitio conserva "Hacer el diagnóstico". */
    boton: 'Obtener mi semáforo',
    href: '/diagnostico/'
  },
  dudas: { antes: '¿Dudas? ', enlace: 'Escríbenos por WhatsApp' }
} as const;

export type ResultadoPago = keyof typeof TEXTOS_INSCRIPCION.resultados;
export const RESULTADOS_PAGO: ResultadoPago[] = ['aprobado', 'pendiente', 'rechazado'];

/** Ruta fija del archivo de calendario (.ics) de la sesión de un curso.
 *  Para correo o WhatsApp, usar la URL completa: business.url + urlCalendario(slug). */
export const urlCalendario = (slug: string): string => `/cursos/${slug}/sesion.ics`;

/** Ruta del formulario de inscripción de un curso. */
export const urlInscripcion = (slug: string): string => `/cursos/${slug}/inscripcion/`;

/** Página para agregar la sesión al calendario en un toque (Google, Apple,
 *  Outlook). Es el enlace que llevan los correos y los mensajes por WhatsApp
 *  (OT-3). Para correo, usar la URL completa: business.url + urlPaginaCalendario(slug). */
export const urlPaginaCalendario = (slug: string): string => `/cursos/${slug}/calendario/`;

/** Textos de la página de calendario. */
export const TEXTOS_CALENDARIO = {
  titulo: 'Agrega la sesión a tu calendario',
  texto: 'Elige tu calendario. Se abre con la fecha y la hora ya puestas; solo confirma para guardarla.',
  google: 'Google Calendar',
  googleNota: 'Android y Gmail',
  apple: 'iPhone o Mac',
  appleNota: 'Calendario de Apple',
  outlook: 'Outlook',
  outlookNota: 'Outlook.com o Microsoft 365',
  otro: 'Otro calendario: descarga el archivo',
  enlace: 'El enlace para entrar a la videollamada te llega por correo una hora antes de la sesión.'
} as const;
