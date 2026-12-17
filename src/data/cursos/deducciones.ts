// Curso 1 · Deducciones que sí cuentan.
// Precio, fecha, cupo, temario e instructor se cambian AQUÍ: la página del
// curso, la tarjeta de /cursos y la del inicio leen de este archivo.
// Textos según la especificación /landing v1.1 (aprobada el 16-dic-2026).

import type { Curso } from './tipos.ts';

const entidadFactura = 'LGO Servicios Digitales Contables SAS';

export const deducciones: Curso = {
  clave: 'deducciones',
  slug: 'deducciones-que-si-cuentan',
  titulo: 'Deducciones que sí cuentan: pagar lo justo al SAT sin riesgos',
  tituloCorto: 'Deducciones que sí cuentan',
  promesa:
    'La mayoría deduce mal o no deduce. No por falta de información, sino por falta de criterio para distinguir qué gasto sí cuenta, cómo facturarlo, y qué errores cuestan más de lo que ahorran. Aprende a aprovechar las deducciones legales que tu negocio tiene disponibles, y a evitar las que el SAT termina rechazando.',
  publico:
    'Empresarios y dueños de negocio que sienten que pagan más impuestos de los que deberían.',
  estado: 'fecha-anunciada',
  formato: {
    tipo: 'online',
    texto: 'En vivo por videollamada',
    textoCorto: 'En vivo',
    detalle: 'En vivo por videollamada. La sesión se graba'
  },
  etiquetaListaEspera: 'Online · próximamente',
  edicion: {
    clave: 'CUR-DED-2027-01',
    fechaISO: '2027-02-25',
    horaInicio: '17:00',
    horaFin: '20:00',
    zonaHoraria: 'America/Mexico_City',
    cupo: 30,
    minimo: 8,
    fechaCorteISO: '2027-02-20'
  },
  precio: { monto: 450, moneda: 'MXN', ivaIncluido: true },
  instructor: 'Edgar Lugo, Socio Director, Grupo LGO',
  temario: [
    'Por qué se paga de más: deducir no es "meter facturas".',
    'Qué hace deducible un gasto.',
    'La factura y la forma de pago: errores que convierten un gasto real en no deducible.',
    'Gastos que el SAT suele rechazar y por qué.',
    'Reorganizar los gastos del negocio con orden y soporte.',
    'Deducciones personales en la declaración anual (personas físicas).',
    'Cierre: diagnóstico de salida y siguiente paso.'
  ],
  condiciones: [
    'Reembolso total si cancelas hasta 72 horas antes de la sesión. Después, puedes pasar tu lugar a la siguiente edición o recibir acceso a la grabación.',
    'Si después del curso contratas con Grupo LGO la contabilidad o una revisión dentro de los 60 días siguientes, el costo del curso se descuenta de tu primera factura.',
    `Facturamos a nombre de ${entidadFactura}.`,
    'El contenido es general; la situación de cada contribuyente se revisa caso por caso.'
  ],
  entidadFactura,
  actualizado: '2026-12-17',

  descripcion: [
    'Cada mes, en la mayoría de las PyMEs mexicanas, salen del negocio gastos que sí podrían ser deducibles y no se aprovechan. Otros se intentan deducir y el SAT los rechaza después. Ambos errores cuestan dinero — pero por razones opuestas.',
    'Este curso aborda la deducibilidad desde el criterio práctico: qué gastos están en zona segura, cuáles requieren documentación adicional, cómo facturar correctamente desde la operación, y cuándo conviene reestructurar la forma en que tu negocio compra antes que la forma en que deduce.',
    'No es un curso de teoría fiscal. Es una guía de decisiones para tu siguiente declaración.'
  ],
  resultados: [
    'Saber qué gastos de tu operación son deducibles y cuáles no, con criterio claro y aplicable.',
    'Identificar los errores de facturación más comunes que invalidan deducciones sin que lo notes.',
    'Reorganizar lo que ya gastas para que sea fiscalmente eficiente, sin inventar nada.',
    'Pagar lo que corresponde, con soporte, sin esquemas que dejen al negocio expuesto.'
  ],
  avisoListaEspera: 'Te avisamos en cuanto abran inscripciones.',
  cta: 'Apuntarme a la lista'
};
