import { apiError, catalogUnavailable, methodNotAllowed, productIdPattern, serveImage } from '../../../_shared/catalog.js'

export async function onRequest({ request, env, params }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return methodNotAllowed('GET, HEAD')
  if (!productIdPattern.test(params.id)) return apiError('Imagem não encontrada.', 404)
  if (!env.DB) return catalogUnavailable()

  try {
    const row = await env.DB.prepare(`
      SELECT image_type AS imageType, image_bytes AS imageBytes, image_version AS imageVersion
      FROM products
      WHERE id = ?
    `).bind(params.id).first()

    return serveImage(row, request)
  } catch (error) {
    console.error('Falha ao consultar a imagem do produto no D1.', error)
    return catalogUnavailable()
  }
}
