import { base64Url, integrationKeyAvailable } from './integrations.js'

export const mercadoPagoProvider = 'mercado_pago'
export const mercadoPagoFlow = 'mercado_pago_authorization'
export const callbackPath = '/api/admin/integrations/mercado-pago/callback'
export const authorizationLifetime = 10 * 60
const encoder = new TextEncoder()

export function mercadoPagoConfig(env, origin) {
  if (!integrationKeyAvailable(env)) return null
  const clientId = typeof env.MP_CLIENT_ID === 'string' ? env.MP_CLIENT_ID.trim() : ''
  const clientSecret = typeof env.MP_CLIENT_SECRET === 'string' ? env.MP_CLIENT_SECRET.trim() : ''
  if (!/^\d{5,30}$/.test(clientId) || !clientSecret) return null
  try {
    const redirect = new URL(env.MP_REDIRECT_URI)
    if (redirect.protocol !== 'https:' || redirect.origin !== origin || redirect.pathname !== callbackPath
      || redirect.username || redirect.password || redirect.search || redirect.hash) return null
    return { clientId, clientSecret, redirectUri: redirect.href }
  } catch {
    return null
  }
}

export function randomProof() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)))
}

export const proofPattern = /^[A-Za-z0-9_-]{43}$/

export async function proofHash(value) {
  return base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))))
}

export function mercadoPagoConsentCookie(value, maxAge) {
  return `__Secure-vitrine_mp=${value}; Path=${callbackPath}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax; Secure`
}

export async function exchangeMercadoPagoToken(config, params) {
  const response = await fetch('https://api.mercadopago.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ client_id: config.clientId, client_secret: config.clientSecret, ...params }),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
  const token = response.ok ? await response.json() : null
  const userId = String(token?.user_id ?? '')
  if (typeof token?.access_token !== 'string' || !token.access_token
    || !/^\d{1,30}$/.test(userId) || !Number.isSafeInteger(token.expires_in) || token.expires_in <= 0
    || typeof token.live_mode !== 'boolean') return null

  return {
    sealedValue: { accessToken: token.access_token },
    metadata: { userId, expiresAt: Date.now() + token.expires_in * 1000, liveMode: token.live_mode },
  }
}
