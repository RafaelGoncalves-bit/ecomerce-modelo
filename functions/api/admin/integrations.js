import { adminUnavailable, requireAdmin } from '../../_shared/adminAuth.js'
import { json, methodNotAllowed } from '../../_shared/catalog.js'
import { integrationKeyAvailable, readIntegration } from '../../_shared/integrations.js'
import { mercadoPagoConfig, mercadoPagoProvider } from '../../_shared/mercadoPago.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET') return methodNotAllowed('GET')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth

  try {
    const [mercadoPago, correios] = await Promise.all([
      readIntegration(env.DB, auth.activeStore.id, mercadoPagoProvider),
      readIntegration(env.DB, auth.activeStore.id, 'correios'),
    ])
    return json({
      mercadoPago: {
        available: Boolean(mercadoPagoConfig(env, auth.config.origin)),
        connected: Boolean(mercadoPago && mercadoPago.metadata.expiresAt > Date.now()),
        userId: mercadoPago?.metadata.userId ?? null,
        expiresAt: mercadoPago?.metadata.expiresAt ?? null,
      },
      correios: {
        available: integrationKeyAvailable(env),
        configured: Boolean(correios),
        cepOrigem: correios?.metadata.cepOrigem ?? '',
        servicos: correios?.metadata.servicos ?? [],
      },
    })
  } catch {
    return adminUnavailable()
  }
}
