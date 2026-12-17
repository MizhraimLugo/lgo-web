// Curso 3 · Contratos comerciales.
// En lista de espera: sin edición ni precio. Al anunciar fecha, agregar
// `edicion`, `precio`, `instructor`, `entidadFactura`, temario y condiciones
// (ver deducciones.ts) y cambiar `estado`.

import type { Curso } from './tipos.ts';

export const contratos: Curso = {
  clave: 'contratos',
  slug: 'contratos-que-aseguran-el-cobro',
  titulo: 'Contratos que aseguran el cobro: cláusulas que no te dejan colgado',
  tituloCorto: 'Contratos para cobrar',
  promesa:
    'Todo el mundo ha vivido el cliente que no paga o el proveedor que incumple. La diferencia entre cobrar y perseguir está en el contrato que se firmó antes. Aprende qué cláusulas garantizan el pago, qué firmar antes de empezar a trabajar, y cómo reaccionar cuando ya te incumplieron. Incluye plantillas listas para usar.',
  publico:
    'Consultores, prestadores de servicios y PyMEs que viven de facturar y cobrar.',
  estado: 'lista-espera',
  formato: { tipo: 'online', texto: 'Online', textoCorto: 'Online' },
  etiquetaListaEspera: 'Online · próximamente',
  temario: [],
  condiciones: [],
  actualizado: '2026-12-17',

  descripcion: [
    'El cliente que no paga rara vez es mala persona — más bien es un cliente cuyo contrato no le obligaba a pagar en términos claros. Y ahí es donde la mayoría de las PyMEs pierden meses de trabajo: en contratos que se firmaron de buena fe sin las cláusulas que activan la cobranza cuando se necesitan.',
    'Este curso revisa los puntos del contrato que más importan para asegurar que cobres: anticipos, hitos de pago, intereses moratorios, garantías, jurisdicción. No para hacer contratos largos, sino para hacer contratos que se cumplen.',
    'Se entregan plantillas listas para adaptar: contrato de prestación de servicios, de suministro, de obra y de honorarios. Editables, comentadas para que sepas qué puedes cambiar y qué no.'
  ],
  resultados: [
    'Identificar las cláusulas no-negociables que aseguran el pago en cualquier contrato comercial.',
    'Saber qué firmar y qué no firmar antes de empezar a trabajar con un cliente nuevo.',
    'Reaccionar correctamente cuando un cliente ya incumplió — antes de escalar a litigio.',
    'Quedarte con plantillas de contrato editables, listas para usar en tu operación.'
  ],
  cta: 'Apuntarme a la lista'
};
