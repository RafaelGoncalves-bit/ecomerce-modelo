import {
  adminConfig,
  adminUnavailable,
  createAdminSession,
  deleteAdminSession,
  resolveAdminSession,
  sessionRequired,
} from '../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../_shared/catalog.js'
import { readJsonBody } from '../../_shared/request.js'

export async function onRequest(context) {
  const { request } = context
  if (!['GET', 'POST', 'DELETE'].includes(request.method)) return methodNotAllowed('GET, POST, DELETE')

  const config = adminConfig(context)
  if (config instanceof Response) return config

  try {
    if (request.method === 'GET') {
      const resolved = await resolveAdminSession(request, config)
      return resolved ? json(resolved.payload) : sessionRequired()
    }
    if (request.method === 'DELETE') return await deleteAdminSession(request, config)

    const payload = await readJsonBody(request, 4096, 'Não foi possível ler os dados de entrada.')
    if (payload instanceof Response) return payload

    if (typeof payload?.username !== 'string' || !payload.username.trim() || payload.username.length > 254
      || typeof payload?.password !== 'string' || !payload.password || payload.password.length > 256) {
      return apiError('Envie o usuário e a senha para entrar.', 400)
    }

    return await createAdminSession(request, config, {
      username: payload.username,
      password: payload.password,
    })
  } catch {
    return adminUnavailable()
  }
}
