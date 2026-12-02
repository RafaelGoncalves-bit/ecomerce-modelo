import { catalogUnavailable, json, methodNotAllowed } from '../_shared/catalog.js'
import { storeColumns, toPublicStore } from '../_shared/tenant.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET')
  if (!env.DB) return catalogUnavailable()

  try {
    const origin = new URL(request.url).origin
    const { results } = await env.DB.prepare(`
      SELECT ${storeColumns}
      FROM stores
      ORDER BY is_default DESC, created_at DESC
      LIMIT 50
    `).all()

    return json({
      stores: results.map((row) => {
        const publicStore = toPublicStore(row, env, origin)
        return {
          id: publicStore.id,
          slug: publicStore.slug,
          name: publicStore.name,
          domainMode: publicStore.domainMode,
          customDomain: publicStore.customDomain,
          isDefault: publicStore.isDefault,
          urls: publicStore.urls,
        }
      }),
    })
  } catch (error) {
    console.error('Falha ao listar as lojas no D1.', error)
    return catalogUnavailable()
  }
}
