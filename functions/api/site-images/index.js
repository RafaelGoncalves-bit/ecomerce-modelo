import { catalogUnavailable, json, methodNotAllowed, toPublicSiteImage } from '../../_shared/catalog.js'
import { resolvePublicStore } from '../../_shared/tenant.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET')
  if (!env.DB) return catalogUnavailable()

  try {
    const store = await resolvePublicStore(request, env)
    if (store instanceof Response) return store

    const { results } = await env.DB.prepare(`
      SELECT slot, alt, image_version AS imageVersion
      FROM site_images
      WHERE store_id = ?
    `).bind(store.id).all()

    const images = Object.fromEntries(
      results.map((row) => [row.slot, toPublicSiteImage({ ...row, storeSlug: store.slug })]),
    )
    return json({ images })
  } catch (error) {
    console.error('Falha ao consultar as fotos do site no D1.', error)
    return catalogUnavailable()
  }
}
