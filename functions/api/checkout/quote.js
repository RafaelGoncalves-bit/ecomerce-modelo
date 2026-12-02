import { apiError, json, methodNotAllowed } from '../../_shared/catalog.js'
import {
  checkoutContext, checkoutOriginError, checkoutPostalCode, checkoutRateLimit, checkoutShippingOptions,
  checkoutUnavailable, readCheckoutItems, snapshotCheckoutItems,
} from '../../_shared/publicCheckout.js'
import { readJsonBody } from '../../_shared/request.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return methodNotAllowed('POST')
  const originError = checkoutOriginError(request)
  if (originError) return originError
  const payload = await readJsonBody(request, 4096)
  if (payload instanceof Response) return payload
  const items = readCheckoutItems(payload?.items)
  if (items instanceof Response) return items

  try {
    const checkout = await checkoutContext(request, env)
    if (checkout instanceof Response) return checkout
    if (!checkout.available) return apiError('O checkout online está indisponível nesta loja.', 409)
    const limited = await checkoutRateLimit(env, request, checkout.store.id, 'quote')
    if (limited) return limited
    const snapshot = await snapshotCheckoutItems(env.DB, checkout.store.id, items)
    if (snapshot instanceof Response) return snapshot
    const options = await checkoutShippingOptions(env, checkout, checkoutPostalCode(payload?.postalCode), items)
    if (options instanceof Response) return options
    return json({ options, subtotalInCents: snapshot.subtotalInCents })
  } catch {
    return checkoutUnavailable()
  }
}
