import { adminUnavailable, requireAdmin } from '../../../_shared/adminAuth.js'
import { methodNotAllowed, noContent } from '../../../_shared/catalog.js'
import { mercadoPagoProvider } from '../../../_shared/mercadoPago.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'DELETE') return methodNotAllowed('DELETE')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth

  try {
    const storeId = auth.activeStore.id
    await env.DB.batch([
      env.DB.prepare('DELETE FROM mercado_pago_authorizations WHERE store_id = ?').bind(storeId),
      env.DB.prepare('DELETE FROM store_integrations WHERE store_id = ? AND provider = ?').bind(storeId, mercadoPagoProvider),
    ])
    return noContent()
  } catch {
    return adminUnavailable()
  }
}
