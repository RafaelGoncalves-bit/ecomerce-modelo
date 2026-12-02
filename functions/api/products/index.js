import { catalogUnavailable, listProducts, methodNotAllowed } from '../../_shared/catalog.js'
import { resolvePublicStore } from '../../_shared/tenant.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET')
  if (!env.DB) return catalogUnavailable()

  try {
    const store = await resolvePublicStore(request, env)
    if (store instanceof Response) return store
    return await listProducts(env.DB, store.id)
  } catch (error) {
    console.error('Falha ao consultar o catálogo D1.', error)
    return catalogUnavailable()
  }
}
