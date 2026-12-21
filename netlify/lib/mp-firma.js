// Validación de la firma x-signature de las notificaciones de Mercado Pago.
// La comparten /contratos (mp-webhook) y los cursos (curso-webhook).
// HMAC-SHA256 con MP_WEBHOOK_SECRET sobre "id:<data.id>;request-id:<x-request-id>;ts:<ts>;".
import crypto from 'node:crypto';

// Devuelve 'valid' | 'invalid' | 'skip'. 'skip' si no hay secret (no podemos validar).
export function validarFirma(event, dataId, secret = process.env.MP_WEBHOOK_SECRET) {
  if (!secret) { console.warn('mp-webhook: sin MP_WEBHOOK_SECRET; no se valida firma'); return 'skip'; }
  const h = event.headers || {};
  const xSignature = h['x-signature'] || h['X-Signature'] || '';
  const xRequestId = h['x-request-id'] || h['X-Request-Id'] || '';
  const parts = {};
  for (const seg of xSignature.split(',')) {
    const i = seg.indexOf('=');
    if (i > 0) parts[seg.slice(0, i).trim()] = seg.slice(i + 1).trim();
  }
  const ts = parts.ts, v1 = parts.v1;
  if (!ts || !v1) return 'invalid';
  const id = String(dataId == null ? '' : dataId).toLowerCase();
  const manifest = `id:${id};request-id:${xRequestId};ts:${ts};`;
  const calc = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  if (calc.length !== v1.length) return 'invalid';
  try {
    return crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(v1)) ? 'valid' : 'invalid';
  } catch { return 'invalid'; }
}

