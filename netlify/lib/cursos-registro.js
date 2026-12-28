// ════════════════════════════════════════════════════════════════
//  INSCRIPCIONES A CURSOS — lógica de negocio (OT-2)
// ════════════════════════════════════════════════════════════════
//
// Sin dependencias de red: recibe el almacén, la hoja y los avisos como
// parámetros, así las pruebas la ejercitan completa con dobles en memoria
// (cursos-registro.test.mjs). Las funciones de Netlify la conectan con
// Netlify Blobs, Google Sheets y Resend (cursos-servicios.js).
//
// Reglas:
//  · El alta de un inscrito la hace SOLO la notificación de Mercado Pago ya
//    validada y verificada contra la API (curso-webhook). El regreso del
//    navegador no registra nada.
//  · Un pago aprobado = exactamente una fila, aunque la notificación llegue
//    repetida o dos veces al mismo tiempo: el pago se "reclama" con una
//    escritura que solo procede si la llave es nueva, y antes de escribir en
//    la hoja se busca el identificador del pago (por si un intento anterior
//    escribió la fila y falló después).
//  · Consecutivo por edición con escritura condicional (sin carreras). Los
//    primeros 30 reciben el bono; al llegar al cupo se cierra la inscripción.
//  · Pagos aprobados fuera de cierre o de cupo: fila "Revisar: …", sin
//    consecutivo, y aviso a contacto@lgo.mx. Nada se reembolsa en automático.
//
// Llaves del almacén (Netlify Blobs, almacén "cursos-inscripciones"):
//   inscripcion/<id>        datos del formulario + estado (pendiente | pagada)
//   pago/<paymentId>        reclamo del pago + fila + banderas de avisos
//   contador/<claveEdicion> número de pagos aprobados dentro de cupo

import { finCierreISO, instanteISO, ZONAS } from '../../src/data/cursos/formato.ts';

export const PREFIJO_INSCRIPCION = 'inscripcion/';
export const PREFIJO_PAGO = 'pago/';
export const PREFIJO_CONTADOR = 'contador/';

/** Un reclamo sin terminar más reciente que esto se considera "en proceso"
 *  (otra invocación lo está escribiendo): se pide a Mercado Pago reintentar. */
export const EN_PROCESO_MS = 2 * 60 * 1000;

/** Días que se guardan las inscripciones que nunca se pagaron. */
export const DIAS_PENDIENTES = 30;

/** Plazo tras el pago en que curso-estado entrega el identificador de evento.
 *  Meta empareja repetidos dentro de 48 h; con 24, abrir la liga en otro
 *  navegador no puede contar una segunda venta. */
export const PLAZO_EVENTO_MS = 24 * 3600 * 1000;

export const ESTATUS = {
  aprobado: 'Aprobado',
  fueraDeCupo: 'Revisar: fuera de cupo',
  fueraDeCierre: 'Revisar: fuera de cierre',
  pagoDuplicado: 'Revisar: pago duplicado'
};

// ── Referencia externa ──────────────────────────────────────────

/** "CUR-DED-2027-01:<id>" */
export const referenciaExterna = (claveEdicion, inscripcionId) => `${claveEdicion}:${inscripcionId}`;

/** Separa la referencia. Devuelve { claveEdicion, inscripcionId } o null. */
export function leerReferencia(ref) {
  if (typeof ref !== 'string') return null;
  const m = /^([A-Z0-9-]+):([0-9a-f-]{36})$/i.exec(ref);
  return m ? { claveEdicion: m[1], inscripcionId: m[2] } : null;
}

// ── Formulario ──────────────────────────────────────────────────

const limpiar = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const marcado = (v) => v === true || ['on', 'si', 'sí', 'true', '1'].includes(String(v ?? '').trim().toLowerCase());

/**
 * Valida los datos del formulario de inscripción. Devuelve
 * { ok: true, datos } o { ok: false, campos: [nombres con error] }.
 */
export function validarFormulario(entrada) {
  const e = entrada || {};
  const datos = {
    nombre: limpiar(e.nombre, 120),
    correo: limpiar(e.correo, 160).toLowerCase(),
    telefono: limpiar(e.telefono, 30),
    negocio: limpiar(e.negocio, 120),
    factura: e.factura === 'si' ? 'si' : e.factura === 'no' ? 'no' : '',
    privacidad: marcado(e.privacidad ?? e.aviso),
    comercial: marcado(e.comercial ?? e.mercadotecnia)
  };
  const campos = [];
  if (datos.nombre.length < 3) campos.push('nombre');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(datos.correo)) campos.push('correo');
  if (datos.telefono.replace(/\D/g, '').length < 10) campos.push('telefono');
  if (!datos.factura) campos.push('factura');
  if (!datos.privacidad) campos.push('privacidad');
  return campos.length ? { ok: false, campos } : { ok: true, datos };
}

// ── Disponibilidad ──────────────────────────────────────────────

/** Fin del día de cierre, como instante (mismo cálculo que la página). */
export function finDeCierre(edicion) {
  const iso = edicion ? finCierreISO(edicion) : undefined;
  return iso ? new Date(iso) : null;
}

/** Inicio de la sesión, como instante. */
function inicioSesion(edicion) {
  return new Date(instanteISO(edicion, edicion.horaInicio));
}

export async function leerContador(store, claveEdicion) {
  const r = await store.get(PREFIJO_CONTADOR + claveEdicion);
  return r ? Number(r.data?.aprobados || 0) : 0;
}

/**
 * ¿Se puede cobrar ahora? { abierto: true } o { abierto: false, motivo }.
 * motivo: 'estado' | 'cierre' | 'cupo'.
 */
export async function disponibilidad(store, curso, ahora = new Date()) {
  const e = curso.edicion;
  if (curso.estado !== 'inscripciones-abiertas' || !e || !curso.precio) return { abierto: false, motivo: 'estado' };
  const cierre = finDeCierre(e);
  if ((cierre && ahora >= cierre) || ahora >= inicioSesion(e)) return { abierto: false, motivo: 'cierre' };
  if ((await leerContador(store, e.clave)) >= e.cupo) return { abierto: false, motivo: 'cupo' };
  return { abierto: true };
}

// ── Alta de inscripción pendiente ───────────────────────────────

/** `evento`: identificador aleatorio para medir la compra; no se deriva de
 *  ningún dato del alumno ni del pago. */
export async function crearInscripcion(store, curso, datos, { id, evento, origen, ahora = new Date() }) {
  const inscripcion = {
    id,
    curso: curso.clave,
    claveEdicion: curso.edicion.clave,
    ...datos,
    estado: 'pendiente',
    ...(evento ? { evento } : {}),
    ...(origen ? { origen } : {}),
    creado: ahora.toISOString()
  };
  await store.set(PREFIJO_INSCRIPCION + id, inscripcion);
  return inscripcion;
}

// ── Preferencia de Checkout Pro ─────────────────────────────────

/** Fecha en el formato de Mercado Pago, en la zona de la edición:
 *  2027-02-24T23:59:59.000-06:00 */
function fechaMP(d, edicion) {
  const desfase = ZONAS[edicion.zonaHoraria].desfase;
  const min = (desfase[0] === '-' ? -1 : 1) * (Number(desfase.slice(1, 3)) * 60 + Number(desfase.slice(4, 6)));
  const local = new Date(d.getTime() + min * 60000).toISOString().slice(0, 23);
  return `${local}${desfase}`;
}

/**
 * Cuerpo de la preferencia. Precio y edición salen del curso (fuente única).
 * Medios: tarjeta de crédito o débito y saldo de Mercado Pago, un solo pago,
 * sin efectivo. El cobro deja de servir al terminar el día de cierre.
 */
export function cuerpoPreferencia({ curso, inscripcion, base, titulo, ahora = new Date() }) {
  const e = curso.edicion;
  const ruta = `/cursos/${curso.slug}/inscripcion`;
  const cierre = finDeCierre(e);
  const cuerpo = {
    items: [{
      id: e.clave,
      title: titulo,
      quantity: 1,
      unit_price: Number(curso.precio.monto),
      currency_id: curso.precio.moneda
    }],
    payer: { name: inscripcion.nombre, email: inscripcion.correo },
    external_reference: referenciaExterna(e.clave, inscripcion.id),
    metadata: { inscripcion_id: inscripcion.id, edicion: e.clave },
    back_urls: {
      success: `${base}${ruta}/aprobado/`,
      pending: `${base}${ruta}/pendiente/`,
      failure: `${base}${ruta}/rechazado/`
    },
    notification_url: `${base}/.netlify/functions/curso-webhook?source_news=webhooks`,
    payment_methods: {
      excluded_payment_types: [
        { id: 'ticket' }, // efectivo (OXXO, 7-Eleven…)
        { id: 'atm' },
        { id: 'bank_transfer' },
        { id: 'digital_currency' } // Mercado Crédito (financiamiento)
      ],
      installments: 1
    },
    expires: true,
    expiration_date_from: fechaMP(ahora, e),
    expiration_date_to: fechaMP(cierre ?? inicioSesion(e), e)
  };
  if (base.startsWith('https://')) cuerpo.auto_return = 'approved';
  return cuerpo;
}

// ── Fila de la hoja ─────────────────────────────────────────────

const MEDIOS = {
  credit_card: 'Tarjeta de crédito',
  debit_card: 'Tarjeta de débito',
  prepaid_card: 'Tarjeta prepagada',
  account_money: 'Saldo Mercado Pago'
};

export function medioDePago(pago) {
  const tipo = MEDIOS[pago.payment_type_id] || pago.payment_type_id || '';
  const metodo = pago.payment_method_id && pago.payment_type_id !== 'account_money' ? ` (${pago.payment_method_id})` : '';
  return `${tipo}${metodo}`.trim();
}

/** "2027-01-10 14:32" en hora del centro de México. */
export function fechaHoraCDMX(iso) {
  const d = new Date(iso);
  return new Date(d.getTime() - 6 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ');
}
// (La hoja está configurada en America/Mexico_City; México no aplica horario de verano.)

/** Columnas de la pestaña "Inscritos", en orden. */
export const COLUMNAS = [
  'Fecha y hora', 'Clave de edición', 'Nombre', 'Correo', 'Teléfono', 'Negocio',
  'Requiere factura', 'Medio de pago', 'Identificador del pago', 'Estatus',
  'Consecutivo', 'Identificador de inscripción', 'Origen'
];

export function filaHoja({ inscripcion, pago, estatus, consecutivo }) {
  return [
    fechaHoraCDMX(pago.date_approved || pago.date_created || new Date().toISOString()),
    inscripcion.claveEdicion,
    inscripcion.nombre,
    inscripcion.correo,
    inscripcion.telefono,
    inscripcion.negocio || '',
    inscripcion.factura === 'si' ? 'Sí' : 'No',
    medioDePago(pago),
    String(pago.id),
    estatus,
    consecutivo ?? '',
    inscripcion.id,
    textoOrigen(inscripcion.origen)
  ];
}

// ── Origen de campaña ───────────────────────────────────────────
// De qué campaña llegó la inscripción, solo para la columna "Origen" de la
// hoja. Se toman únicamente estos cuatro parámetros de la visita en que la
// persona se inscribe: nunca fbclid, la dirección completa, la IP ni otro
// identificador. No se manda a Meta ni a los registros. Un valor raro o
// vacío nunca impide la inscripción: se limpia o se descarta.

export const PARAMS_ORIGEN = {
  fuente: 'utm_source',
  medio: 'utm_medium',
  campana: 'utm_campaign',
  anuncio: 'utm_content'
};
const LARGO_ORIGEN = 80;

/** Limpia un valor: solo letras, números, espacio y _ - . | ( ), sin signo
 *  inicial que una hoja lea como fórmula, y a lo más 80 caracteres. */
export function limpiarValorOrigen(v) {
  if (typeof v !== 'string') return '';
  return v
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} _\-.|()]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-+=@\s]+/, '')
    .slice(0, LARGO_ORIGEN)
    .trim();
}

/** Toma los cuatro parámetros de la entrada (formulario o JSON). Devuelve
 *  null si no hay ninguno utilizable. Nunca lanza. */
export function leerOrigen(entrada) {
  try {
    const o = {};
    for (const [campo, param] of Object.entries(PARAMS_ORIGEN)) {
      const v = limpiarValorOrigen(entrada?.[param]);
      if (v) o[campo] = v;
    }
    return Object.keys(o).length ? o : null;
  } catch {
    return null;
  }
}

/** Texto de la columna "Origen": fuente / medio / campaña / anuncio. Si falta
 *  una parte dice "sin dato" en su lugar; sin ninguna, "Sin dato". No supone
 *  "orgánico". */
export function textoOrigen(origen) {
  const partes = Object.keys(PARAMS_ORIGEN).map((k) => limpiarValorOrigen(origen?.[k]));
  if (!partes.some(Boolean)) return 'Sin dato';
  return partes.map((p) => p || 'sin dato').join(' / ');
}

// ── Consecutivo (escritura condicional) ─────────────────────────

/**
 * Toma el siguiente consecutivo si queda cupo. Devuelve el número o null si
 * el cupo ya está lleno. Seguro ante notificaciones simultáneas.
 */
export async function tomarConsecutivo(store, claveEdicion, cupo) {
  const llave = PREFIJO_CONTADOR + claveEdicion;
  for (let intento = 0; intento < 20; intento++) {
    const actual = await store.get(llave);
    const aprobados = actual ? Number(actual.data?.aprobados || 0) : 0;
    if (aprobados >= cupo) return null;
    const nuevo = { aprobados: aprobados + 1, actualizado: new Date().toISOString() };
    const ok = actual
      ? await store.setIfMatch(llave, nuevo, actual.etag)
      : await store.setIfNew(llave, nuevo);
    if (ok) return aprobados + 1;
  }
  throw new Error('No se pudo tomar consecutivo (demasiada concurrencia)');
}

// ── Procesar un pago notificado ─────────────────────────────────

/**
 * Procesa un pago ya consultado en la API de Mercado Pago.
 *
 * deps: { store, hoja: { existePago(id), agregarFila(fila) },
 *         avisos: { pagoAprobado(info), cupoLleno(info), revisar(info), alumno(info), publicar() } }
 *
 * Devuelve { resultado, reintentar }. `reintentar: true` = responder con error
 * para que Mercado Pago vuelva a notificar (hoja caída u otra invocación en
 * curso).
 */
export async function procesarPago(deps, { curso, pago, ahora = new Date() }) {
  const { store, hoja, avisos } = deps;
  const ref = leerReferencia(pago.external_reference);
  const e = curso?.edicion;
  if (!ref || !e || ref.claveEdicion !== e.clave) return { resultado: 'otra referencia' };
  if (pago.status !== 'approved') return { resultado: `no aprobado (${pago.status})` };
  if (Number(pago.transaction_amount) !== Number(curso.precio.monto) || pago.currency_id !== curso.precio.moneda) {
    await avisos.revisar({ motivo: 'monto distinto', pago, inscripcion: null }).catch(() => {});
    return { resultado: 'monto distinto' };
  }

  const llavePago = PREFIJO_PAGO + String(pago.id);
  let registro = await store.get(llavePago);

  if (!registro) {
    // Reclamo: solo una invocación gana.
    const reclamo = { pagoId: String(pago.id), inscripcionId: ref.inscripcionId, reclamado: ahora.toISOString(), hoja: false };
    const gano = await store.setIfNew(llavePago, reclamo);
    registro = await store.get(llavePago);
    if (!gano) {
      if (registro?.data?.hoja) return { resultado: 'repetido' };
      return { resultado: 'en proceso', reintentar: true };
    }
  } else if (registro.data.hoja) {
    return { resultado: 'repetido' };
  } else {
    // Reclamo sin terminar: si es reciente, otra invocación lo está trabajando.
    // Si se liberó (falla anterior) o quedó abandonado, se retoma con escritura
    // condicional para que solo una invocación lo haga.
    if (ahora - new Date(registro.data.reclamado) < EN_PROCESO_MS) return { resultado: 'en proceso', reintentar: true };
    const retomado = { ...registro.data, reclamado: ahora.toISOString() };
    if (!(await store.setIfMatch(llavePago, retomado, registro.etag))) return { resultado: 'en proceso', reintentar: true };
    registro = await store.get(llavePago);
  }

  let datos = registro.data;

  // Primera vez: decidir estatus y consecutivo, y fijar la fila.
  if (!datos.fila) {
    const insc = await store.get(PREFIJO_INSCRIPCION + ref.inscripcionId);
    if (!insc) {
      await avisos.revisar({ motivo: 'pago sin inscripción', pago, inscripcion: null }).catch(() => {});
      datos = { ...datos, hoja: true, sinInscripcion: true };
      await store.set(llavePago, datos);
      return { resultado: 'sin inscripción' };
    }
    const inscripcion = insc.data;
    const aprobadoEn = new Date(pago.date_approved || ahora);
    const cierre = finDeCierre(e);

    let estatus = ESTATUS.aprobado;
    let consecutivo = null;
    if (inscripcion.estado === 'pagada' && inscripcion.pagoId && inscripcion.pagoId !== String(pago.id)) {
      estatus = ESTATUS.pagoDuplicado;
    } else if (cierre && aprobadoEn >= cierre) {
      estatus = ESTATUS.fueraDeCierre;
    } else {
      consecutivo = await tomarConsecutivo(store, e.clave, e.cupo);
      if (consecutivo === null) estatus = ESTATUS.fueraDeCupo;
    }

    datos = {
      ...datos,
      estatus,
      consecutivo,
      fila: filaHoja({ inscripcion, pago, estatus, consecutivo }),
      inscripcion
    };
    await store.set(llavePago, datos);

    if (estatus === ESTATUS.aprobado) {
      await store.set(PREFIJO_INSCRIPCION + inscripcion.id, {
        ...inscripcion, estado: 'pagada', pagoId: String(pago.id), pagado: aprobadoEn.toISOString(), consecutivo
      });
    }
  }

  // Escribir la fila una sola vez.
  try {
    if (!(await hoja.existePago(String(pago.id)))) await hoja.agregarFila(datos.fila);
  } catch (err) {
    console.error('cursos: no se pudo escribir en la hoja', err?.message || err);
    // Se libera el reclamo para que el siguiente reintento lo retome.
    await store.set(llavePago, { ...datos, reclamado: new Date(0).toISOString() }).catch(() => {});
    return { resultado: 'hoja no disponible', reintentar: true };
  }
  datos = { ...datos, hoja: true, escrito: ahora.toISOString() };
  await store.set(llavePago, datos);

  // Avisos: cada uno a lo más una vez. Un fallo de correo no afecta el alta.
  const info = { curso, pago, inscripcion: datos.inscripcion, estatus: datos.estatus, consecutivo: datos.consecutivo };
  const marcar = async (bandera, fn) => {
    if (datos[bandera]) return;
    try {
      await fn();
      datos = { ...datos, [bandera]: true };
      await store.set(llavePago, datos);
    } catch (err) {
      console.error(`cursos: aviso ${bandera} falló`, err?.message || err);
    }
  };

  if (datos.estatus === ESTATUS.aprobado) {
    await marcar('avisoInterno', () => avisos.pagoAprobado(info));
    await marcar('avisoAlumno', () => avisos.alumno(info)); // OT-3
    if (datos.consecutivo === e.cupo) {
      await marcar('avisoCupo', async () => {
        await avisos.cupoLleno(info);
        await avisos.publicar(); // la página estática deja de ofrecer la inscripción
      });
    }
  } else {
    await marcar('avisoInterno', () => avisos.revisar({ motivo: datos.estatus, ...info }));
  }

  return { resultado: datos.estatus, consecutivo: datos.consecutivo };
}

// ── Estado para medir la compra ─────────────────────────────────

/**
 * Lo que la página de pago aprobado puede saber de una inscripción. Solo
 * "Aprobado" la marca como pagada: los estatus "Revisar" responden igual que
 * una pendiente o inexistente. Pasado el plazo (o en inscripciones anteriores
 * a este dato) sigue aprobada, pero sin identificador: ya no se mide.
 */
export async function estadoCompra(store, curso, inscripcionId, ahora = new Date()) {
  const insc = (await store.get(PREFIJO_INSCRIPCION + inscripcionId))?.data;
  if (insc?.estado !== 'pagada' || insc.claveEdicion !== curso.edicion?.clave) return { aprobada: false };
  const enPlazo = ahora - new Date(insc.pagado) < PLAZO_EVENTO_MS;
  return {
    aprobada: true,
    valor: Number(curso.precio.monto),
    moneda: curso.precio.moneda,
    ...(insc.evento && enPlazo ? { evento: insc.evento } : {})
  };
}

// ── Limpieza ────────────────────────────────────────────────────

/** Borra inscripciones pendientes con más de DIAS_PENDIENTES días. */
export async function limpiarPendientes(store, ahora = new Date()) {
  const limite = ahora.getTime() - DIAS_PENDIENTES * 24 * 3600 * 1000;
  let borradas = 0;
  for (const llave of await store.list(PREFIJO_INSCRIPCION)) {
    const r = await store.get(llave);
    if (r?.data?.estado === 'pendiente' && new Date(r.data.creado).getTime() < limite) {
      await store.delete(llave);
      borradas++;
    }
  }
  return borradas;
}
