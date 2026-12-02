import { normalizeSlug, validateSlug } from '../../../shared/storeDomain.js'
import { adminUnavailable, requireAdmin, switchActiveStore } from '../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../_shared/catalog.js'
import { readJsonBody } from '../../_shared/request.js'
import { createInitialSiteContent, toAdminStore } from '../../_shared/tenant.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'POST') return methodNotAllowed('GET, POST')

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth

  try {
    if (request.method === 'GET') {
      return json({
        activeStore: toAdminStore(auth.activeStore, env, auth.config.origin),
        stores: auth.stores.map((store) => toAdminStore(store, env, auth.config.origin)),
      })
    }

    const payload = await readJsonBody(request, 4096)
    if (payload instanceof Response) return payload

    const name = typeof payload?.name === 'string' ? payload.name.trim() : ''
    if (name.length < 2 || name.length > 60) {
      return apiError('Informe o nome da loja com 2 a 60 caracteres.', 400)
    }

    const rawSlug = typeof payload?.slug === 'string' && payload.slug.trim()
      ? payload.slug.trim().toLowerCase()
      : normalizeSlug(name)
    const slugCheck = validateSlug(rawSlug)
    if (slugCheck.error) return apiError(slugCheck.error, 400)

    const isPlatformAdmin = auth.session.role === 'platform_admin'
    if (!isPlatformAdmin && auth.stores.length > 0) {
      return apiError('Cada conta pode criar apenas uma loja. Esta conta já possui uma loja.', 409)
    }

    const existing = await env.DB.prepare('SELECT id FROM stores WHERE slug = ? LIMIT 1').bind(slugCheck.slug).first()
    if (existing) {
      return apiError('Este endereço da loja já está em uso. Escolha outro.', 409)
    }

    const now = Date.now()
    const storeId = crypto.randomUUID()
    const initialContent = JSON.stringify(createInitialSiteContent(name))
    const version = crypto.randomUUID()

    const storeInsert = isPlatformAdmin
      ? env.DB.prepare(`
        INSERT INTO stores (
          id, owner_user_id, slug, name, domain_mode, custom_domain, custom_domain_status,
          whatsapp_number, is_default, created_at, updated_at
        )
        VALUES (?, NULL, ?, ?, 'platform', NULL, 'unconfigured', '', 0, ?, ?)
        RETURNING id
      `).bind(storeId, slugCheck.slug, name, now, now)
      : env.DB.prepare(`
        INSERT INTO stores (
          id, owner_user_id, slug, name, domain_mode, custom_domain, custom_domain_status,
          whatsapp_number, is_default, created_at, updated_at
        )
        SELECT ?, ?, ?, ?, 'platform', NULL, 'unconfigured', '', 0, ?, ?
        WHERE NOT EXISTS (
          SELECT 1 FROM stores WHERE owner_user_id = ?
        )
        ON CONFLICT(owner_user_id) WHERE owner_user_id IS NOT NULL DO NOTHING
        RETURNING id
      `).bind(storeId, auth.session.userId, slugCheck.slug, name, now, now, auth.session.userId)

    const [created] = await env.DB.batch([
      storeInsert,
      env.DB.prepare(`
        INSERT INTO site_content (store_id, body, version)
        SELECT ?, ?, ?
        WHERE EXISTS (SELECT 1 FROM stores WHERE id = ?)
      `).bind(storeId, initialContent, version, storeId),
    ])
    if (!created.results?.length) {
      return apiError('Cada conta pode criar apenas uma loja. Esta conta já possui uma loja.', 409)
    }

    const updatedAuth = {
      ...auth,
      stores: [
        ...auth.stores,
        {
          id: storeId,
          ownerUserId: auth.session.userId,
          slug: slugCheck.slug,
          name,
          domainMode: 'platform',
          customDomain: null,
          customDomainStatus: 'unconfigured',
          customHostnameId: null,
          customDomainError: null,
          whatsappNumber: '',
          themePrimary: '#963f2b',
          themeSecondary: '#26231e',
          themePaper: '#faf8f3',
          themeSurface: '#f0e7da',
          isDefault: 0,
          createdAt: now,
          updatedAt: now,
        },
      ],
    }
    return await switchActiveStore(auth.config, updatedAuth, storeId)
  } catch (error) {
    console.error('Falha ao gerenciar lojas no D1.', error)
    return adminUnavailable()
  }
}
