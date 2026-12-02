import { requireAdmin } from '../../../_shared/adminAuth.js'
import {
  apiError,
  catalogUnavailable,
  json,
  methodNotAllowed,
  noContent,
  productFields,
  productIdPattern,
  toPublicProduct,
} from '../../../_shared/catalog.js'
import { readProduct } from '../../../_shared/products.js'

function productNotFound() {
  return apiError('Produto não encontrado.', 404)
}

async function updateProduct(db, storeId, id, request) {
  const product = await readProduct(request, false)
  if (product instanceof Response) return product

  const { name, category, description, priceInCents, alt, image } = product
  const row = await db.prepare(`
    UPDATE products
    SET name = ?, category = ?, description = ?, price_in_cents = ?, alt = ?,
      image_type = COALESCE(?, image_type),
      image_bytes = COALESCE(?, image_bytes),
      image_version = COALESCE(?, image_version)
    WHERE id = ? AND store_id = ?
    RETURNING ${productFields}
  `).bind(
    name, category, description, priceInCents, alt,
    image?.type ?? null, image?.bytes ?? null, image?.version ?? null, id, storeId,
  ).first()

  if (!row) return productNotFound()
  return json({ product: toPublicProduct(row) })
}

export async function onRequest(context) {
  const { request, env, params } = context
  if (request.method !== 'PUT' && request.method !== 'DELETE') return methodNotAllowed('PUT, DELETE')

  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  if (!productIdPattern.test(params.id)) return productNotFound()
  if (!env.DB) return catalogUnavailable()

  try {
    if (request.method === 'PUT') return await updateProduct(env.DB, auth.activeStore.id, params.id, request)

    const { meta } = await env.DB.prepare('DELETE FROM products WHERE id = ? AND store_id = ?')
      .bind(params.id, auth.activeStore.id)
      .run()
    return meta.changes > 0 ? noContent() : productNotFound()
  } catch (error) {
    console.error('Falha ao alterar o produto no D1.', error)
    return catalogUnavailable()
  }
}
