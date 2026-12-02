import { apiError, json, methodNotAllowed } from '../_shared/catalog.js'
import { createPublicCheckout } from '../_shared/checkoutPayments.js'
import {
  checkoutContext, checkoutOriginError, checkoutRateLimit, checkoutUnavailable, readCheckoutPurchase,
} from '../_shared/publicCheckout.js'
import { readJsonBody } from '../_shared/request.js'

export async function onRequest({ request, env }) {
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed('GET, POST')
  if (request.method === 'POST') {
    const originError = checkoutOriginError(request)
    if (originError) return originError
  }
  try {
    const checkout = await checkoutContext(request, env)
    if (checkout instanceof Response) return checkout
    if (request.method === 'GET') {
      return json({
        available: checkout.available,
        mode: checkout.available ? checkout.settings.mode : null,
        testMode: checkout.available && !checkout.payment.metadata.liveMode,
        pickupInstructions: checkout.available && checkout.settings.mode === 'pickup' ? checkout.settings.pickupInstructions : '',
      })
    }
    if (!checkout.available) return apiError('O pagamento online ainda não está disponível nesta loja.', 409)
    const payload = await readJsonBody(request)
    if (payload instanceof Response) return payload
    const purchase = readCheckoutPurchase(payload)
    if (purchase instanceof Response) return purchase
    const limited = await checkoutRateLimit(env, request, checkout.store.id, 'create')
    if (limited) return limited
    return await createPublicCheckout(request, env, checkout, purchase)
  } catch {
    return checkoutUnavailable()
  }
}
