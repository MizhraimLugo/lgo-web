// ════════════════════════════════════════════════════════════════
//  PIXEL DE META — confirmación de una compra
// ════════════════════════════════════════════════════════════════
//
// La página a la que regresa Mercado Pago es estática y cualquiera puede
// abrirla: visitarla no prueba un pago. Antes de mandar `Purchase` se le
// pregunta al servidor (función curso-estado), que es el único que lo sabe.
//
// Módulo PURO: recibe la consulta, el almacenamiento y el reloj como
// parámetros, así las pruebas lo recorren completo en Node. Lo conecta la
// página src/pages/cursos/[slug]/inscripcion/[resultado].astro.

/** Respuesta de curso-estado. `evento` falta si ya no toca medir ese pago. */
export interface EstadoCompra {
  aprobada: boolean;
  valor?: number;
  moneda?: string;
  evento?: string;
}

export interface CompraConfirmada {
  valor: number;
  moneda: string;
  evento: string;
}

/** Espera antes de cada consulta, en ms: la notificación de Mercado Pago puede
 *  llegar después que la persona. En total, alrededor de un minuto. */
export const ESPERAS_MS = [0, 2000, 4000, 8000, 15000, 30000] as const;

/** Prefijo en localStorage de las compras que este navegador ya envió. */
export const PREFIJO_ENVIADA = 'lgo:compra:';

export interface DepsCompra {
  /** Pregunta al servidor. null = la consulta falló; se intenta de nuevo. */
  consultar: () => Promise<EstadoCompra | null>;
  /** Consentimiento publicitario vigente en este instante. */
  permitido: () => boolean;
  yaEnviada: (evento: string) => boolean;
  marcar: (evento: string) => void;
  enviar: (compra: CompraConfirmada) => void;
  esperar: (ms: number) => Promise<void>;
}

export type ResultadoCompra = 'enviada' | 'repetida' | 'sin permiso' | 'sin confirmar' | 'fuera de plazo';

/**
 * Consulta con límite y manda la compra una sola vez. Si el servidor no la
 * confirma, no manda nada. Marca ANTES de enviar: ante una falla a medias es
 * preferible perder un evento que contar dos ventas.
 */
export async function confirmarCompra(d: DepsCompra): Promise<ResultadoCompra> {
  for (const ms of ESPERAS_MS) {
    if (ms) await d.esperar(ms);
    if (!d.permitido()) return 'sin permiso';
    const e = await d.consultar().catch(() => null);
    if (e?.aprobada !== true) continue;
    if (!e.evento || !Number.isFinite(e.valor) || !e.moneda) return 'fuera de plazo';
    // Pudo retirar el consentimiento mientras respondía el servidor.
    if (!d.permitido()) return 'sin permiso';
    if (d.yaEnviada(e.evento)) return 'repetida';
    d.marcar(e.evento);
    d.enviar({ valor: e.valor as number, moneda: e.moneda, evento: e.evento });
    return 'enviada';
  }
  return 'sin confirmar';
}
