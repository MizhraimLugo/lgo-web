// /cursos/<slug>/inscripcion/sesion.ics — archivo de calendario de la sesión
// (botón "Agregar a mi calendario" de la página de pago aprobado).
import type { APIRoute } from 'astro';
import { business } from '@data/business';
import { cursos, icsSesion, tieneComercial } from '@data/cursos/index.ts';

export function getStaticPaths() {
  return cursos
    .filter((c) => tieneComercial(c) && c.edicion)
    .map((course) => ({ params: { slug: course.slug }, props: { course } }));
}

export const GET: APIRoute = ({ props }) => {
  const dominio = new URL(business.url).hostname;
  return new Response(icsSesion(props.course, dominio), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8' }
  });
};
