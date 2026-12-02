import { methodNotAllowed } from '../_shared/catalog.js'
import { readPublishedSiteContent, siteContentUnavailable } from '../_shared/siteContent.js'
import { resolvePublicStore } from '../_shared/tenant.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET')
  if (!env.DB) return siteContentUnavailable()

  try {
    const store = await resolvePublicStore(request, env)
    if (store instanceof Response) return store
    return await readPublishedSiteContent(env.DB, store.id)
  } catch (error) {
    console.error('Falha ao ler o conteúdo da loja no D1.', error)
    return siteContentUnavailable()
  }
}
