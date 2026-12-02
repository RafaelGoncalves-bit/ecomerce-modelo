import { requireAdmin } from '../../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed, noContent } from '../../../_shared/catalog.js'
import { correiosProvider, readCorreiosSettings } from '../../../_shared/correios.js'
import { deleteIntegration, integrationKeyAvailable, saveIntegration, sealIntegration } from '../../../_shared/integrations.js'
import { readJsonBody } from '../../../_shared/request.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'PUT' && request.method !== 'DELETE') return methodNotAllowed('PUT, DELETE')

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  const storeId = auth.activeStore.id

  try {
    if (request.method === 'DELETE') {
      await deleteIntegration(env.DB, storeId, correiosProvider)
      return noContent()
    }
    if (!integrationKeyAvailable(env)) return apiError('A conexão com os Correios precisa ser habilitada na plataforma.', 503)

    const payload = await readJsonBody(request, 4096)
    if (payload instanceof Response) return payload
    const settings = readCorreiosSettings(payload)
    if (settings instanceof Response) return settings

    const { accessKey, metadata } = settings
    const sealed = await sealIntegration(env, storeId, correiosProvider, { accessKey })
    await saveIntegration(env.DB, storeId, correiosProvider, sealed, metadata)
    return json({ configured: true, ...metadata })
  } catch {
    return apiError('Não foi possível atualizar a conexão com os Correios.', 503)
  }
}
