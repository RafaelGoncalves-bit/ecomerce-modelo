import {
  adminConfig,
  adminUnavailable,
  createAdminSession,
  deleteAdminSession,
  hasAdminSession,
  sessionRequired,
} from '../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../_shared/catalog.js'

const maxLoginBytes = 4096

async function readCredentials(request) {
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (!request.body || type !== 'application/json') {
    return apiError('Envie o usuário e a senha para entrar.', 400)
  }
  if (Number(request.headers.get('Content-Length')) > maxLoginBytes) {
    return apiError('Os dados de entrada ultrapassam o limite.', 413)
  }

  const reader = request.body.getReader()
  const bytes = new Uint8Array(maxLoginBytes)
  let length = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.byteLength > maxLoginBytes) {
        await reader.cancel()
        return apiError('Os dados de entrada ultrapassam o limite.', 413)
      }
      bytes.set(value, length)
      length += value.byteLength
    }
  } catch {
    return apiError('Não foi possível ler os dados de entrada.', 400)
  } finally {
    reader.releaseLock()
  }

  try {
    const credentials = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)))
    if (typeof credentials?.username === 'string' && credentials.username.length <= 64
      && typeof credentials.password === 'string' && credentials.password.length <= 256) {
      return credentials
    }
  } catch {
    return apiError('Não foi possível ler os dados de entrada.', 400)
  }

  return apiError('Envie o usuário e a senha para entrar.', 400)
}

export async function onRequest(context) {
  const { request } = context
  if (!['GET', 'POST', 'DELETE'].includes(request.method)) return methodNotAllowed('GET, POST, DELETE')

  const config = adminConfig(context)
  if (config instanceof Response) return config

  try {
    if (request.method === 'GET') {
      return await hasAdminSession(request, config) ? json({ username: config.username }) : sessionRequired()
    }
    if (request.method === 'DELETE') return await deleteAdminSession(request, config)

    const credentials = await readCredentials(request)
    if (credentials instanceof Response) return credentials

    return await createAdminSession(request, config, credentials)
  } catch {
    return adminUnavailable()
  }
}
