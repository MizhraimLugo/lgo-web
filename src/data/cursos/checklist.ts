// Curso 5 · Checklist legal y fiscal.
// En lista de espera: sin edición ni precio. Al anunciar fecha, agregar
// `edicion`, `precio`, `instructor`, `entidadFactura`, temario y condiciones
// (ver deducciones.ts) y cambiar `estado`.

import type { Curso } from './tipos.ts';

export const checklist: Curso = {
  clave: 'checklist',
  slug: 'checklist-legal-y-fiscal',
  titulo: 'Checklist legal y fiscal: lo que tu negocio debería tener en orden',
  tituloCorto: 'Checklist empresarial',
  promesa:
    'Una sesión, una lista clara: qué documentos legales, qué registros fiscales, qué obligaciones y qué riesgos tiene tu negocio abiertos hoy. Al final sales con un mapa exacto de tu nivel de orden y un plan para cerrar los huecos pendientes.',
  publico:
    'Empresarios de cualquier etapa que quieren saber con certeza qué les falta y dónde están expuestos.',
  estado: 'lista-espera',
  formato: { tipo: 'online', texto: 'Online', textoCorto: 'Online' },
  etiquetaListaEspera: 'Online · próximamente',
  temario: [],
  condiciones: [],
  actualizado: '2026-12-17',

  descripcion: [
    'La mayoría de las PyMEs operan con la duda permanente de si están bien o no. Es la incertidumbre más cara: no es un problema concreto, es la imposibilidad de saber qué problemas tienes abiertos.',
    'Este curso entrega la lista exacta — sin abstracciones — de lo que un negocio mexicano debería tener vigente: actas societarias actualizadas, contratos básicos firmados, registros fiscales al día, obligaciones del SAT cumplidas, marcas registradas, políticas internas mínimas. Y lo que es opcional pero conveniente.',
    'No es teoría: al terminar tienes un checklist tachable contra tu propia operación. Sabes exactamente qué te falta, qué urge y qué puede esperar. El alivio de la claridad total.'
  ],
  resultados: [
    'Tener el inventario completo de documentos, registros y obligaciones que tu negocio debe tener.',
    'Identificar con precisión qué te falta hoy y en qué orden conviene atenderlo.',
    'Distinguir los pendientes urgentes de los meramente convenientes.',
    'Quedarte con un checklist propio, tachable, que puedes seguir revisando cada trimestre.'
  ],
  cta: 'Apuntarme a la lista'
};
