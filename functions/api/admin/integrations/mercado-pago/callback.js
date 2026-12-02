import { methodNotAllowed } from '../../../../_shared/catalog.js'
import { openIntegration, sealIntegration } from '../../../../_shared/integrations.js'
import {
  exchangeMercadoPagoToken, mercadoPagoConfig, mercadoPagoConsentCookie,
  mercadoPagoFlow, mercadoPagoProvider, proofHash, proofPattern,
} from '../../../../_shared/mercadoPago.js'

function finish(result, clearCookie = false) {
  const headers = new Headers({
    Location: `/admin?secao=integracoes&mp=${result}`,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
  })
  if (clearCookie) headers.set('Set-Cookie', mercadoPagoConsentCookie('', 0))
  return new Response(null, { status: 303, headers })
}

const activeSession = `
  EXISTS (
    SELECT 1
    FROM admin_sessions AS session
    JOIN stores AS store ON store.id = flow.store_id
    WHERE session.token_hash = flow.session_hash AND session.expires_at > ?
      AND session.active_store_id = flow.store_id
      AND (session.role = 'platform_admin' OR store.owner_user_id = session.user_id)
  )
`

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET') return methodNotAllowed('GET')
  const url = new URL(request.url)
  const config = mercadoPagoConfig(env, url.origin)
  const state = url.searchParams.get('state') || ''
  const cookie = request.headers.get('Cookie') || ''
  const browserProof = cookie.match(/(?:^|;\s*)__Secure-vitrine_mp=([^;]+)/)?.[1] || ''
  if (!config || !env.DB || !proofPattern.test(state) || !proofPattern.test(browserProof)) {
    return finish('error')
  }

  const db = env.DB
  let claimedState
  try {
    const [stateHash, browserHash] = await Promise.all([proofHash(state), proofHash(browserProof)])
    const now = Date.now()
    const flow = await db.prepare(`
      UPDATE mercado_pago_authorizations AS flow SET claimed = 1
      WHERE state_hash = ? AND browser_hash = ? AND claimed = 0 AND expires_at > ?
        AND ${activeSession}
      RETURNING store_id AS storeId, sealed
    `).bind(stateHash, browserHash, now, now).first()
    if (!flow) return finish('error')
    claimedState = stateHash

    const code = url.searchParams.get('code')
    if (url.searchParams.has('error') || !code || code.length > 1024) return finish('error', true)
    const { verifier } = await openIntegration(env, flow.storeId, mercadoPagoFlow, flow.sealed)
    const token = await exchangeMercadoPagoToken(config, {
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.redirectUri,
      code_verifier: verifier,
    })
    if (!token) return finish('error', true)

    const sealed = await sealIntegration(env, flow.storeId, mercadoPagoProvider, token.sealedValue)
    const storedAt = Date.now()
    const saved = await db.prepare(`
      INSERT INTO store_integrations (store_id, provider, sealed, metadata, updated_at)
      SELECT flow.store_id, ?, ?, ?, ?
      FROM mercado_pago_authorizations AS flow
      WHERE flow.state_hash = ? AND flow.claimed = 1 AND flow.expires_at > ? AND ${activeSession}
      ON CONFLICT (store_id, provider) DO UPDATE SET sealed = excluded.sealed,
        metadata = excluded.metadata, updated_at = excluded.updated_at
      RETURNING store_id
    `).bind(mercadoPagoProvider, sealed, JSON.stringify(token.metadata), storedAt, stateHash, storedAt, storedAt).first()
    return finish(saved ? 'connected' : 'error', true)
  } catch {
    return finish('error', Boolean(claimedState))
  } finally {
    if (claimedState) {
      await db.prepare('DELETE FROM mercado_pago_authorizations WHERE state_hash = ?').bind(claimedState).run().catch(() => undefined)
    }
  }
}
