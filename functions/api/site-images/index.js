import { catalogUnavailable, json, methodNotAllowed, toPublicSiteImage } from '../../_shared/catalog.js'

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET')
  if (!env.DB) return catalogUnavailable()

  try {
    const { results } = await env.DB.prepare(`
      SELECT slot, alt, image_version AS imageVersion
      FROM site_images
    `).all()

    const images = Object.fromEntries(results.map((row) => [row.slot, toPublicSiteImage(row)]))
    return json({ images })
  } catch (error) {
    console.error('Falha ao consultar as fotos do site no D1.', error)
    return catalogUnavailable()
  }
}
