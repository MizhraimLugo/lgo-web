// ════════════════════════════════════════════════════════════════
//  PIXEL DE META — configuración
// ════════════════════════════════════════════════════════════════
//
// El pixel mide que alguien vio una página y que salió a WhatsApp desde ella
// (en la landing de Modalidad 40, que no tiene formulario de conversión, ese
// clic ES la conversión). En los cursos con pago en línea mide además el inicio
// de la inscripción y la compra confirmada por el servidor.
//
// Quien aplica esta configuración es src/components/MetaPixel.astro, y solo
// después de que la persona acepte las cookies publicitarias. El consentimiento
// lo administra src/components/CookieConsent.astro, que es su única fuente de
// verdad; este módulo no lo consulta ni lo guarda.
//
// El identificador NO va incrustado en ninguna plantilla: sale de la variable
// de entorno `PUBLIC_META_PIXEL_ID`, que se da de alta en Netlify. Sin ella el
// pixel no se carga, acepte o no la persona. El pixel real solo opera en los
// dominios de HOSTS_REALES; en cualquier otro (vistas previas, local) se usa el
// de `PUBLIC_META_PIXEL_ID_PRUEBAS` o ninguno.
//
// Módulo PURO: lo importan plantillas .astro, el <script> cliente del
// componente y las pruebas en Node.

/**
 * Lectura de `PUBLIC_META_PIXEL_ID` y `PUBLIC_META_PIXEL_ID_PRUEBAS`.
 *
 * Astro sustituye `import.meta.env.PUBLIC_*` EN TIEMPO DE COMPILACIÓN, no en el
 * navegador: dar de alta la variable en Netlify no surte efecto hasta el
 * siguiente despliegue. En Node (las pruebas) `import.meta.env` no existe, de
 * ahí el acceso opcional.
 */
function leerId(nombre: 'PUBLIC_META_PIXEL_ID' | 'PUBLIC_META_PIXEL_ID_PRUEBAS'): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return (env?.[nombre] ?? '').trim();
}

/** Identificador del pixel. Cadena vacía = pixel apagado en todo el sitio. */
export const META_PIXEL_ID = leerId('PUBLIC_META_PIXEL_ID');

/** Pixel de pruebas para vistas previas y local. Opcional. */
export const META_PIXEL_ID_PRUEBAS = leerId('PUBLIC_META_PIXEL_ID_PRUEBAS');

/** Únicos dominios donde opera el pixel real. */
export const HOSTS_REALES: readonly string[] = ['lgo.mx', 'www.lgo.mx'];

/**
 * Pixel que corresponde a un dominio, o cadena vacía si ahí no se mide. Las
 * vistas previas cobran con Mercado Pago de prueba: aunque la variable real
 * tenga alcance en ellas, nunca deben mandar eventos al pixel real.
 */
export function pixelPara(
  host: string,
  real: string = META_PIXEL_ID,
  pruebas: string = META_PIXEL_ID_PRUEBAS
): string {
  if (HOSTS_REALES.includes(host.toLowerCase())) return real;
  return pruebas === real ? '' : pruebas;
}

/**
 * Si el pixel debe operar. Una sola condición, en un solo lugar, para que la
 * plantilla y el script cliente no la escriban cada uno a su manera.
 */
export function pixelActivo(id: string = META_PIXEL_ID || META_PIXEL_ID_PRUEBAS): boolean {
  return id.length > 0;
}

/**
 * Nombre de la landing de Modalidad 40. Viaja como `content_name` en el
 * `ViewContent` de la página y en el `Contact` de sus botones de WhatsApp.
 */
export const CONTENT_NAME_M40 = 'Amparo Modalidad 40';

/**
 * Nombre del envío de la autoevaluación. Se distingue del anterior a propósito:
 * quien termina la prueba y manda sus respuestas trae más intención que quien
 * pulsa un botón de la página, y en el Administrador de eventos los dos casos
 * deben poder separarse.
 */
export const CONTENT_NAME_M40_AUTOEVALUACION = 'Amparo Modalidad 40 - Autoevaluación';

/**
 * Evento de DOM con el que una isla avisa de una salida a WhatsApp que NO es un
 * clic en enlace (la autoevaluación abre la ventana con `window.open`). Un
 * escucha delegado no vería esas salidas; este evento las lleva a la misma
 * puerta de entrada que los clics.
 *
 * Detalle: `{ contentName?: string }`. Sin él se usa el nombre de la página.
 */
export const EVENTO_WHATSAPP = 'lgo:whatsapp';

/** Lo que se mide de un producto. Sale de la fuente del curso, no se escribe a mano. */
export interface ContenidoPixel {
  nombre: string;
  valor?: number;
  moneda?: string;
}

/** Contenido de un curso para el pixel, desde su archivo en src/data/cursos/. */
export function contenidoCurso(curso: {
  titulo: string;
  tituloCorto?: string;
  precio?: { monto: number; moneda: string };
}): ContenidoPixel {
  return {
    nombre: curso.tituloCorto || curso.titulo,
    ...(curso.precio ? { valor: curso.precio.monto, moneda: curso.precio.moneda } : {})
  };
}

/** Parámetros de Meta. `value` y `currency` van juntos o no van. */
export function parametros(c: ContenidoPixel): Record<string, string | number> {
  return {
    content_name: c.nombre,
    ...(Number.isFinite(c.valor) && c.moneda ? { value: c.valor as number, currency: c.moneda } : {})
  };
}

/** Evento de DOM: el cobro ya se creó y el navegador está por salir a pagar. */
export const EVENTO_INICIO_PAGO = 'lgo:inicio-pago';

/** Evento de DOM: el servidor confirmó el pago. Detalle: CompraConfirmada. */
export const EVENTO_COMPRA = 'lgo:compra';

/**
 * Ventana contra repetición del evento `Contact`, en milisegundos.
 *
 * La autoevaluación abre WhatsApp y además deja a la vista un enlace manual de
 * reintento: son dos caminos a la misma conversión y sin esta ventana se
 * contaría dos veces. Dos segundos cubren ese caso sin descartar clics
 * genuinamente distintos.
 */
export const VENTANA_ANTIRREPETICION_MS = 2000;
