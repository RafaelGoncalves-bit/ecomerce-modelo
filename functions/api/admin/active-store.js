import { adminUnavailable, requireAdmin, switchActiveStore } from '../../_shared/adminAuth.js'
import { apiError, methodNotAllowed } from '../../_shared/catalog.js'
import { readJsonBody } from '../../_shared/request.js'

export async function onRequest(context) {
  const { request } = context
  if (request.method !== 'POST') return methodNotAllowed('POST')

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth

  try {
    const payload = await readJsonBody(request, 2048)
    if (payload instanceof Response) return payload

    const storeId = typeof payload?.storeId === 'string' ? payload.storeId.trim() : ''
    if (!storeId) return apiError('Informe a loja para selecionar.', 400)

    return await switchActiveStore(auth.config, auth, storeId)
  } catch (error) {
    console.error('Falha ao trocar a loja ativa.', error)
    return adminUnavailable()
  }
}
