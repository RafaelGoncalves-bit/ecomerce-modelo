import { requireAdmin } from '../../../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../../../_shared/catalog.js'
import { correiosProvider, quoteCorreios, readCorreiosParcel } from '../../../../_shared/correios.js'
import { integrationKeyAvailable, openIntegration, readIntegration } from '../../../../_shared/integrations.js'
import { readJsonBody } from '../../../../_shared/request.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'POST') return methodNotAllowed('POST')

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  if (!integrationKeyAvailable(env)) return apiError('A conexão com os Correios precisa ser habilitada na plataforma.', 503)

  const payload = await readJsonBody(request, 2048)
  if (payload instanceof Response) return payload
  const parcel = readCorreiosParcel(payload)
  if (parcel instanceof Response) return parcel

  try {
    const storeId = auth.activeStore.id
    const integration = await readIntegration(env.DB, storeId, correiosProvider)
    if (!integration) return apiError('Configure a conexão com os Correios antes de cotar o frete.', 409)

    const { accessKey } = await openIntegration(env, storeId, correiosProvider, integration.sealed)
    const quotes = await quoteCorreios(env, accessKey, integration.metadata, parcel)
    return quotes instanceof Response ? quotes : json(quotes)
  } catch {
    return apiError('Não foi possível consultar os Correios no momento.', 503)
  }
}
