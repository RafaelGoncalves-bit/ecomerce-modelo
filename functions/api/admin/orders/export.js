import { planAllows } from '../../../../shared/plans.js'
import { adminUnavailable, requireAdmin } from '../../../_shared/adminAuth.js'
import { apiError, methodNotAllowed } from '../../../_shared/catalog.js'
import { visibleOrder } from '../../../_shared/orders.js'

const statusNames = { pending: 'Aguardando', confirmed: 'Confirmado', completed: 'Concluído', cancelled: 'Cancelado' }

function csvField(value) {
  const text = String(value)
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET') return methodNotAllowed('GET')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  if (!planAllows(auth.activeStore.planId, 'orderExport')) return apiError('A exportação de pedidos exige o plano Pro.', 403)
  try {
    const { results } = await env.DB.prepare(`
      SELECT id, customer_name, status, payment_status, total_in_cents, created_at
      FROM orders WHERE store_id = ? AND ${visibleOrder} ORDER BY created_at DESC, id DESC LIMIT 5000
    `).bind(auth.activeStore.id).all()
    const rows = results.map((order) => [
      order.id.slice(0, 8).toUpperCase(), new Date(order.created_at).toISOString(), order.customer_name,
      statusNames[order.status], order.payment_status === 'paid' ? 'Pago' : 'Pendente',
      (order.total_in_cents / 100).toFixed(2).replace('.', ','),
    ].map(csvField).join(';'))
    const csv = ['Pedido;Data UTC;Cliente;Situação;Pagamento;Total BRL', ...rows].join('\r\n')
    return new Response('\uFEFF' + csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="pedidos.csv"',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return adminUnavailable()
  }
}
