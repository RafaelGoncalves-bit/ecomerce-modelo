import { validateCustomDomain } from '../../../../shared/storeDomain.js'
import { planAllows } from '../../../../shared/plans.js'
import { adminUnavailable, requireAdmin } from '../../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../../_shared/catalog.js'
import { registerCustomHostname, removeCustomHostname } from '../../../_shared/cloudflareSaas.js'
import { readJsonBody } from '../../../_shared/request.js'
import { storeColumns, toAdminStore } from '../../../_shared/tenant.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'PUT') return methodNotAllowed('PUT')

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth

  try {
    const payload = await readJsonBody(request, 4096)
    if (payload instanceof Response) return payload

    const domainMode = payload?.domainMode
    if (domainMode !== 'platform' && domainMode !== 'custom') {
      return apiError('Escolha entre domínio da plataforma ou domínio próprio.', 400)
    }

    const currentStore = auth.activeStore

    if (domainMode === 'platform') {
      const clearCustomDomain = payload?.clearCustomDomain === true
      if (clearCustomDomain && currentStore.customHostnameId) {
        await removeCustomHostname(env, currentStore.customHostnameId)
      }

      const updated = await env.DB.prepare(`
        UPDATE stores
        SET domain_mode = 'platform',
            custom_domain = CASE WHEN ? = 1 THEN NULL ELSE custom_domain END,
            custom_domain_status = CASE WHEN ? = 1 THEN 'unconfigured' ELSE custom_domain_status END,
            custom_hostname_id = CASE WHEN ? = 1 THEN NULL ELSE custom_hostname_id END,
            custom_domain_error = CASE WHEN ? = 1 THEN NULL ELSE custom_domain_error END,
            updated_at = ?
        WHERE id = ?
        RETURNING ${storeColumns}
      `).bind(
        clearCustomDomain ? 1 : 0,
        clearCustomDomain ? 1 : 0,
        clearCustomDomain ? 1 : 0,
        clearCustomDomain ? 1 : 0,
        Date.now(),
        currentStore.id,
      ).first()

      return json({
        store: toAdminStore(updated, env, auth.config.origin),
        verificationRecords: [],
      })
    }

    if (!planAllows(currentStore.planId, 'customDomain')) {
      return apiError('Domínio próprio está disponível nos planos Crescer e Pro.', 403)
    }
    const domainCheck = validateCustomDomain(payload?.customDomain, env.PLATFORM_DOMAIN || '')
    if (domainCheck.error) return apiError(domainCheck.error, 400)

    const conflict = await env.DB.prepare(`
      SELECT id FROM stores WHERE custom_domain = ? AND id != ? LIMIT 1
    `).bind(domainCheck.domain, currentStore.id).first()

    if (conflict) {
      return apiError('Este domínio próprio já está vinculado a outra loja.', 409)
    }

    const domainChanged = currentStore.customDomain !== domainCheck.domain
    if (domainChanged && currentStore.customHostnameId) {
      await removeCustomHostname(env, currentStore.customHostnameId)
    }

    const registration = (domainChanged || !currentStore.customHostnameId)
      ? await registerCustomHostname(env, domainCheck.domain)
      : {
          hostnameId: currentStore.customHostnameId,
          status: currentStore.customDomainStatus || 'pending_dns',
          error: currentStore.customDomainError || '',
          verificationRecords: [],
        }

    const updated = await env.DB.prepare(`
      UPDATE stores
      SET domain_mode = 'custom',
          custom_domain = ?,
          custom_domain_status = ?,
          custom_hostname_id = ?,
          custom_domain_error = ?,
          updated_at = ?
      WHERE id = ?
      RETURNING ${storeColumns}
    `).bind(
      domainCheck.domain,
      registration.status,
      registration.hostnameId,
      registration.error || null,
      Date.now(),
      currentStore.id,
    ).first()

    return json({
      store: toAdminStore(updated, env, auth.config.origin),
      verificationRecords: registration.verificationRecords,
    })
  } catch (error) {
    console.error('Falha ao salvar o domínio da loja no D1.', error)
    return adminUnavailable()
  }
}
