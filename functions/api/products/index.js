import { catalogUnavailable, listProducts, methodNotAllowed } from '../../_shared/catalog.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET')
  if (!env.DB) return catalogUnavailable()

  try {
    return await listProducts(env.DB)
  } catch (error) {
    console.error('Falha ao consultar o catálogo D1.', error)
    return catalogUnavailable()
  }
}
