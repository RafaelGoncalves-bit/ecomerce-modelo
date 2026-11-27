import { methodNotAllowed } from '../_shared/catalog.js'
import { readPublishedSiteContent, siteContentUnavailable } from '../_shared/siteContent.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET')
  if (!env.DB) return siteContentUnavailable()
  try {
    return await readPublishedSiteContent(env.DB)
  } catch (error) {
    console.error('Falha ao ler o conteúdo da loja no D1.', error)
    return siteContentUnavailable()
  }
}
