import { planAllows } from '../../../shared/plans.js'
import { adminUnavailable, requireAdmin } from '../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../_shared/catalog.js'
import { visibleOrder } from '../../_shared/orders.js'

const dayMs = 86_400_000

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET') return methodNotAllowed('GET')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  const { id, planId } = auth.activeStore
  const days = Number(new URL(request.url).searchParams.get('dias') || 30)
  if (![7, 30, 90].includes(days)) return apiError('Selecione um período válido.', 400)
  if (days === 90 && !planAllows(planId, 'longReport')) return apiError('O período de 90 dias exige o plano Pro.', 403)
  const cutoff = Date.now() - days * dayMs
  const db = env.DB
  try {
    const values = await db.batch([
      db.prepare(`
        SELECT COUNT(*) AS total,
          COUNT(CASE WHEN status IN ('pending', 'confirmed') THEN 1 END) AS open,
          COUNT(CASE WHEN status != 'cancelled' AND payment_status = 'paid' THEN 1 END) AS paid,
          COALESCE(SUM(CASE WHEN status != 'cancelled' AND payment_status = 'paid' THEN total_in_cents END), 0) AS received
        FROM orders WHERE store_id = ? AND created_at >= ? AND ${visibleOrder}
      `).bind(id, cutoff),
      db.prepare('SELECT COUNT(*) AS productCount FROM products WHERE store_id = ?').bind(id),
      db.prepare(`
        SELECT id, customer_name AS customerName, status, payment_status AS paymentStatus, total_in_cents AS totalInCents,
          created_at AS createdAt FROM orders WHERE store_id = ? AND created_at >= ? AND ${visibleOrder}
        ORDER BY created_at DESC, id DESC LIMIT 5
      `).bind(id, cutoff),
      db.prepare('SELECT enabled, mode FROM store_checkout_settings WHERE store_id = ?').bind(id),
      db.prepare("SELECT provider, metadata FROM store_integrations WHERE store_id = ? AND provider IN ('mercado_pago','correios')").bind(id),
    ])
    const [summary, products, recent, settings, integrations] = values.map((result) => result.results)
    const mp = integrations.find((entry) => entry.provider === 'mercado_pago')
    return json({
      days, ...summary[0], productCount: products[0].productCount, recent,
      checkoutEnabled: Boolean(settings[0]?.enabled),
      mercadoPagoConnected: Boolean(mp && JSON.parse(mp.metadata).expiresAt > Date.now()),
      correiosConnected: integrations.some((entry) => entry.provider === 'correios'),
    })
  } catch {
    return adminUnavailable()
  }
}
