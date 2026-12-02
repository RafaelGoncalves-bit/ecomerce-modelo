export function json(data, status = 200, headers = {}) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  })
}

export function apiError(error, status, headers) {
  return json({ error }, status, headers)
}

export function methodNotAllowed(allow) {
  return apiError('Método não permitido.', 405, { Allow: allow })
}

export function catalogUnavailable() {
  return apiError('O catálogo está indisponível no momento.', 503)
}

export function noContent() {
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
}

export const productIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export const productFields = 'id, name, category, description, price_in_cents AS priceInCents, alt, image_version AS imageVersion'

export function toPublicProduct({ id, name, category, description, priceInCents, alt, imageVersion }) {
  return {
    id,
    name,
    category,
    description,
    price: priceInCents / 100,
    image: `/api/products/${id}/image?v=${imageVersion}`,
    alt,
  }
}

export async function listProducts(db, storeId) {
  const { results } = await db.prepare(`
    SELECT ${productFields}
    FROM products
    WHERE store_id = ?
    ORDER BY created_at DESC, id DESC
  `).bind(storeId).all()

  return json({ products: results.map(toPublicProduct) })
}

export function isSiteImageSlot(slot) {
  return slot === 'hero' || slot === 'story'
}

export function toPublicSiteImage({ storeSlug, slot, alt, imageVersion }) {
  const query = storeSlug
    ? `store=${encodeURIComponent(storeSlug)}&v=${encodeURIComponent(imageVersion)}`
    : `v=${encodeURIComponent(imageVersion)}`
  return { image: `/api/site-images/${slot}/image?${query}`, alt }
}

export function serveImage(row, request) {
  const version = new URL(request.url).searchParams.get('v')
  if (!row || (version !== null && version !== row.imageVersion)) {
    return apiError('Imagem não encontrada.', 404)
  }

  const body = request.method === 'HEAD' ? null : Uint8Array.from(row.imageBytes)
  return new Response(body, {
    headers: {
      'Cache-Control': version === null ? 'no-store' : 'public, max-age=3600, immutable',
      'Content-Type': row.imageType,
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
