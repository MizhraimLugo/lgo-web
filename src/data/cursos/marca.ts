// Curso 2 · Protección de marca.
// En lista de espera: sin edición ni precio. Al anunciar fecha, agregar
// `edicion`, `precio`, `instructor`, `entidadFactura`, temario y condiciones
// (ver deducciones.ts) y cambiar `estado`.

import type { Curso } from './tipos.ts';

export const marca: Curso = {
  clave: 'marca',
  slug: 'protege-tu-marca',
  titulo: 'Protege el nombre de tu negocio antes de que alguien más lo registre',
  tituloCorto: 'Protege tu marca',
  promesa:
    'Cuando tu marca empieza a valer, alguien más también puede notarlo. El registro de marca no es burocracia: es la diferencia entre defender lo tuyo o perderlo. Aprende a verificar si tu marca está disponible, qué clases necesitas registrar, y cómo actuar si descubres que alguien ya solicitó la tuya.',
  publico:
    'Emprendedores y dueños de marca que ya tienen tracción y quieren asegurar el activo.',
  estado: 'lista-espera',
  formato: { tipo: 'online', texto: 'Online', textoCorto: 'Online' },
  etiquetaListaEspera: 'Online · próximamente',
  temario: [],
  condiciones: [],
  actualizado: '2026-12-17',

  descripcion: [
    'En México, los registros de marca se otorgan por orden de llegada. Si alguien más solicita registrar tu nombre antes que tú — aunque tú llevas años operando con él — la ley puede darle la razón a quien llegó primero.',
    'Este curso te enseña a hacer la búsqueda fonética en el sistema del IMPI, a identificar las clases que tu negocio necesita registrar realmente (no las que un proveedor te quiera vender), y a estructurar la solicitud para que no te la rechacen por errores evitables.',
    'Incluye qué hacer cuando descubres que tu marca ya está pedida por otra persona — porque las opciones existen, pero el tiempo corre en tu contra desde el momento en que te enteras.'
  ],
  resultados: [
    'Verificar hoy mismo si tu nombre comercial está en riesgo de ser registrado por terceros.',
    'Conocer las clases del IMPI que tu negocio debe proteger según lo que realmente vende.',
    'Estructurar tu solicitud de registro para evitar las objeciones más comunes.',
    'Tener un plan de acción claro si descubres que alguien ya solicitó tu marca.'
  ],
  cta: 'Apuntarme a la lista'
};
