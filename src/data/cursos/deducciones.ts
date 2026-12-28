// Curso 1 · Deducciones que sí cuentan.
//
// Precio, fecha, horario, cierre de inscripciones, bono, temario y preguntas
// se cambian AQUÍ: la página del curso, las tarjetas de /cursos y del inicio,
// y los datos estructurados leen de este archivo. Si cambian precio, fecha o
// encabezado, regenerar la imagen para redes:
//   node scripts/og-curso-deducciones.mjs
// (la prueba de cursos falla mientras no se regenere).
//
// Textos: maqueta aprobada de la OT-7 y Preguntas_frecuentes_v1 (v2,
// 16-dic-2026), copiados tal cual. Solo la respuesta publicada de cada
// pregunta: el sustento interno no se publica ni entra al repositorio.
// Los marcadores entre llaves ({precio}, {dia}…) se describen en tipos.ts.

import type { Curso } from './tipos.ts';

export const deducciones: Curso = {
  clave: 'deducciones',
  slug: 'deducciones-que-si-cuentan',
  titulo: 'Deducciones que sí cuentan: pagar lo justo al SAT sin riesgos',
  tituloCorto: 'Deducciones que sí cuentan',
  promesa:
    'La mayoría deduce mal o no deduce. No por falta de información, sino por falta de criterio para distinguir qué gasto sí cuenta, cómo facturarlo, y qué errores cuestan más de lo que ahorran. Aprende a aprovechar las deducciones legales que tu negocio tiene disponibles, y a evitar las que el SAT termina rechazando.',
  publico:
    'Empresarios y dueños de negocio que sienten que pagan más impuestos de los que deberían.',
  // Inscripciones abiertas con cobro en línea (OT-2). El cierre por fecha y por
  // cupo interno lo aplican las funciones de cursos; ver netlify/functions/README.md.
  estado: 'inscripciones-abiertas',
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
    // Cupo y mínimo son internos: no se muestran ni van en datos estructurados.
    cupo: 100,
    minimo: 8,
    // Fecha interna para decidir si se abre la edición (con el mínimo). No se muestra.
    fechaCorteISO: '2027-02-20',
    // Último día de inscripciones: se muestra y es el validThrough de la oferta.
    cierreInscripcionesISO: '2027-02-24',
    // Formulario de inscripción y cobro (OT-2).
    enlacePago: '/cursos/deducciones-que-si-cuentan/inscripcion/',
    bono: {
      texto: 'una llamada de revisión de 30 minutos sin costo',
      limite: 30,
      // Decidido el 21-dic-2026: después de la sesión, dentro de la ventana
      // de acreditación.
      agenda: 'La agendamos contigo después de la sesión, entre el 26 de febrero y el 26 de marzo.'
    },
    // Correos previos (OT-3): lunes 22-feb y miércoles 24-feb a las 10:00, y
    // el jueves 25-feb una hora antes, con el enlace de la videollamada.
    recordatorios: [
      { clave: 'tres-dias', diasAntes: 3, hora: '10:00' },
      { clave: 'un-dia', diasAntes: 1, hora: '10:00' },
      { clave: 'una-hora', minutosAntes: 60 }
    ]
  },
  precio: { monto: 450, moneda: 'MXN', ivaIncluido: true },
  instructor: { nombre: 'Edgar Lugo', cargo: 'Socio Director', organizacion: 'Grupo LGO' },
  temario: [
    {
      titulo: 'Por qué se paga de más',
      descripcion:
        'Deducir no es “meter facturas”. Las dos formas de perder dinero: no deducir lo que sí procede y deducir lo que el SAT después rechaza.'
    },
    {
      titulo: 'Qué hace deducible un gasto',
      descripcion:
        'Estrictamente indispensable, con comprobante, bien pagado y de una operación real. Diferencias entre empresa y persona física con actividad empresarial.'
    },
    {
      titulo: 'Factura y forma de pago',
      descripcion:
        'Errores del CFDI que invalidan una deducción, pagos en efectivo de más de $2,000, cancelaciones y hasta cuándo puedes obtener la factura.'
    },
    {
      titulo: 'Gastos que el SAT suele rechazar',
      descripcion:
        'Restaurantes, viáticos, automóviles, gastos de representación y obsequios: qué parte sí cuenta y con qué límites.'
    },
    {
      titulo: 'Reorganizar tus gastos',
      descripcion:
        'Separar lo personal de lo del negocio, soporte documental y materialidad para que cada gasto se pueda defender.'
    },
    {
      titulo: 'Deducciones personales',
      descripcion:
        'Médicos, hospitales, seguros de gastos médicos, intereses hipotecarios, aportaciones para el retiro y el tope general.'
    },
    { titulo: 'Cierre', descripcion: 'Tu diagnóstico de salida con semáforo y tu siguiente paso.' }
  ],
  // Política vigente (Edgar, 17-dic-2026). La leen los correos (OT-3); en la
  // página comercial no se muestra como bloque.
  condiciones: [
    'No hay reembolsos. Si no puedes asistir, recibes la grabación completa de la sesión.',
    'Si después del curso contratas con Grupo LGO la contabilidad o una revisión dentro de los 60 días siguientes, el costo del curso se descuenta de tu primera factura.',
    'El contenido es general; la situación de cada contribuyente se revisa caso por caso.'
  ],
  // Dato para facturación y correos. No se muestra en la página.
  entidadFactura: 'LGO Servicios Digitales Contables SAS',
  // Fecha de revisión de las respuestas contra la ley vigente. Se muestra.
  actualizado: '2026-12-16',

  // Descripción de la versión anterior (v1.1). La página comercial no la usa.
  descripcion: [
    'Cada mes, en la mayoría de las PyMEs mexicanas, salen del negocio gastos que sí podrían ser deducibles y no se aprovechan. Otros se intentan deducir y el SAT los rechaza después. Ambos errores cuestan dinero — pero por razones opuestas.',
    'Este curso aborda la deducibilidad desde el criterio práctico: qué gastos están en zona segura, cuáles requieren documentación adicional, cómo facturar correctamente desde la operación, y cuándo conviene reestructurar la forma en que tu negocio compra antes que la forma en que deduce.',
    'No es un curso de teoría fiscal. Es una guía de decisiones para tu siguiente declaración.'
  ],
  resultados: [
    'Separar con criterio qué gastos de tu operación sí cuentan y cuáles no.',
    'Detectar los errores de factura y forma de pago que invalidan una deducción sin que lo notes.',
    'Reorganizar lo que ya gastas para que tenga soporte, sin inventar nada.',
    'Revisar antes de tu anual 2026 que no te falten facturas, y arrancar 2027 en orden.'
  ],
  avisoListaEspera: 'Te avisamos en cuanto abran inscripciones.',
  cta: 'Apuntarme a la lista',

  comercial: {
    seo: {
      titulo: 'Curso de deducciones fiscales para empresarios | Grupo LGO',
      descripcion:
        'Curso en vivo: qué gastos sí son deducibles, errores de factura que el SAT rechaza y cómo ordenar tus gastos. {dia}, {duracion}, {precio} IVA incluido.'
    },
    encabezado: 'Deja de pagar impuestos por gastos que no supiste deducir.',
    etiqueta: 'Curso en vivo · {diaSemana} {dia} · {horaInicio}',
    subtitulo: {
      nombre: 'Deducciones que sí cuentan:',
      texto:
        'en {duracion} aprendes a distinguir qué gasto sí se deduce, cómo facturarlo y pagarlo para que cuente, y qué errores hacen que el SAT lo rechace. Para que 2027 cuente desde el principio.'
    },
    botones: {
      inscripcion: 'Quiero mi lugar · {precio}',
      inscripcionCorto: 'Quiero mi lugar',
      diagnostico: { texto: 'Primero hacer el diagnóstico gratis', href: '/diagnostico/' }
    },
    mensajeWhatsapp: 'Hola, quiero inscribirme al curso Deducciones que sí cuentan del {dia}.',
    retorno:
      'Y si después contratas tu contabilidad con Grupo LGO, los {precio} se descuentan de tu primera factura.',
    hechos: ['En vivo por videollamada', '{duracion}', 'Queda grabado', 'Inscripciones hasta el {cierre}'],
    tarjeta: {
      titulo: 'Tu lugar en la sesión',
      lista: ['{fechaLarga}', '{horarioZona}', 'Grabación incluida', 'Diagnóstico de salida con tu semáforo'],
      bono: 'Los primeros {bonoLimite} inscritos reciben {bonoTexto}'
    },
    dolores: {
      titulo: '¿Te suena alguna de estas?',
      items: [
        'Tu contador dice “ese gasto no se puede” y no sabes por qué.',
        'Pagas cosas del negocio desde tu cuenta personal, o al revés.',
        'Tienes facturas guardadas que no sabes si te sirven.',
        'Llegas a la declaración anual con prisa y sin claridad.'
      ],
      remate: {
        antes: 'Deducir mal cuesta dos veces: ',
        enfasis: 'lo que no deduces y no debiste pagar',
        despues: ', y lo que deduces y el SAT te rechaza después.'
      }
    },
    resultados: { titulo: 'Al terminar la sesión vas a poder' },
    temario: { titulo: 'Qué vemos en las {duracion}' },
    banda: { texto: '{duracion} en vivo. La grabación es tuya.', enfasis: '{precio}, IVA incluido.' },
    incluye: {
      titulo: 'Tu lugar incluye',
      items: [
        'Sesión en vivo de {duracion}, con tiempo para preguntas generales.',
        'La grabación completa.',
        'Si eres de los primeros {bonoLimite} inscritos: {bonoTexto}.',
        'Diagnóstico de salida con tu semáforo: SANO, VIGILAR, ATENDER o PRIORITARIO.'
      ],
      respaldo: {
        titulo: 'Tus {precio} se descuentan.',
        texto:
          'Si después del curso contratas con Grupo LGO tu contabilidad o una revisión dentro de los 60 días siguientes, los {precio} se descuentan de tu primera factura.'
      }
    },
    paraQuien: {
      titulo: '¿Es para ti?',
      si: {
        titulo: 'Sí, si…',
        items: [
          'Tienes un negocio o actividad empresarial o profesional y sientes que pagas de más.',
          'Quieres entender lo que te dice tu contador.',
          'Quieres llegar ordenado a tu declaración anual.'
        ]
      },
      no: {
        titulo: 'No, si…',
        items: [
          'Buscas trucos para pagar cero.',
          'Quieres comprar facturas o esquemas agresivos.',
          'Esperas que se resuelva tu caso particular en la sesión.'
        ]
      }
    },
    detras: {
      titulo: 'Detrás del curso',
      items: [
        {
          nombre: 'Grupo LGO',
          texto:
            'Ecosistema empresarial en Guadalajara que integra una práctica legal y una contable bajo el mismo criterio.'
        },
        {
          nombre: 'LGO Contadores & Consultores',
          texto:
            'Contabilidad mensual, cumplimiento ante el SAT y declaraciones anuales de personas físicas y morales.',
          href: '/contadores/'
        },
        {
          nombre: 'LGO Abogados & Consultores',
          texto: 'Defensa fiscal y atención de revisiones y requerimientos del SAT.',
          href: '/abogados/'
        }
      ],
      imparte: 'Imparte: {instructor}'
    },
    pruebas: {
      titulo: '¿Qué hace que un gasto sea deducible?',
      parrafos: [
        'Cada gasto de tu negocio tiene que pasar tres pruebas. Si falla una, no cuenta, aunque tengas la factura.',
        'En el curso aprendes a aplicar las tres a tus propios gastos.'
      ],
      items: [
        { titulo: '1. Es necesario', texto: 'Tu negocio lo necesita para operar y vender.' },
        { titulo: '2. Tiene factura', texto: 'A nombre correcto y con los datos bien.' },
        {
          titulo: '3. Está bien pagado',
          texto: 'Más de $2,000: transferencia, cheque nominativo o tarjeta.'
        }
      ]
    },
    preguntas: {
      tituloDeducciones: 'Preguntas frecuentes sobre deducciones',
      deducciones: [
        {
          pregunta: '¿Qué gastos son deducibles para un negocio?',
          respuesta:
            'Los que tu negocio realmente necesita para operar, que tienen factura y que pagaste de la forma correcta. Si falla una de las tres cosas, el gasto no cuenta. En el curso aprendes a revisarlo en minutos.'
        },
        {
          pregunta: '¿Basta con tener la factura para deducir un gasto?',
          respuesta:
            'No. Es el error más común. Además de la factura, el gasto debe ser necesario para tu negocio, estar bien pagado y venir de una operación real.'
        },
        {
          pregunta: '¿Puedo deducir un gasto que pagué en efectivo?',
          respuesta:
            'Solo si es de $2,000 o menos. Arriba de eso necesitas pagar con transferencia, cheque nominativo o tarjeta. La gasolina siempre se paga con medios electrónicos, sin importar el monto.'
        },
        {
          pregunta: '¿Qué gastos no son deducibles?',
          respuesta:
            'Entre los más comunes: gastos de representación, regalos y atenciones que no ofreces a tus clientes en general, y consumos en bares. En el curso vemos los que más aparecen en una PyME.'
        },
        {
          pregunta: '¿Cuánto puedo deducir de comidas en restaurantes?',
          respuesta:
            'Por regla general solo el 8.5% del consumo, y pagando con tarjeta. Si la comida es parte de un viaje de trabajo que cumple los requisitos, puede deducirse completa dentro de sus límites. Los bares, nunca.'
        },
        {
          pregunta: '¿Cuánto puedo deducir de un automóvil?',
          respuesta:
            'Si lo compras, hasta $175,000, o hasta $250,000 si es eléctrico o híbrido. Si lo rentas, hasta $200 diarios, o $285 si es eléctrico o híbrido. En ambos casos debe ser necesario para tu actividad.'
        },
        {
          pregunta: '¿Cuánto puedo deducir de viáticos?',
          respuesta:
            'En alimentos, hasta $750 diarios por persona en México y $1,500 en el extranjero, acompañados del comprobante de hospedaje o transporte. No cuentan los gastos a menos de 50 km de tu negocio.'
        },
        {
          pregunta: '¿Qué pasa si mi factura tiene un error?',
          respuesta:
            'Una factura con datos incorrectos no te sirve para deducir. Se puede corregir, pero hay una fecha límite y quien la recibió debe aceptar la cancelación. Por eso conviene revisar las facturas cada mes y no hasta la declaración.'
        },
        {
          pregunta: '¿Hasta cuándo puedo pedir la factura de un gasto?',
          respuesta:
            'Por regla general, la factura debe llevar fecha del mismo año en que hiciste el gasto. La ley te da hasta el día en que debes presentar tu declaración anual para tenerla en tu poder, pero no para que te la emitan con fecha del año siguiente. Lo demás, como la forma de pago, tiene que estar bien hecho desde el momento del gasto.'
        },
        {
          pregunta: '¿Una persona física deduce igual que una empresa?',
          respuesta:
            'Casi. Los requisitos son muy parecidos, con una diferencia clave: la persona física solo deduce lo que ya pagó en el año.'
        },
        {
          pregunta: '¿Qué deducciones personales puedo usar en mi declaración anual?',
          respuesta:
            'Gastos médicos, dentales, de psicología, nutrición y hospital; seguros de gastos médicos; intereses de tu crédito hipotecario; aportaciones para tu retiro; gastos funerales, donativos y transporte escolar obligatorio. Los gastos médicos deben pagarse con medios electrónicos.'
        },
        {
          pregunta: '¿Hay un tope para las deducciones personales?',
          respuesta:
            'Sí. No puedes deducir más del 15% de tus ingresos del año ni más de un monto fijo que se actualiza cada año; aplica el que resulte menor. Las aportaciones para el retiro van aparte.'
        },
        {
          pregunta: '¿Qué es la materialidad y por qué importa?',
          respuesta:
            'Es poder demostrar que lo que dice la factura sí pasó: que el servicio se prestó o que el producto se entregó. Sin esa evidencia, el SAT puede desconocer el gasto aunque tengas la factura.'
        }
      ],
      tituloCurso: 'Preguntas sobre el curso',
      curso: [
        {
          pregunta: '¿Necesito saber contabilidad?',
          respuesta: 'No. Está pensado para dueños de negocio, no para contadores.'
        },
        {
          pregunta: '¿Sirve si tengo una empresa o si soy persona física?',
          respuesta:
            'Sí, para ambos. Vemos las deducciones de empresas, de personas físicas con actividad empresarial o profesional y las deducciones personales.'
        },
        {
          pregunta: '¿Me sirve para mi declaración anual de 2026?',
          respuesta:
            'Lo que gastaste en 2026 ya quedó hecho. Lo que sí puedes hacer antes de presentarla es revisar que no te falte ninguna factura. El beneficio grande es para 2027, porque lo aplicas desde febrero.'
        },
        { pregunta: '¿Queda grabado?', respuesta: 'Sí. Tu lugar incluye la grabación completa.' },
        {
          pregunta: '¿Cuándo recibo la grabación?',
          respuesta:
            'Dos días después de la sesión te damos acceso por Google Drive. El acceso es permanente.'
        },
        {
          pregunta: '¿Y si ya no puedo asistir?',
          respuesta:
            'No hay reembolsos. Si no puedes asistir, recibes la grabación completa de la sesión.'
        },
        {
          pregunta: '¿Puedo pagar por transferencia?',
          respuesta: 'Sí. Escríbenos por WhatsApp y te enviamos los datos.'
        },
        { pregunta: '¿Facturan?', respuesta: 'Sí. Te enviamos tu factura.' },
        {
          pregunta: '¿Me van a revisar mi caso en la sesión?',
          respuesta:
            'En la sesión vemos criterios generales. Si quieres que revisemos tu caso, al cerrar te decimos cómo agendar una revisión privada.'
        }
      ],
      nota: 'Respuestas generales, revisadas contra la ley vigente el {actualizado}.'
    },
    cierre: {
      titulo: 'Una sesión de {duracion}. Para que 2027 sí cuente.',
      linea: '{fechaLarga} · {horario} · En vivo por videollamada',
      bono: 'Los primeros {bonoLimite} inscritos reciben {bonoTexto}.',
      vigencia: 'Inscripciones abiertas hasta el {cierre}.',
      transferencia: '¿Prefieres pagar por transferencia? Escríbenos por WhatsApp.'
    },
    listaEspera: { titulo: '¿No puedes el {dia}? Te avisamos de la siguiente fecha.' },
    barra: { precio: '{precio}', texto: ' · {dia} · en vivo' },
    pie: 'Contenido general con fines educativos; la situación de cada contribuyente se revisa caso por caso. Actualizado el {actualizado}.'
  }
};
