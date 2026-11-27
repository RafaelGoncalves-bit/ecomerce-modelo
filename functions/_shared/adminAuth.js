import { apiError, json } from './catalog.js'

const encoder = new TextEncoder()
const sessionSeconds = 8 * 60 * 60
const loginWindow = 15 * 60 * 1000
const maxAttempts = 8
const usernamePattern = /^[A-Za-z0-9._@-]{1,64}$/
const tokenPattern = /^[a-f0-9]{64}$/
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]'])
const mutationMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function encodeCredentials(username, password) {
  return encoder.encode(JSON.stringify([username, password]))
}

async function makeSessionKey(config) {
  return crypto.subtle.importKey(
    'raw',
    encodeCredentials(config.username, config.password),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
}

async function keyedHash(key, text) {
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(text)))
}

async function credentialsMatch(provided, config) {
  const [actual, expected] = await Promise.all([
    crypto.subtle.digest('SHA-256', encodeCredentials(provided.username, provided.password)),
    crypto.subtle.digest('SHA-256', encodeCredentials(config.username, config.password)),
  ])

  return crypto.subtle.timingSafeEqual(actual, expected)
}

export function adminUnavailable() {
  return apiError('O painel está indisponível no momento.', 503)
}

export function sessionRequired() {
  return apiError('Entre no painel para continuar.', 401)
}

export function adminConfig({ request, env }) {
  const url = new URL(request.url)
  const secure = url.protocol === 'https:'
  if (!secure && (url.protocol !== 'http:' || !loopbackHosts.has(url.hostname))) {
    return apiError('Use HTTPS para acessar o painel.', 400)
  }
  if (mutationMethods.has(request.method) && request.headers.get('Origin') !== url.origin) {
    return apiError('A origem da solicitação não é permitida.', 403)
  }

  const { ADMIN_USERNAME: username, ADMIN_PASSWORD: password, DB: db } = env
  if (typeof username !== 'string' || !usernamePattern.test(username)
    || typeof password !== 'string' || password.length < 16 || password.length > 256) {
    return apiError('Configure o usuário e a senha do painel na Cloudflare.', 503)
  }
  if (!db) return adminUnavailable()

  return {
    username,
    password,
    db,
    secure,
    cookieName: secure ? '__Secure-morada_admin' : 'morada_admin',
  }
}

function sessionToken(request, config) {
  const prefix = config.cookieName + '='
  const value = request.headers.get('Cookie')?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length)

  return value && tokenPattern.test(value) ? value : null
}

function sessionCookie(config, value, maxAge) {
  const cookie = config.cookieName + '=' + value
    + '; Path=/api/admin; Max-Age=' + maxAge + '; HttpOnly; SameSite=Strict'
  return config.secure ? cookie + '; Secure' : cookie
}

export async function hasAdminSession(request, config) {
  const token = sessionToken(request, config)
  if (!token) return false

  const tokenHash = await keyedHash(await makeSessionKey(config), 'session:' + token)
  const session = await config.db.prepare(
    'SELECT 1 FROM admin_sessions WHERE token_hash = ? AND expires_at > ?',
  ).bind(tokenHash, Date.now()).first()

  return Boolean(session)
}

export async function requireAdmin(context) {
  const config = adminConfig(context)
  if (config instanceof Response) return config

  try {
    return await hasAdminSession(context.request, config) ? null : sessionRequired()
  } catch {
    return adminUnavailable()
  }
}

async function recordLoginAttempt(config, loginKey, now) {
  const windowStart = Math.floor(now / loginWindow) * loginWindow
  const [, attempt] = await config.db.batch([
    config.db.prepare('DELETE FROM admin_login_attempts WHERE window_start < ?')
      .bind(windowStart - loginWindow),
    config.db.prepare([
      'INSERT INTO admin_login_attempts (client_key, window_start, attempts)',
      'VALUES (?, ?, 1)',
      'ON CONFLICT(client_key, window_start) DO UPDATE SET attempts = attempts + 1',
      'WHERE attempts < ?',
      'RETURNING attempts',
    ].join('\n')).bind(loginKey, windowStart, maxAttempts),
  ])

  if (attempt.results.length > 0) return null

  const retryAfter = Math.max(1, Math.ceil((windowStart + loginWindow - now) / 1000))
  return apiError('Muitas tentativas de entrada. Tente novamente em alguns minutos.', 429, {
    'Retry-After': String(retryAfter),
  })
}

export async function createAdminSession(request, config, credentials) {
  const key = await makeSessionKey(config)
  const address = request.headers.get('CF-Connecting-IP') || 'local'
  const loginKey = await keyedHash(key, 'login:' + address)
  const now = Date.now()
  const throttled = await recordLoginAttempt(config, loginKey, now)
  if (throttled) return throttled

  if (!await credentialsMatch(credentials, config)) {
    return apiError('Usuário ou senha inválidos.', 401)
  }

  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  const tokenHash = await keyedHash(key, 'session:' + token)
  const previousToken = sessionToken(request, config)
  const previousHash = previousToken ? await keyedHash(key, 'session:' + previousToken) : ''
  await config.db.batch([
    config.db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(now),
    config.db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(previousHash),
    config.db.prepare('INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)')
      .bind(tokenHash, now + sessionSeconds * 1000),
    config.db.prepare('DELETE FROM admin_login_attempts WHERE client_key = ?').bind(loginKey),
  ])

  return json({ username: config.username }, 200, { 'Set-Cookie': sessionCookie(config, token, sessionSeconds) })
}

export async function deleteAdminSession(request, config) {
  const token = sessionToken(request, config)
  if (token) {
    const tokenHash = await keyedHash(await makeSessionKey(config), 'session:' + token)
    await config.db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(tokenHash).run()
  }

  return new Response(null, {
    status: 204,
    headers: {
      'Cache-Control': 'no-store',
      'Set-Cookie': sessionCookie(config, '', 0),
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
