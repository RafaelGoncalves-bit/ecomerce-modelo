import { requireAdmin } from '../../../_shared/adminAuth.js'
import { methodNotAllowed, productIdPattern } from '../../../_shared/catalog.js'
import { orderNotFound, ordersUnavailable, updateOrder } from '../../../_shared/orders.js'

export async function onRequest(context) {
  const { request, env, params } = context
  if (request.method !== 'PATCH') return methodNotAllowed('PATCH')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  if (!productIdPattern.test(params.id)) return orderNotFound()

  try {
    return await updateOrder(env.DB, auth.activeStore.id, params.id, request)
  } catch {
    console.error('Falha ao atualizar um pedido no D1.')
    return ordersUnavailable()
  }
}
