import { apiError, catalogUnavailable, isSiteImageSlot, methodNotAllowed, serveImage } from '../../../_shared/catalog.js'

export async function onRequest({ request, env, params }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return methodNotAllowed('GET, HEAD')
  if (!isSiteImageSlot(params.slot)) return apiError('Imagem não encontrada.', 404)
  if (!env.DB) return catalogUnavailable()

  try {
    const row = await env.DB.prepare(`
      SELECT image_type AS imageType, image_bytes AS imageBytes, image_version AS imageVersion
      FROM site_images
      WHERE slot = ?
    `).bind(params.slot).first()

    return serveImage(row, request)
  } catch (error) {
    console.error('Falha ao consultar a imagem do site no D1.', error)
    return catalogUnavailable()
  }
}
