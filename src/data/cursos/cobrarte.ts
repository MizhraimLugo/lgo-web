// Curso 4 · Retiros del dueño.
// En lista de espera: sin edición ni precio. Al anunciar fecha, agregar
// `edicion`, `precio`, `instructor`, `entidadFactura`, temario y condiciones
// (ver deducciones.ts) y cambiar `estado`.

import type { Curso } from './tipos.ts';

export const cobrarte: Curso = {
  clave: 'cobrarte',
  slug: 'cobrarte-como-dueno',
  titulo: 'Cobrarte como dueño: sacar dinero del negocio con orden',
  tituloCorto: 'Cobrarte como dueño',
  promesa:
    'El dinero entra y sale del negocio sin clasificación, las cuentas personales y empresariales están mezcladas, y la pregunta de fondo nunca se contesta: ¿cuánto de esto es realmente tuyo? Aprende a separar patrimonio, a cobrarte de forma que no te genere un problema fiscal, y a saber cuánto puedes retirar sin descapitalizarte.',
  publico:
    'Dueños de PyMEs que mezclan cuenta personal y del negocio, o no saben cuánto pueden retirar.',
  estado: 'lista-espera',
  formato: { tipo: 'online', texto: 'Online', textoCorto: 'Online' },
  etiquetaListaEspera: 'Online · próximamente',
  temario: [],
  condiciones: [],
  actualizado: '2026-12-17',

  descripcion: [
    'Casi todos los empresarios mexicanos mezclan en algún punto su patrimonio personal con el del negocio: un cargo a la tarjeta de la empresa para algo personal, una transferencia del negocio a la cuenta de casa, un préstamo informal sin documentar. Lo que parece pragmático en el momento se vuelve un problema fiscal cuando el SAT pide explicar los movimientos.',
    'Este curso enseña las cinco formas legales de sacar dinero del negocio — sueldo, honorarios, dividendos, préstamo o reembolso — y cuándo conviene cada una. También aborda cómo separar las cuentas sin afectar la operación, y cómo calcular cuánto puedes retirar realmente sin descapitalizar la empresa.',
    'Es un curso para dueños que ya pasaron la etapa de "lo que entra es mío" y quieren ordenar su flujo personal sin perder control del negocio.'
  ],
  resultados: [
    'Conocer las cinco formas legales de retirar dinero del negocio y cuándo conviene cada una.',
    'Separar tu patrimonio personal del empresarial sin frenar la operación.',
    'Calcular cuánto puedes cobrarte sin descapitalizar el negocio.',
    'Documentar tus retiros para que no se conviertan en dividendos fictos ante el SAT.'
  ],
  cta: 'Apuntarme a la lista'
};
