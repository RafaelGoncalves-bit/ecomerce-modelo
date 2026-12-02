import { adminUnavailable, requireAdmin } from '../../../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../../../_shared/catalog.js'
import { sealIntegration } from '../../../../_shared/integrations.js'
import {
  authorizationLifetime, mercadoPagoConfig, mercadoPagoConsentCookie, mercadoPagoFlow, proofHash, randomProof,
} from '../../../../_shared/mercadoPago.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'POST') return methodNotAllowed('POST')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  const config = mercadoPagoConfig(env, auth.config.origin)
  if (!config) return apiError('O Mercado Pago precisa ser configurado no domínio HTTPS do painel.', 503)

  try {
    const [state, browserProof, verifier] = [randomProof(), randomProof(), randomProof()]
    const storeId = auth.activeStore.id
    const [stateHash, browserHash, codeChallenge, sealed] = await Promise.all([
      proofHash(state),
      proofHash(browserProof),
      proofHash(verifier),
      sealIntegration(env, storeId, mercadoPagoFlow, { verifier }),
    ])
    const now = Date.now()
    await env.DB.batch([
      env.DB.prepare('DELETE FROM mercado_pago_authorizations WHERE expires_at <= ?').bind(now),
      env.DB.prepare(`
        INSERT INTO mercado_pago_authorizations (state_hash, browser_hash, session_hash, store_id, sealed, expires_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (store_id) DO UPDATE SET state_hash = excluded.state_hash, browser_hash = excluded.browser_hash,
          session_hash = excluded.session_hash, sealed = excluded.sealed, expires_at = excluded.expires_at, claimed = 0
      `).bind(stateHash, browserHash, auth.session.tokenHash, storeId, sealed, now + authorizationLifetime * 1000),
    ])

    const authorizationUrl = new URL('https://auth.mercadopago.com/authorization')
    authorizationUrl.search = new URLSearchParams({
      client_id: config.clientId,
      response_type: 'code',
      platform_id: 'mp',
      state,
      redirect_uri: config.redirectUri,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    })
    return json({ authorizationUrl: authorizationUrl.href }, 200, {
      'Set-Cookie': mercadoPagoConsentCookie(browserProof, authorizationLifetime),
    })
  } catch {
    return adminUnavailable()
  }
}
