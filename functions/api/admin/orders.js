import { requireAdmin } from '../../_shared/adminAuth.js'
import { methodNotAllowed } from '../../_shared/catalog.js'
import { createOrder, listOrders, ordersUnavailable } from '../../_shared/orders.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'POST') return methodNotAllowed('GET, POST')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth

  try {
    if (request.method === 'GET') return await listOrders(env.DB, auth.activeStore.id, request)
    return await createOrder(env.DB, auth.activeStore.id, request)
  } catch {
    console.error('Falha ao acessar os pedidos no D1.')
    return ordersUnavailable()
  }
}
