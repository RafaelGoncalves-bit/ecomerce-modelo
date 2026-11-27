import { normalizeSiteContent } from '../../../shared/siteContent.js'
import { requireAdmin } from '../../_shared/adminAuth.js'
import { apiError, methodNotAllowed } from '../../_shared/catalog.js'
import {
  isSiteContentVersion,
  publishSiteContent,
  readPublishedSiteContent,
  readSiteContentPayload,
  siteContentUnavailable,
} from '../../_shared/siteContent.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'PUT') return methodNotAllowed('GET, PUT')

  const denied = await requireAdmin(context)
  if (denied) return denied

  try {
    if (request.method === 'GET') return await readPublishedSiteContent(env.DB)

    const payload = await readSiteContentPayload(request)
    if (payload instanceof Response) return payload
    if (!isSiteContentVersion(payload?.version)) {
      return apiError('Informe a versão atual do conteúdo da loja.', 400)
    }

    const { content, error } = normalizeSiteContent(payload.content)
    if (error) return apiError(error, 400)
    return await publishSiteContent(env.DB, content, payload.version)
  } catch (error) {
    console.error('Falha ao editar o conteúdo da loja no D1.', error)
    return siteContentUnavailable()
  }
}
