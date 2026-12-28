// Pruebas de la fuente única de cursos.
// Corre con: node --test src/data/cursos/cursos.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cursos, cursoPorClave } from './index.ts';
import {
  dependeDeEdicion,
  enlaceInscripcion,
  inscripcionVigente,
  jsonLdComercial,
  rellenar,
  tieneComercial,
  valores
} from './comercial.ts';
import {
  datosClave,
  edicionPasada,
  etiquetaPagina,
  etiquetaTarjeta,
  fechaLarga,
  horarioConZona,
  jsonLdEdicion,
  precioTexto,
  rangoHorario,
  textoCta,
  cierrePasado,
  duracion
} from './formato.ts';
import { TEXTOS_INSCRIPCION, urlCalendario, urlInscripcion } from './inscripcion.ts';
import { icsSesion } from './calendario.ts';
import type { Curso } from './tipos.ts';

const ded = cursoPorClave('deducciones')!;
const antes = new Date('2026-12-17T12:00:00Z');
const despues = new Date('2027-02-26T03:00:00Z'); // 21:00 del 25-feb en CDMX

test('claves y slugs únicos', () => {
  assert.deepEqual(cursos.map((c) => c.clave), ['deducciones', 'marca', 'contratos', 'cobrarte', 'checklist']);
  assert.equal(new Set(cursos.map((c) => c.slug)).size, cursos.length);
});

test('formato de fecha, horario y precio', () => {
  assert.equal(fechaLarga('2027-02-25'), 'Jueves 25 de febrero de 2027');
  assert.equal(rangoHorario('17:00', '20:00'), '5:00 a 8:00 p.m.');
  assert.equal(rangoHorario('11:00', '13:30'), '11:00 a.m. a 1:30 p.m.');
  assert.equal(horarioConZona(ded.edicion!), '5:00 a 8:00 p.m., hora del centro de México');
  assert.equal(precioTexto(ded.precio!), '$450 MXN, IVA incluido');
});

test('deducciones antes de la sesión: etiquetas de la especificación', () => {
  assert.equal(ded.estado, 'inscripciones-abiertas');
  assert.equal(
    etiquetaPagina(ded, antes),
    'En vivo por videollamada · Jueves 25 de febrero de 2027 · 5:00 a 8:00 p.m. (centro de México)'
  );
  assert.equal(etiquetaTarjeta(ded, antes), 'En vivo · 25 de febrero');
  assert.equal(textoCta(ded), 'Inscribirme · $450');
  assert.equal(textoCta({ ...ded, estado: 'fecha-anunciada' }), 'Apuntarme a la lista');
  assert.deepEqual(datosClave(ded), [
    { etiqueta: 'Fecha', valor: 'Jueves 25 de febrero de 2027' },
    { etiqueta: 'Horario', valor: '5:00 a 8:00 p.m., hora del centro de México' },
    { etiqueta: 'Formato', valor: 'En vivo por videollamada. La sesión se graba' },
    { etiqueta: 'Imparte', valor: 'Edgar Lugo, Socio Director de Grupo LGO' },
    { etiqueta: 'Inversión', valor: '$450 MXN, IVA incluido' },
    { etiqueta: 'Cupo', valor: '100 lugares' }
  ]);
});

test('fecha pasada: la etiqueta no la anuncia', () => {
  assert.equal(edicionPasada(ded.edicion!, antes), false);
  assert.equal(edicionPasada(ded.edicion!, despues), true);
  assert.equal(etiquetaPagina(ded, despues), 'En vivo por videollamada');
  assert.equal(etiquetaTarjeta(ded, despues), 'En vivo');
});

test('lista de espera: sin fecha, sin precio, etiqueta de siempre', () => {
  for (const c of cursos.filter((c) => c.clave !== 'deducciones')) {
    assert.equal(c.estado, 'lista-espera');
    assert.equal(etiquetaPagina(c), 'Online · próximamente');
    assert.equal(etiquetaTarjeta(c), 'Online · próximamente');
    assert.deepEqual(datosClave(c), []);
    assert.equal('offers' in jsonLdEdicion(c), false);
  }
  const enEspera: Curso = { ...ded, estado: 'lista-espera' };
  assert.equal(etiquetaPagina(enEspera), 'Online · próximamente');
  assert.deepEqual(datosClave(enEspera), []);
});

test('botón de pago solo con inscripciones-abiertas y liga de pago', () => {
  const sinLiga: Curso = { ...ded, estado: 'inscripciones-abiertas', edicion: { ...ded.edicion!, enlacePago: undefined } };
  assert.equal(textoCta(sinLiga), 'Apuntarme a la lista');
  const conLiga: Curso = { ...ded, estado: 'inscripciones-abiertas', edicion: { ...ded.edicion!, enlacePago: 'https://ejemplo.invalid/pago' } };
  assert.equal(textoCta(conLiga), 'Inscribirme · $450');
});

test('JSON-LD con los mismos valores que en pantalla', () => {
  assert.deepEqual(jsonLdEdicion(ded), {
    offers: { '@type': 'Offer', category: 'Paid', price: 450, priceCurrency: 'MXN' },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      startDate: '2027-02-25T17:00:00-06:00',
      endDate: '2027-02-25T20:00:00-06:00',
      location: { '@type': 'VirtualLocation' }
    }
  });
});

// ── Página comercial (OT-7) ──────────────────────────────────────

const sitio = { url: 'https://lgo.mx', organizacion: 'Grupo LGO' };
const path = '/cursos/deducciones-que-si-cuentan/';
const cierreJusto = new Date('2027-02-25T05:59:00Z'); // 23:59 del 24-feb en CDMX
const trasCierre = new Date('2027-02-25T06:00:00Z'); // 00:00 del 25-feb en CDMX

/** Todos los textos de la página comercial ya rellenados. */
function textosComerciales(curso: Curso): string[] {
  const salida: string[] = [];
  const recorrer = (v: unknown) => {
    if (typeof v === 'string') salida.push(rellenar(v, curso));
    else if (Array.isArray(v)) v.forEach(recorrer);
    else if (v && typeof v === 'object') Object.values(v).forEach(recorrer);
  };
  recorrer(curso.comercial);
  recorrer(curso.resultados);
  recorrer(curso.temario);
  return salida;
}

test('cierre de inscripciones: vigente hasta el final del 24 de febrero', () => {
  assert.equal(cierrePasado(ded.edicion!, cierreJusto), false);
  assert.equal(cierrePasado(ded.edicion!, trasCierre), true);
  assert.equal(inscripcionVigente(ded, antes), true);
  assert.equal(inscripcionVigente(ded, cierreJusto), true);
  assert.equal(inscripcionVigente(ded, trasCierre), false, 'pasado el cierre');
  assert.equal(inscripcionVigente(ded, despues), false, 'pasada la sesión');
  assert.equal(inscripcionVigente({ ...ded, estado: 'lista-espera' }, antes), false);
});

test('marcadores: todos tienen valor y siguen a los datos', () => {
  assert.ok(tieneComercial(ded));
  const v = valores(ded);
  assert.equal(v.precio, '$450');
  assert.equal(v.dia, '25 de febrero');
  assert.equal(v.diaSemana, 'jueves');
  assert.equal(v.horaInicio, '5:00 p.m.');
  assert.equal(v.duracion, '3 horas');
  assert.equal(v.cierre, '24 de febrero');
  assert.equal(v.bonoLimite, '30');
  assert.equal(v.actualizado, '16 de diciembre de 2026');
  for (const t of textosComerciales(ded)) assert.doesNotMatch(t, /\{\w+\}/, t);

  assert.equal(rellenar(ded.comercial!.etiqueta, ded), 'Curso en vivo · jueves 25 de febrero · 5:00 p.m.');
  assert.equal(
    rellenar(ded.comercial!.seo.descripcion, ded),
    'Curso en vivo: qué gastos sí son deducibles, errores de factura que el SAT rechaza y cómo ordenar tus gastos. 25 de febrero, 3 horas, $450 IVA incluido.'
  );
  assert.equal(rellenar(ded.comercial!.incluye.respaldo.titulo, ded), 'Tus $450 se descuentan.');
  assert.equal(rellenar(ded.comercial!.detras.imparte, ded), 'Imparte: Edgar Lugo, Socio Director de Grupo LGO');

  // Cambiar precio, fecha o bono en los datos cambia los textos.
  const otro: Curso = {
    ...ded,
    precio: { ...ded.precio!, monto: 500 },
    edicion: { ...ded.edicion!, fechaISO: '2027-03-04', bono: { texto: 'algo', limite: 20 } }
  };
  assert.equal(rellenar(ded.comercial!.botones.inscripcion, otro), 'Quiero mi lugar · $500');
  assert.equal(rellenar(ded.comercial!.etiqueta, otro), 'Curso en vivo · jueves 4 de marzo · 5:00 p.m.');
  assert.equal(rellenar(ded.comercial!.tarjeta.bono, otro), 'Los primeros 20 inscritos reciben algo');
  assert.throws(() => rellenar('{noExiste}', ded));
});

test('duración en texto', () => {
  assert.equal(duracion(ded.edicion!), '3 horas');
  assert.equal(duracion({ ...ded.edicion!, horaFin: '18:00' }), '1 hora');
  assert.equal(duracion({ ...ded.edicion!, horaFin: '19:30' }), '2 horas 30 minutos');
});

test('textos de fecha, cierre y bono se reconocen para ocultarlos al cerrar', () => {
  const c = ded.comercial!;
  assert.ok(dependeDeEdicion(c.etiqueta));
  assert.ok(dependeDeEdicion(c.tarjeta.bono));
  assert.ok(dependeDeEdicion(c.incluye.items[2]));
  assert.ok(dependeDeEdicion(c.hechos[3]));
  assert.ok(!dependeDeEdicion(c.incluye.items[0]));
  assert.ok(!dependeDeEdicion(c.encabezado));
});

test('botón de inscripción: WhatsApp con mensaje, o pago con OT-2', () => {
  const wa = enlaceInscripcion({ ...ded, estado: 'fecha-anunciada' } as never, 'https://wa.me/523318761361');
  assert.equal(wa.externo, true);
  assert.equal(
    decodeURIComponent(wa.href.split('?text=')[1]),
    'Hola, quiero inscribirme al curso Deducciones que sí cuentan del 25 de febrero.'
  );
  const pago = enlaceInscripcion(
    { ...ded, estado: 'inscripciones-abiertas', edicion: { ...ded.edicion!, enlacePago: 'https://ejemplo.invalid/pago' } } as never,
    'https://wa.me/523318761361'
  );
  assert.deepEqual(pago, { href: 'https://ejemplo.invalid/pago', externo: false });
  // OT-2: Deducciones lleva a su formulario de inscripción.
  assert.deepEqual(enlaceInscripcion(ded as never, 'https://wa.me/523318761361'), {
    href: urlInscripcion(ded.slug),
    externo: false
  });
  assert.equal(rellenar(TEXTOS_INSCRIPCION.titulo, ded), 'Inscripción · Deducciones que sí cuentan');
  assert.equal(rellenar(TEXTOS_INSCRIPCION.boton, ded), 'Ir a pagar · $450');
});

test('datos estructurados: Course, Event y FAQPage con los valores de pantalla', () => {
  const ld = jsonLdComercial(ded as never, sitio, { path, imagen: '/og-cursos-deducciones.jpg', vigente: true });
  const tipos = ld.map((x) => x['@type']);
  assert.deepEqual(tipos, ['Course', 'Event', 'FAQPage']);
  const ev = ld[1] as Record<string, any>;
  assert.equal(ev.startDate, '2027-02-25T17:00:00-06:00');
  assert.equal(ev.endDate, '2027-02-25T20:00:00-06:00');
  assert.equal(ev.eventAttendanceMode, 'https://schema.org/OnlineEventAttendanceMode');
  assert.equal(ev.offers.price, 450);
  assert.equal(ev.offers.priceCurrency, 'MXN');
  assert.equal(ev.offers.validThrough, '2027-02-24T23:59:59-06:00');
  assert.equal(ev.organizer.name, 'Grupo LGO');
  assert.equal(ev.performer.name, 'Edgar Lugo');
  const faq = ld[2] as Record<string, any>;
  assert.equal(faq.mainEntity.length, 22);
  assert.equal(faq.dateModified, '2026-12-16');

  // Cerrado: sin Event, sin oferta ni fechas.
  const cerrado = jsonLdComercial(ded as never, sitio, { path, imagen: '/x.jpg', vigente: false });
  assert.deepEqual(cerrado.map((x) => x['@type']), ['Course', 'FAQPage']);
  assert.equal('offers' in cerrado[0], false);
});

test('sin artículos de ley, razón social ni cupo en textos ni datos estructurados', () => {
  const ld = JSON.stringify(
    jsonLdComercial(ded as never, sitio, { path, imagen: '/og.jpg', vigente: true })
  );
  const todo = [...textosComerciales(ded), ld].join('\n');
  for (const prohibido of [/LISR/, /\bCFF\b/, /\bart(í|i)culo/i, /\bArt\./, /Servicios Digitales/, /\bSAS\b/, /lugares/, /\b100\b/, /cupo/i, /maximumAttendeeCapacity/]) {
    assert.doesNotMatch(todo, prohibido, String(prohibido));
  }
});

test('condiciones vigentes (para correos), sin razón social', () => {
  assert.deepEqual(ded.condiciones, [
    'No hay reembolsos. Si no puedes asistir, recibes la grabación completa de la sesión.',
    'Si después del curso contratas con Grupo LGO la contabilidad o una revisión dentro de los 60 días siguientes, el costo del curso se descuenta de tu primera factura.',
    'El contenido es general; la situación de cada contribuyente se revisa caso por caso.'
  ]);
  assert.equal(ded.edicion!.cupo, 100);
});

test('imagen para redes al día con los datos (si falla: node scripts/og-curso-deducciones.mjs)', () => {
  const sello = JSON.parse(readFileSync(new URL('./og-deducciones.json', import.meta.url), 'utf8'));
  assert.deepEqual(sello, {
    encabezado: ded.comercial!.encabezado,
    fecha: fechaLarga(ded.edicion!.fechaISO),
    horario: rangoHorario(ded.edicion!.horaInicio, ded.edicion!.horaFin),
    precio: precioTexto(ded.precio!)
  });
});

test('páginas de resultado: textos con los datos del curso', () => {
  const R = TEXTOS_INSCRIPCION.resultados;
  assert.equal(rellenar(R.aprobado.texto, ded), 'Recibimos tu pago de $450. Te contactaremos para confirmar tu lugar.');
  assert.equal(rellenar(TEXTOS_INSCRIPCION.queSigue.pasos[2], ded), 'El 25 de febrero, conéctate a las 5:00 p.m.');
  // La página no conoce el consecutivo: ningún texto de resultado habla del bono.
  assert.doesNotMatch(JSON.stringify(R), /bono|primeros|\{bono/i);
});

test('calendario .ics en URL fija, fuera de /inscripcion/', () => {
  assert.equal(urlCalendario(ded.slug), '/cursos/deducciones-que-si-cuentan/sesion.ics');
});

test('calendario .ics: hora de la sesión en UTC, sin enlace de videollamada', () => {
  const ics = icsSesion(ded as never, 'lgo.mx');
  assert.ok(ics.endsWith('\r\n'));
  const l = ics.split('\r\n');
  assert.ok(l.includes('UID:CUR-DED-2027-01@lgo.mx'));
  assert.ok(l.includes('DTSTART:20270225T230000Z')); // 5:00 p.m. del centro de México
  assert.ok(l.includes('DTEND:20270226T020000Z'));   // 8:00 p.m.
  assert.ok(l.includes('SUMMARY:Deducciones que sí cuentan'));
  assert.ok(l.includes('LOCATION:En vivo por videollamada'));
  assert.doesNotMatch(ics, /https?:\/\//);
});

test('calendario en un toque (OT-3): Google y Outlook con la hora de la sesión', async () => {
  const { enlaceGoogleCalendar, enlaceOutlook } = await import('./calendario.ts');
  const { urlPaginaCalendario } = await import('./inscripcion.ts');
  assert.equal(urlPaginaCalendario(ded.slug), '/cursos/deducciones-que-si-cuentan/calendario/');
  const g = new URL(enlaceGoogleCalendar(ded as never));
  assert.equal(g.hostname, 'calendar.google.com');
  assert.equal(g.searchParams.get('action'), 'TEMPLATE');
  assert.equal(g.searchParams.get('dates'), '20270225T230000Z/20270226T020000Z');
  const o = new URL(enlaceOutlook(ded as never));
  assert.equal(o.searchParams.get('startdt'), '2027-02-25T23:00:00.000Z');
  assert.equal(o.searchParams.get('enddt'), '2027-02-26T02:00:00.000Z');
});

test('pregunta 9 (OT-7c): plazo de la factura, igual en pantalla y en FAQPage', () => {
  const nueva =
    'Por regla general, la factura debe llevar fecha del mismo año en que hiciste el gasto. La ley te da hasta el día en que debes presentar tu declaración anual para tenerla en tu poder, pero no para que te la emitan con fecha del año siguiente. Lo demás, como la forma de pago, tiene que estar bien hecho desde el momento del gasto.';
  const pregunta = '¿Hasta cuándo puedo pedir la factura de un gasto?';
  const ld = jsonLdComercial(ded as never, sitio, { path, imagen: '/og.jpg', vigente: true });
  const faq = (ld[2] as Record<string, any>).mainEntity as { name: string; acceptedAnswer: { text: string } }[];
  const enLd = faq.filter((q) => q.name === pregunta);
  assert.equal(enLd.length, 1);
  assert.equal(enLd[0].acceptedAnswer.text, nueva);
  assert.ok(textosComerciales(ded).some((t) => t === nueva), 'la respuesta visible es la nueva');
  assert.doesNotMatch(JSON.stringify(ld), /Todo lo demás, como la forma de pago/);
});
