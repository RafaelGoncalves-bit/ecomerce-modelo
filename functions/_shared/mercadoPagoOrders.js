import { adminUnavailable, requireAdmin } from './adminAuth.js'
import { apiError, methodNotAllowed, productIdPattern } from './catalog.js'
import { openIntegration, readIntegration } from './integrations.js'
import { mercadoPagoConfig, mercadoPagoProvider, proofHash } from './mercadoPago.js'
import { findOrder, orderNotFound } from './orders.js'
import { readJsonBody } from './request.js'

export async function withMercadoPagoOrder(context, operation) {
  const { request, env } = context
  if (request.method !== 'POST') return methodNotAllowed('POST')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  if (!mercadoPagoConfig(env, auth.config.origin)) {
    return apiError('Configure o Mercado Pago no domínio HTTPS do painel.', 503)
  }

  const input = await readJsonBody(request, 1024)
  if (input instanceof Response) return input
  if (typeof input?.orderId !== 'string' || !productIdPattern.test(input.orderId)) return orderNotFound()

  const db = env.DB
  const storeId = auth.activeStore.id
  try {
    const [order, integration] = await Promise.all([
      findOrder(db, storeId, input.orderId),
      readIntegration(db, storeId, mercadoPagoProvider),
    ])
    if (!order) return orderNotFound()
    if (!integration || integration.metadata.expiresAt <= Date.now()) {
      return apiError('Conecte o Mercado Pago da loja para continuar.', 409)
    }
    const { accessToken } = await openIntegration(env, storeId, mercadoPagoProvider, integration.sealed)
    const externalReference = 'vitrine_' + await proofHash(JSON.stringify([storeId, order.id]))
    return await operation({ db, storeId, order, integration, accessToken, externalReference })
  } catch {
    return adminUnavailable()
  }
}

export async function mercadoPagoOrderRequest(accessToken, path, body) {
  try {
    const response = await fetch('https://api.mercadopago.com' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        Accept: 'application/json',
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

const checkoutHosts = new Set(['www.mercadopago.com.br', 'www.mercadopago.com', 'mercadopago.com.br', 'mercadopago.com'])

export function validateCheckoutUrl(value, liveMode) {
  if (typeof value !== 'string' || value.length > 2048) return null
  try {
    const url = new URL(value)
    const allowedHost = liveMode ? checkoutHosts.has(url.hostname)
      : url.hostname === 'sandbox.mercadopago.com' || url.hostname === 'sandbox.mercadopago.com.br'
    if (!allowedHost || url.protocol !== 'https:' || url.port || url.username || url.password) return null
    return url.href
  } catch {
    return null
  }
}
