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
  resultados: {
    aprobado: 'Recibimos tu pago. Te contactaremos para confirmar tu lugar.',
    pendiente: 'Tu pago está en proceso. Te avisamos en cuanto Mercado Pago lo confirme.',
    rechazado: {
      antes: 'El pago no se completó. Puedes ',
      reintentar: 'intentarlo de nuevo',
      medio: ' o ',
      whatsapp: 'escribirnos por WhatsApp',
      despues: '.'
    }
  }
} as const;

export type ResultadoPago = keyof typeof TEXTOS_INSCRIPCION.resultados;
export const RESULTADOS_PAGO: ResultadoPago[] = ['aprobado', 'pendiente', 'rechazado'];

/** Ruta del formulario de inscripción de un curso. */
export const urlInscripcion = (slug: string): string => `/cursos/${slug}/inscripcion/`;
