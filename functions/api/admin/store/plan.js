import { findPlan, planAllows } from '../../../../shared/plans.js'
import { adminUnavailable, requireAdmin } from '../../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../../_shared/catalog.js'
import { readJsonBody } from '../../../_shared/request.js'
import { storeColumns, toAdminStore } from '../../../_shared/tenant.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'PUT') return methodNotAllowed('PUT')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  const input = await readJsonBody(request, 2048)
  if (input instanceof Response) return input

  const { id, planId, domainMode } = auth.activeStore
  const operation = input?.operation
  const selected = input?.planId
  const approve = operation === 'activate' && auth.session.role === 'platform_admin'
  if (operation === 'activate' && !approve) return apiError('Apenas a administração da plataforma pode ativar um plano.', 403)
  if (operation !== 'request' && !approve) return apiError('Selecione uma ação válida.', 400)
  if (!findPlan(selected) && !(operation === 'request' && selected === null)) {
    return apiError('Selecione um plano válido.', 400)
  }

  try {
    if (approve && !planAllows(selected, 'customDomain')) {
      const checkout = await env.DB.prepare(`
        SELECT mode FROM store_checkout_settings WHERE store_id = ?
      `).bind(id).first()
      if (domainMode === 'custom' || checkout?.mode === 'correios') {
        return apiError('Selecione um endereço da plataforma e outro tipo de entrega antes de habilitar o plano Início.', 409)
      }
    }
    if (!approve && selected === 'inicio' && planId !== 'inicio') {
      return apiError('A administração da plataforma pode ajustar seu plano ativo.', 400)
    }
    const requested = !approve && selected !== planId && selected !== 'inicio' ? selected : null
    const store = await env.DB.prepare(`
      UPDATE stores SET plan_id = ?, requested_plan_id = ?, updated_at = ?
      WHERE id = ? AND plan_id = ?
      RETURNING ${storeColumns}
    `).bind(approve ? selected : planId, requested, Date.now(), id, planId).first()
    if (!store) return apiError('O plano foi atualizado em outra sessão. Recarregue o painel.', 409)
    return json({ store: toAdminStore(store, env, auth.config.origin) })
  } catch {
    return adminUnavailable()
  }
}
