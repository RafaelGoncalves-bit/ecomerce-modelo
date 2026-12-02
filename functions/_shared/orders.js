import { apiError, json, productIdPattern } from './catalog.js'
import { readJsonBody } from './request.js'

const statuses = new Set(['pending', 'confirmed', 'completed', 'cancelled'])
const paymentStatuses = new Set(['pending', 'paid'])
const pageSize = 20
const maxItems = 20
const maxQuantity = 99

const orderFields = `
  id,
  customer_name AS customerName,
  customer_phone AS customerPhone,
  notes,
  items,
  total_in_cents AS totalInCents,
  channel,
  shipping_in_cents AS shippingInCents,
  shipping_label AS shippingLabel,
  (
    SELECT checkout.customer_email FROM public_checkout_orders AS checkout
    WHERE checkout.store_id = orders.store_id AND checkout.order_id = orders.id
  ) AS customerEmail,
  (
    SELECT checkout.delivery FROM public_checkout_orders AS checkout
    WHERE checkout.store_id = orders.store_id AND checkout.order_id = orders.id
  ) AS delivery,
  status,
  payment_status AS paymentStatus,
  version,
  created_at AS createdAt,
  updated_at AS updatedAt
`

function serializeOrder(row) {
  return { ...row, items: JSON.parse(row.items), delivery: row.delivery ? JSON.parse(row.delivery) : null }
}

export const visibleOrder = `
  (orders.channel = 'manual' OR EXISTS (
    SELECT 1 FROM order_checkout_links AS checkout
    WHERE checkout.store_id = orders.store_id AND checkout.order_id = orders.id AND checkout.checkout_url IS NOT NULL
  ))
`

export function orderNotFound() {
  return apiError('Pedido não encontrado.', 404)
}

export function ordersUnavailable() {
  return apiError('Os pedidos estão indisponíveis no momento.', 503)
}

export async function findOrder(db, storeId, id) {
  const row = await db.prepare(`
    SELECT ${orderFields}
    FROM orders
    WHERE store_id = ? AND id = ? AND ${visibleOrder}
  `).bind(storeId, id).first()
  return row ? serializeOrder(row) : null
}

export async function listOrders(db, storeId, request) {
  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status') || ''
  if (status && !statuses.has(status)) return apiError('Situação do pedido inválida.', 400)

  const query = (searchParams.get('q') || '').trim().slice(0, 100)
  const lowerQuery = query.toLowerCase()
  const upperQuery = query.toUpperCase()
  const phoneQuery = /^[+\d().\s-]+$/.test(query) ? query.replace(/\D/g, '') : ''
  const referenceQuery = lowerQuery.replace(/^#/, '')
  const requestedPage = Number(searchParams.get('page'))
  const qualifiedPage = Number.isSafeInteger(requestedPage) ? Math.max(1, requestedPage) : 1
  const conditions = `
    WHERE store_id = ? AND ${visibleOrder}
      AND (? = '' OR status = ?)
      AND (
        ? = '' OR instr(customer_name, ?) > 0 OR instr(lower(customer_name), ?) > 0 OR instr(upper(customer_name), ?) > 0
        OR (? <> '' AND instr(customer_phone, ?) > 0)
        OR (? <> '' AND instr(id, ?) = 1)
      )
  `
  const filters = [
    storeId, status, status, query, query, lowerQuery, upperQuery,
    phoneQuery, phoneQuery, referenceQuery, referenceQuery,
  ]

  const [count, summary] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total FROM orders ${conditions}`).bind(...filters).first(),
    db.prepare(`
      SELECT
        COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending,
        COUNT(CASE WHEN status = 'confirmed' THEN 1 END) AS confirmed,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed,
        COUNT(CASE WHEN status = 'cancelled' THEN 1 END) AS cancelled
      FROM orders
      WHERE store_id = ? AND ${visibleOrder}
    `).bind(storeId).first(),
  ])

  const totalPages = Math.max(1, Math.ceil(count.total / pageSize))
  const page = Math.min(qualifiedPage, totalPages)
  const { results } = await db.prepare(`
    SELECT ${orderFields}
    FROM orders
    ${conditions}
    ORDER BY created_at DESC, id DESC
    LIMIT ? OFFSET ?
  `).bind(...filters, pageSize, (page - 1) * pageSize).all()

  return json({ orders: results.map(serializeOrder), page, totalPages, summary })
}

function parseNewOrder(payload) {
  const id = payload?.id
  const customerName = typeof payload?.customerName === 'string' ? payload.customerName.trim() : ''
  const phoneInput = payload?.customerPhone ?? ''
  const notesInput = payload?.notes ?? ''

  if (typeof id !== 'string' || !productIdPattern.test(id)) {
    return apiError('Identificador do pedido inválido.', 400)
  }
  if (customerName.length < 2 || customerName.length > 100 || customerName.includes('\0')) {
    return apiError('Informe um nome de cliente de 2 a 100 caracteres.', 400)
  }
  if (typeof phoneInput !== 'string' || phoneInput.length > 30 || !/^[+\d().\s-]*$/.test(phoneInput)) {
    return apiError('Informe um telefone válido para o cliente.', 400)
  }
  const customerPhone = phoneInput.replace(/\D/g, '')
  if (phoneInput.trim() && !/^\d{8,15}$/.test(customerPhone)) {
    return apiError('Informe um telefone com 8 a 15 dígitos.', 400)
  }
  if (typeof notesInput !== 'string' || notesInput.trim().length > 500 || notesInput.includes('\0')) {
    return apiError('Escreva até 500 caracteres nas observações.', 400)
  }
  if (!Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > maxItems) {
    return apiError(`Inclua de 1 a ${maxItems} produtos no pedido.`, 400)
  }

  const productIds = new Set()
  const items = []
  for (const item of payload.items) {
    const { productId, quantity } = item ?? {}
    if (typeof productId !== 'string' || !productIdPattern.test(productId) || productIds.has(productId)) {
      return apiError('Selecione cada produto apenas uma vez.', 400)
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) {
      return apiError(`Informe de 1 a ${maxQuantity} unidades por produto.`, 400)
    }
    productIds.add(productId)
    items.push({ productId, quantity })
  }

  return { id, customerName, customerPhone, notes: notesInput.trim(), items }
}

function existingOrderResponse(order, input) {
  const quantities = new Map(order.items.map(({ productId, quantity }) => [productId, quantity]))
  if (
    order.customerName !== input.customerName
    || order.customerPhone !== input.customerPhone
    || order.notes !== input.notes
    || order.items.length !== input.items.length
    || input.items.some(({ productId, quantity }) => quantities.get(productId) !== quantity)
  ) {
    return apiError('Este identificador já pertence a um pedido com outros dados.', 409)
  }

  return json({ order })
}

export async function createOrder(db, storeId, request) {
  const payload = await readJsonBody(request, 8192)
  if (payload instanceof Response) return payload
  const input = parseNewOrder(payload)
  if (input instanceof Response) return input

  const { id, customerName, customerPhone, notes, items } = input
  const existing = await findOrder(db, storeId, id)
  if (existing) return existingOrderResponse(existing, input)

  const now = Date.now()
  const row = await db.prepare(`
    WITH selected_products AS (
      SELECT product.id, product.name, product.price_in_cents, json_extract(item.value, '$.quantity') AS quantity
      FROM json_each(?) AS item
      JOIN products AS product ON product.id = json_extract(item.value, '$.productId') AND product.store_id = ?
      ORDER BY CAST(item.key AS INTEGER)
    )
    INSERT INTO orders (
      store_id, id, customer_name, customer_phone, notes, items, total_in_cents, version, created_at, updated_at
    )
    SELECT ?, ?, ?, ?, ?, json_group_array(json_object(
      'productId', id,
      'name', name,
      'quantity', quantity,
      'unitPriceInCents', price_in_cents
    )), SUM(quantity * price_in_cents), ?, ?, ?
    FROM selected_products
    HAVING COUNT(*) = ?
    ON CONFLICT (store_id, id) DO NOTHING
    RETURNING ${orderFields}
  `).bind(
    JSON.stringify(items), storeId, storeId, id, customerName, customerPhone,
    notes, crypto.randomUUID(), now, now, items.length,
  ).first()
  if (row) return json({ order: serializeOrder(row) }, 201)

  const concurrentOrder = await findOrder(db, storeId, id)
  if (concurrentOrder) return existingOrderResponse(concurrentOrder, input)
  return apiError('Um ou mais produtos estão indisponíveis. Atualize a lista de produtos.', 409)
}

export async function updateOrder(db, storeId, id, request) {
  const payload = await readJsonBody(request, 2048)
  if (payload instanceof Response) return payload
  const { status, paymentStatus, version } = payload ?? {}
  if (!statuses.has(status) || !paymentStatuses.has(paymentStatus)) {
    return apiError('Informe uma situação e um estado de pagamento válidos.', 400)
  }
  if (typeof version !== 'string' || !productIdPattern.test(version)) {
    return apiError('Versão do pedido inválida.', 400)
  }

  const row = await db.prepare(`
    UPDATE orders
    SET status = ?, payment_status = ?, version = ?, updated_at = ?
    WHERE store_id = ? AND id = ? AND version = ? AND ${visibleOrder}
      AND (channel = 'manual' OR payment_status = ?)
    RETURNING ${orderFields}
  `).bind(status, paymentStatus, crypto.randomUUID(), Date.now(), storeId, id, version, paymentStatus).first()
  if (row) return json({ order: serializeOrder(row) })

  const existing = await findOrder(db, storeId, id)
  if (existing?.channel === 'online' && existing.version === version && existing.paymentStatus !== paymentStatus) {
    return apiError('O pagamento de um pedido online é confirmado pelo Mercado Pago.', 409)
  }
  return existing ? apiError('Este pedido foi alterado. Recarregue a lista e tente novamente.', 409) : orderNotFound()
}
