import { apiError, json } from './catalog.js'
import {
  createInitialSiteContent,
  findDefaultStore,
  findStoreById,
  storeColumns,
  toAdminStore,
} from './tenant.js'

const encoder = new TextEncoder()
const sessionSeconds = 8 * 60 * 60
const loginWindow = 15 * 60 * 1000
const maxAttempts = 8
const pbkdf2Iterations = 100_000
const usernamePattern = /^[A-Za-z0-9._@-]{3,64}$/
const tokenPattern = /^[a-f0-9]{64}$/
const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]'])
const mutationMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function fromHex(text) {
  const bytes = new Uint8Array(text.length / 2)
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(text.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

function encodeCredentials(username, password) {
  return encoder.encode(JSON.stringify([username, password]))
}

async function makeSessionKey(config) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(config.sessionSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
}

async function keyedHash(key, text) {
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(text)))
}

async function hashPassword(password, saltBytes) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: saltBytes,
      iterations: pbkdf2Iterations,
    },
    keyMaterial,
    256,
  )
  return new Uint8Array(bits)
}

async function verifyPassword(password, storedHashHex, storedSaltHex) {
  const actual = await hashPassword(password, fromHex(storedSaltHex))
  const expected = fromHex(storedHashHex)
  if (actual.byteLength !== expected.byteLength) return false
  return crypto.subtle.timingSafeEqual(actual, expected)
}

async function platformCredentialsMatch(provided, config) {
  if (!config.hasPlatformAdmin) return false
  const [actual, expected] = await Promise.all([
    crypto.subtle.digest('SHA-256', encodeCredentials(provided.username, provided.password)),
    crypto.subtle.digest('SHA-256', encodeCredentials(config.adminUsername, config.adminPassword)),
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

  const {
    ADMIN_USERNAME: adminUsername,
    ADMIN_PASSWORD: adminPassword,
    SESSION_SECRET: customSecret,
    DB: db,
  } = env

  const hasPlatformAdmin = typeof adminUsername === 'string' && usernamePattern.test(adminUsername)
    && typeof adminPassword === 'string' && adminPassword.length >= 16 && adminPassword.length <= 256
  const hasCustomSecret = typeof customSecret === 'string' && customSecret.length >= 32

  if (!hasPlatformAdmin && !hasCustomSecret) {
    return apiError('Configure o usuário e a senha do painel na Cloudflare.', 503)
  }
  if (!db) return adminUnavailable()

  const sessionSecret = hasCustomSecret
    ? customSecret
    : JSON.stringify([adminUsername, adminPassword])

  return {
    adminUsername: hasPlatformAdmin ? adminUsername : '',
    adminPassword: hasPlatformAdmin ? adminPassword : '',
    hasPlatformAdmin,
    sessionSecret,
    db,
    env,
    origin: url.origin,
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

export async function listAccessibleStores(db, session) {
  if (session.role === 'platform_admin') {
    const { results } = await db.prepare(`
      SELECT ${storeColumns}
      FROM stores
      ORDER BY is_default DESC, created_at ASC
    `).all()
    return results
  }

  const { results } = await db.prepare(`
    SELECT ${storeColumns}
    FROM stores
    WHERE owner_user_id = ?
    ORDER BY created_at ASC
  `).bind(session.userId).all()
  return results
}

function serializeSessionPayload(session, stores, activeStore, config) {
  return {
    username: session.username,
    role: session.role,
    activeStore: toAdminStore(activeStore, config.env, config.origin),
    stores: stores.map((store) => toAdminStore(store, config.env, config.origin)),
  }
}

export async function resolveAdminSession(request, config) {
  const token = sessionToken(request, config)
  if (!token) return null

  const tokenHash = await keyedHash(await makeSessionKey(config), 'session:' + token)
  const session = await config.db.prepare(`
    SELECT
      token_hash AS tokenHash,
      user_id AS userId,
      active_store_id AS activeStoreId,
      role,
      username
    FROM admin_sessions
    WHERE token_hash = ? AND expires_at > ?
  `).bind(tokenHash, Date.now()).first()

  if (!session) return null

  const stores = await listAccessibleStores(config.db, session)
  if (stores.length === 0) return null

  let activeStore = stores.find((store) => store.id === session.activeStoreId)
  if (!activeStore) {
    activeStore = stores[0]
    await config.db.prepare(`
      UPDATE admin_sessions SET active_store_id = ? WHERE token_hash = ?
    `).bind(activeStore.id, session.tokenHash).run()
  }

  return {
    session: { ...session, activeStoreId: activeStore.id },
    activeStore,
    stores,
    payload: serializeSessionPayload(session, stores, activeStore, config),
  }
}

export async function requireAdmin(context) {
  const config = adminConfig(context)
  if (config instanceof Response) return config

  try {
    const resolved = await resolveAdminSession(context.request, config)
    if (!resolved) return sessionRequired()
    return { config, ...resolved }
  } catch {
    return adminUnavailable()
  }
}

async function recordAuthAttempt(config, scope, now) {
  const key = await makeSessionKey(config)
  const address = scope
  const loginKey = await keyedHash(key, address)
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

  if (attempt.results.length > 0) return loginKey

  const retryAfter = Math.max(1, Math.ceil((windowStart + loginWindow - now) / 1000))
  return apiError('Muitas tentativas. Tente novamente em alguns minutos.', 429, {
    'Retry-After': String(retryAfter),
  })
}

async function issueSession(request, config, { userId, activeStoreId, role, username, loginKey }) {
  const key = await makeSessionKey(config)
  const now = Date.now()
  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  const tokenHash = await keyedHash(key, 'session:' + token)
  const previousToken = sessionToken(request, config)
  const previousHash = previousToken ? await keyedHash(key, 'session:' + previousToken) : ''

  await config.db.batch([
    config.db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(now),
    config.db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(previousHash),
    config.db.prepare(`
      INSERT INTO admin_sessions (token_hash, expires_at, user_id, active_store_id, role, username)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(tokenHash, now + sessionSeconds * 1000, userId, activeStoreId, role, username),
    config.db.prepare('DELETE FROM admin_login_attempts WHERE client_key = ?').bind(loginKey),
  ])

  const session = { tokenHash, userId, activeStoreId, role, username }
  const stores = await listAccessibleStores(config.db, session)
  const activeStore = stores.find((store) => store.id === activeStoreId) ?? stores[0]

  return json(
    serializeSessionPayload(session, stores, activeStore, config),
    200,
    { 'Set-Cookie': sessionCookie(config, token, sessionSeconds) },
  )
}

export async function createAdminSession(request, config, credentials) {
  const now = Date.now()
  const address = request.headers.get('CF-Connecting-IP') || 'local'
  const loginKey = await recordAuthAttempt(config, `login:${address}`, now)
  if (loginKey instanceof Response) return loginKey

  if (await platformCredentialsMatch(credentials, config)) {
    const defaultStore = await findDefaultStore(config.db)
    if (!defaultStore) return adminUnavailable()
    return await issueSession(request, config, {
      userId: null,
      activeStoreId: defaultStore.id,
      role: 'platform_admin',
      username: config.adminUsername,
      loginKey,
    })
  }

  const identifier = credentials.username.trim().toLowerCase()
  const user = await config.db.prepare(`
    SELECT id, username, email, password_hash AS passwordHash, password_salt AS passwordSalt, role
    FROM users
    WHERE lower(username) = ? OR lower(email) = ?
    LIMIT 1
  `).bind(identifier, identifier).first()

  if (!user || !await verifyPassword(credentials.password, user.passwordHash, user.passwordSalt)) {
    return apiError('Usuário ou senha inválidos.', 401)
  }

  const stores = await listAccessibleStores(config.db, { userId: user.id, role: user.role })
  if (stores.length === 0) {
    return apiError('Nenhuma loja vinculada a esta conta.', 403)
  }

  return await issueSession(request, config, {
    userId: user.id,
    activeStoreId: stores[0].id,
    role: user.role,
    username: user.username,
    loginKey,
  })
}

export async function registerMerchantAccount(request, config, input) {
  const now = Date.now()
  const address = request.headers.get('CF-Connecting-IP') || 'local'
  const loginKey = await recordAuthAttempt(config, `register:${address}`, now)
  if (loginKey instanceof Response) return loginKey

  const cleanUsername = input.username.trim()
  const cleanEmail = input.email.trim().toLowerCase()
  const cleanStoreName = input.storeName.trim()
  const cleanSlug = input.slug

  if (config.hasPlatformAdmin && cleanUsername.toLowerCase() === config.adminUsername.toLowerCase()) {
    return apiError('Este nome de usuário já está em uso.', 409)
  }

  const [existingUser, existingStore] = await Promise.all([
    config.db.prepare(`
      SELECT id FROM users WHERE lower(username) = ? OR lower(email) = ? LIMIT 1
    `).bind(cleanUsername.toLowerCase(), cleanEmail).first(),
    config.db.prepare('SELECT id FROM stores WHERE slug = ? LIMIT 1').bind(cleanSlug).first(),
  ])

  if (existingUser) {
    return apiError('Usuário ou e-mail já cadastrado.', 409)
  }
  if (existingStore) {
    return apiError('Este endereço da loja já está em uso. Escolha outro.', 409)
  }

  const userId = crypto.randomUUID()
  const storeId = crypto.randomUUID()
  const saltBytes = crypto.getRandomValues(new Uint8Array(16))
  const hashBytes = await hashPassword(input.password, saltBytes)
  const initialContent = JSON.stringify(createInitialSiteContent(cleanStoreName))
  const contentVersion = crypto.randomUUID()

  await config.db.batch([
    config.db.prepare(`
      INSERT INTO users (id, username, email, password_hash, password_salt, role, created_at)
      VALUES (?, ?, ?, ?, ?, 'merchant', ?)
    `).bind(userId, cleanUsername, cleanEmail, hex(hashBytes), hex(saltBytes), now),
    config.db.prepare(`
      INSERT INTO stores (
        id, owner_user_id, slug, name, domain_mode, custom_domain, custom_domain_status,
        whatsapp_number, is_default, created_at, updated_at, requested_plan_id
      )
      VALUES (?, ?, ?, ?, 'platform', NULL, 'unconfigured', '', 0, ?, ?, ?)
    `).bind(storeId, userId, cleanSlug, cleanStoreName, now, now, input.planId === 'inicio' ? null : input.planId),
    config.db.prepare(`
      INSERT INTO site_content (store_id, body, version)
      VALUES (?, ?, ?)
    `).bind(storeId, initialContent, contentVersion),
  ])

  return await issueSession(request, config, {
    userId,
    activeStoreId: storeId,
    role: 'merchant',
    username: cleanUsername,
    loginKey,
  })
}

export async function switchActiveStore(config, auth, storeId) {
  const target = await findStoreById(config.db, storeId)
  if (!target) {
    return apiError('Loja não encontrada.', 404)
  }
  if (auth.session.role !== 'platform_admin' && target.ownerUserId !== auth.session.userId) {
    return apiError('Você não tem permissão para acessar esta loja.', 403)
  }

  await config.db.prepare(`
    UPDATE admin_sessions SET active_store_id = ? WHERE token_hash = ?
  `).bind(target.id, auth.session.tokenHash).run()

  const updatedSession = { ...auth.session, activeStoreId: target.id }
  return json(serializeSessionPayload(updatedSession, auth.stores, target, config))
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
