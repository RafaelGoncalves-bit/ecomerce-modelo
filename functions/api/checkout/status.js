import { methodNotAllowed, productIdPattern } from '../../_shared/catalog.js'
import { checkoutStatusResponse, paymentIdPattern, readCheckoutOrder, verifyCheckoutReturn } from '../../_shared/checkoutPayments.js'
import { integrationKeyAvailable } from '../../_shared/integrations.js'
import { orderNotFound } from '../../_shared/orders.js'
import { checkoutOriginError, checkoutRateLimit, checkoutUnavailable } from '../../_shared/publicCheckout.js'
import { readJsonBody } from '../../_shared/request.js'
import { resolvePublicStore } from '../../_shared/tenant.js'

export async function onRequest({ request, env }) {
  if (!['GET', 'POST'].includes(request.method)) return methodNotAllowed('GET, POST')
  const orderId = new URL(request.url).searchParams.get('pedido') || ''
  if (!productIdPattern.test(orderId)) return orderNotFound()
  if (request.method === 'POST') {
    const originError = checkoutOriginError(request)
    if (originError) return originError
  }
  try {
    const store = await resolvePublicStore(request, env)
    if (store instanceof Response) return store
    const order = await readCheckoutOrder(env.DB, store.id, orderId)
    if (!order?.checkoutUrl) return orderNotFound()
    if (request.method === 'GET' || order.paymentId) return checkoutStatusResponse(order)

    const payload = await readJsonBody(request, 1024)
    if (payload instanceof Response) return payload
    const paymentId = payload?.paymentId
    if (typeof paymentId !== 'string' || !paymentIdPattern.test(paymentId) || !integrationKeyAvailable(env)) {
      return checkoutStatusResponse(order)
    }
    const limited = await checkoutRateLimit(env, request, store.id, 'verify')
    if (limited) return limited
    return await verifyCheckoutReturn(env, order, paymentId)
  } catch {
    return checkoutUnavailable()
  }
}
