import { normalizeSiteContent } from '../../../shared/siteContent.js'
import { validateStoreTheme } from '../../../shared/storeDomain.js'
import { requireAdmin } from '../../_shared/adminAuth.js'
import { apiError, methodNotAllowed } from '../../_shared/catalog.js'
import { toStoreTheme } from '../../_shared/tenant.js'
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

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth

  try {
    if (request.method === 'GET') {
      return await readPublishedSiteContent(env.DB, auth.activeStore.id, toStoreTheme(auth.activeStore))
    }

    const payload = await readSiteContentPayload(request)
    if (payload instanceof Response) return payload
    if (!isSiteContentVersion(payload?.version)) {
      return apiError('Informe a versão atual do conteúdo da loja.', 400)
    }

    const { content, error } = normalizeSiteContent(payload.content)
    if (error) return apiError(error, 400)
    const themeCheck = validateStoreTheme(payload.theme ?? toStoreTheme(auth.activeStore))
    if (themeCheck.error) return apiError(themeCheck.error, 400)
    return await publishSiteContent(env.DB, auth.activeStore.id, content, payload.version, themeCheck.theme)
  } catch (error) {
    console.error('Falha ao editar o conteúdo da loja no D1.', error)
    return siteContentUnavailable()
  }
}
