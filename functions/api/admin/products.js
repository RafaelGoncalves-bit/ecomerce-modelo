import { requireAdmin } from '../../_shared/adminAuth.js'
import { catalogUnavailable, json, listProducts, methodNotAllowed, toPublicProduct } from '../../_shared/catalog.js'
import { readProduct } from '../../_shared/products.js'

async function createProduct(db, request) {
  const product = await readProduct(request, true)
  if (product instanceof Response) return product

  const { name, category, description, priceInCents, alt, image } = product
  const id = crypto.randomUUID()
  await db.prepare(`
    INSERT INTO products (
      id, name, category, description, price_in_cents, alt, image_type, image_bytes, created_at, image_version
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(id, name, category, description, priceInCents, alt, image.type, image.bytes, Date.now(), image.version).run()

  return json({ product: toPublicProduct({ id, name, category, description, priceInCents, alt, imageVersion: image.version }) }, 201)
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'POST') return methodNotAllowed('GET, POST')

  const denied = await requireAdmin(context)
  if (denied) return denied
  if (!env.DB) return catalogUnavailable()

  try {
    if (request.method === 'GET') return await listProducts(env.DB)
    return await createProduct(env.DB, request)
  } catch (error) {
    console.error('Falha ao acessar o catálogo D1 pelo painel.', error)
    return catalogUnavailable()
  }
}
