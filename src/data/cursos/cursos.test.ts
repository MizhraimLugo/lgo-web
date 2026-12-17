// Pruebas de la fuente única de cursos.
// Corre con: node --test src/data/cursos/cursos.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cursos, cursoPorClave } from './index.ts';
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
  textoCta
} from './formato.ts';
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
  assert.equal(ded.estado, 'fecha-anunciada');
  assert.equal(
    etiquetaPagina(ded, antes),
    'En vivo por videollamada · Jueves 25 de febrero de 2027 · 5:00 a 8:00 p.m. (centro de México)'
  );
  assert.equal(etiquetaTarjeta(ded, antes), 'En vivo · 25 de febrero');
  assert.equal(textoCta(ded), 'Apuntarme a la lista');
  assert.deepEqual(datosClave(ded), [
    { etiqueta: 'Fecha', valor: 'Jueves 25 de febrero de 2027' },
    { etiqueta: 'Horario', valor: '5:00 a 8:00 p.m., hora del centro de México' },
    { etiqueta: 'Formato', valor: 'En vivo por videollamada. La sesión se graba' },
    { etiqueta: 'Imparte', valor: 'Edgar Lugo, Socio Director, Grupo LGO' },
    { etiqueta: 'Inversión', valor: '$450 MXN, IVA incluido' },
    { etiqueta: 'Cupo', valor: '30 lugares' }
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
  const sinLiga: Curso = { ...ded, estado: 'inscripciones-abiertas' };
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
