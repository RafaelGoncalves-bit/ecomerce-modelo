import { apiError, methodNotAllowed } from '../../_shared/catalog.js'
import { checkoutWebhookSecret, paymentIdPattern, reconcileCheckoutWebhook } from '../../_shared/checkoutPayments.js'
import { integrationKeyAvailable } from '../../_shared/integrations.js'
import { readJsonBody } from '../../_shared/request.js'

const encoder = new TextEncoder()
const storeIdPattern = /^[a-z0-9-]{1,64}$/

async function validSignature(request, secret, paymentId) {
  const requestId = request.headers.get('x-request-id') || ''
  const signature = request.headers.get('x-signature') || ''
  if (!/^[\w.-]{1,128}$/.test(requestId) || signature.length > 512) return false

  const signatureFields = signature.split(',').map((part) => part.trim())
  const timestamps = signatureFields.filter((part) => /^ts=\d{10,13}$/.test(part))
  const signatures = signatureFields.filter((part) => /^v1=[a-f0-9]{64}$/i.test(part))
  if (timestamps.length !== 1 || signatures.length !== 1) return false
  const timestamp = timestamps[0].slice(3)
  const timestampMs = Number(timestamp) * (timestamp.length === 10 ? 1000 : 1)
  const now = Date.now()
  if (timestampMs >= now + 5 * 60 * 1000 || timestampMs < now - 24 * 60 * 60 * 1000) return false

  const bytes = Uint8Array.from(signatures[0].slice(3).match(/../g), (pair) => Number.parseInt(pair, 16))
  const manifest = `id:${paymentId};request-id:${requestId};ts:${timestamp};`
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  return await crypto.subtle.verify('HMAC', key, bytes, encoder.encode(manifest))
}

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return methodNotAllowed('POST')
  const secret = checkoutWebhookSecret(env)
  if (!secret || !integrationKeyAvailable(env) || !env.DB) return apiError('Notificações temporariamente indisponíveis.', 503)
  const { searchParams } = new URL(request.url)
  const paymentId = searchParams.get('data.id') || ''
  try {
    if (!paymentIdPattern.test(paymentId) || !await validSignature(request, secret, paymentId)) {
      return apiError('Notificação não autorizada.', 401)
    }
    const payload = await readJsonBody(request, 8192)
    if (payload instanceof Response) return payload
    if (String(payload?.data?.id ?? '') !== paymentId) return apiError('Notificação inválida.', 400)
    if (payload?.type === 'payment') {
      const storeValue = searchParams.get('store') || ''
      const userValue = String(payload.user_id ?? '')
      const storeId = storeIdPattern.test(storeValue) ? storeValue : ''
      const userId = paymentIdPattern.test(userValue) ? userValue : ''
      const handled = await reconcileCheckoutWebhook(env, { storeId, userId }, paymentId)
      if (!handled) return apiError('A conferência do pagamento está temporariamente indisponível.', 503)
    }
    return new Response(null, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return apiError('Não foi possível processar a notificação.', 503)
  }
}
