import { adminUnavailable, requireAdmin } from '../../../../_shared/adminAuth.js'
import { planAllows } from '../../../../../shared/plans.js'
import { apiError, json, methodNotAllowed } from '../../../../_shared/catalog.js'
import { checkCustomHostname } from '../../../../_shared/cloudflareSaas.js'
import { storeColumns, toAdminStore } from '../../../../_shared/tenant.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'POST') return methodNotAllowed('POST')

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth

  try {
    const currentStore = auth.activeStore
    if (!planAllows(currentStore.planId, 'customDomain')) {
      return apiError('Domínio próprio está disponível nos planos Crescer e Pro.', 403)
    }
    if (!currentStore.customDomain) {
      return apiError('Cadastre um domínio próprio antes de verificar.', 400)
    }

    const verification = await checkCustomHostname(
      env,
      currentStore.customHostnameId,
      currentStore.customDomain,
    )

    const updated = await env.DB.prepare(`
      UPDATE stores
      SET custom_domain_status = ?,
          custom_hostname_id = ?,
          custom_domain_error = ?,
          updated_at = ?
      WHERE id = ?
      RETURNING ${storeColumns}
    `).bind(
      verification.status,
      verification.hostnameId,
      verification.error || null,
      Date.now(),
      currentStore.id,
    ).first()

    return json({
      store: toAdminStore(updated, env, auth.config.origin),
      verificationRecords: verification.verificationRecords,
      checkedWithCloudflare: verification.checkedWithCloudflare,
    })
  } catch (error) {
    console.error('Falha ao verificar o domínio da loja.', error)
    return adminUnavailable()
  }
}
