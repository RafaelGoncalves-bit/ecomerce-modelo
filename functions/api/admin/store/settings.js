import {
  validateSlug,
  validateWhatsAppNumber,
} from '../../../../shared/storeDomain.js'
import { adminUnavailable, requireAdmin } from '../../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../../_shared/catalog.js'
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

    const name = typeof payload?.name === 'string' ? payload.name.trim() : ''
    if (name.length < 2 || name.length > 60) {
      return apiError('O nome da loja deve ter de 2 a 60 caracteres.', 400)
    }

    const slugCheck = validateSlug(payload?.slug)
    if (slugCheck.error) return apiError(slugCheck.error, 400)

    const whatsappCheck = validateWhatsAppNumber(payload?.whatsappNumber ?? '')
    if (whatsappCheck.error) return apiError(whatsappCheck.error, 400)

    const duplicateSlug = await env.DB.prepare(`
      SELECT id FROM stores WHERE slug = ? AND id != ? LIMIT 1
    `).bind(slugCheck.slug, auth.activeStore.id).first()

    if (duplicateSlug) {
      return apiError('Este endereço da loja já está em uso por outra loja.', 409)
    }

    const updated = await env.DB.prepare(`
      UPDATE stores
      SET name = ?,
          slug = ?,
          whatsapp_number = ?,
          updated_at = ?
      WHERE id = ?
      RETURNING ${storeColumns}
    `).bind(
      name,
      slugCheck.slug,
      whatsappCheck.whatsappNumber,
      Date.now(),
      auth.activeStore.id,
    ).first()

    return json({ store: toAdminStore(updated, env, auth.config.origin) })
  } catch (error) {
    console.error('Falha ao atualizar as configurações da loja no D1.', error)
    return adminUnavailable()
  }
}
