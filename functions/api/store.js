import { catalogUnavailable, json, methodNotAllowed } from '../_shared/catalog.js'
import { resolvePublicStoreContext, toPublicStore } from '../_shared/tenant.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET')

  try {
    const resolved = await resolvePublicStoreContext(request, env)
    if (resolved instanceof Response) return resolved
    const origin = new URL(request.url).origin
    return json({
      store: toPublicStore(resolved.store, env, origin),
      isPlatformRoot: resolved.isPlatformRoot,
    })
  } catch (error) {
    console.error('Falha ao consultar a loja no D1.', error)
    return catalogUnavailable()
  }
}
