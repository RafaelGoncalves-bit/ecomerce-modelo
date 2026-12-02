import { requireAdmin } from '../../_shared/adminAuth.js'
import { catalogUnavailable, json, methodNotAllowed, toPublicSiteImage } from '../../_shared/catalog.js'

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET') return methodNotAllowed('GET')

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  if (!env.DB) return catalogUnavailable()

  try {
    const { results } = await env.DB.prepare(`
      SELECT slot, alt, image_version AS imageVersion
      FROM site_images
      WHERE store_id = ?
    `).bind(auth.activeStore.id).all()

    const images = Object.fromEntries(
      results.map((row) => [row.slot, toPublicSiteImage({ ...row, storeSlug: auth.activeStore.slug })]),
    )
    return json({ images })
  } catch (error) {
    console.error('Falha ao consultar as fotos do site no painel.', error)
    return catalogUnavailable()
  }
}
