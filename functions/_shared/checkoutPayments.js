import { apiError, json } from './catalog.js'
import { openIntegration, readIntegration } from './integrations.js'
import { mercadoPagoProvider, proofHash } from './mercadoPago.js'
import { mercadoPagoOrderRequest, validateCheckoutUrl } from './mercadoPagoOrders.js'
import { checkoutDigest, checkoutShippingOptions, snapshotCheckoutItems } from './publicCheckout.js'

const checkoutLifetime = 60 * 60 * 1000
const paymentLease = 20 * 1000
export const paymentIdPattern = /^\d{1,30}$/

export function checkoutReference(orderId) {
  return orderId.slice(0, 8).toUpperCase()
}

const paymentFields = `
  p.store_id AS storeId, p.order_id AS orderId, p.external_reference AS externalReference,
  p.submission_digest AS submissionDigest, p.customer_email AS customerEmail, p.payment_id AS paymentId,
  p.test_approved AS testApproved, o.status, o.payment_status AS paymentStatus,
  o.shipping_in_cents AS shippingInCents, o.shipping_label AS shippingLabel,
  o.items, o.total_in_cents AS totalInCents, o.created_at AS createdAt,
  l.seller_id AS sellerId, l.live_mode AS liveMode, l.checkout_url AS checkoutUrl,
  l.request_id AS requestId, l.lease_until AS leaseUntil, l.expires_at AS expiresAt
`

const paymentsFrom = `
  FROM public_checkout_orders AS p
  JOIN orders AS o ON o.store_id = p.store_id AND o.id = p.order_id
  JOIN order_checkout_links AS l ON l.store_id = p.store_id AND l.order_id = p.order_id
`

export async function readCheckoutOrder(db, storeId, orderId) {
  return await db.prepare(`SELECT ${paymentFields} ${paymentsFrom} WHERE p.store_id = ? AND p.order_id = ?`)
    .bind(storeId, orderId).first()
}

function liveIntegration(integration) {
  return typeof integration?.metadata?.liveMode === 'boolean'
    && Number.isFinite(integration.metadata.expiresAt) && integration.metadata.expiresAt > Date.now()
}

function samePaymentAccount(order, integration) {
  return liveIntegration(integration)
    && order.sellerId === integration.metadata.userId && order.liveMode === Number(integration.metadata.liveMode)
}

function paymentLinkResponse(order) {
  return json({
    checkoutUrl: order.checkoutUrl,
    orderId: order.orderId,
    reference: checkoutReference(order.orderId),
    testMode: !order.liveMode,
  })
}

async function saveCheckoutOrder(db, store, payment, purchase, digest, order, shipping) {
  const now = Date.now()
  const version = crypto.randomUUID()
  const reference = 'vitrine_' + await proofHash(JSON.stringify([store.id, purchase.id]))
  const key = [store.id, purchase.id]
  const orderExists = 'SELECT store_id, id FROM orders WHERE store_id = ? AND id = ? AND version = ?'
  await db.batch([
    db.prepare(`
      INSERT INTO orders (
        store_id, id, customer_name, customer_phone, items, total_in_cents, version, created_at, updated_at,
        channel, shipping_in_cents, shipping_label
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'online', ?, ?)
      ON CONFLICT (store_id, id) DO NOTHING
    `).bind(
      ...key, purchase.customerName, purchase.customerPhone, JSON.stringify(order.items),
      order.subtotalInCents + shipping.priceInCents, version, now, now, shipping.priceInCents, shipping.label,
    ),
    db.prepare(`
      INSERT INTO public_checkout_orders (store_id, order_id, external_reference, submission_digest, customer_email, delivery)
      SELECT store_id, id, ?, ?, ?, ? FROM (${orderExists}) AS new_order WHERE 1
      ON CONFLICT (store_id, order_id) DO NOTHING
    `).bind(reference, digest, purchase.customerEmail, purchase.delivery ? JSON.stringify(purchase.delivery) : null, ...key, version),
    db.prepare(`
      INSERT INTO order_checkout_links (store_id, order_id, seller_id, live_mode, request_id, lease_until)
      SELECT store_id, id, ?, ?, ?, 0 FROM (${orderExists}) AS new_order WHERE 1
      ON CONFLICT (store_id, order_id) DO NOTHING
    `).bind(payment.metadata.userId, Number(payment.metadata.liveMode), version, ...key, version),
  ])
}

function httpsOrigin(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.origin : ''
  } catch {
    return ''
  }
}

function paymentPreference(request, env, store, order) {
  const origin = httpsOrigin(request.url) || httpsOrigin(env.MP_REDIRECT_URI)
  if (!origin) return null
  const items = JSON.parse(order.items).map(({ productId, name, quantity, unitPriceInCents }) => ({
    id: productId, title: name, quantity, currency_id: 'BRL', unit_price: unitPriceInCents / 100,
  }))
  if (order.shippingInCents) {
    items.push({
      id: 'frete', title: order.shippingLabel, quantity: 1,
      currency_id: 'BRL', unit_price: order.shippingInCents / 100,
    })
  }
  const backUrl = new URL(`/loja/${encodeURIComponent(store.slug)}/checkout`, origin)
  backUrl.searchParams.set('pedido', order.orderId)
  const webhookUrl = new URL('/api/webhooks/mercado-pago', httpsOrigin(env.MP_REDIRECT_URI) || origin)
  webhookUrl.search = new URLSearchParams({ store: store.id, source_news: 'webhooks' })
  return {
    items,
    payer: { email: order.customerEmail },
    external_reference: order.externalReference,
    back_urls: { success: backUrl.href, pending: backUrl.href, failure: backUrl.href },
    auto_return: 'approved',
    ...(checkoutWebhookSecret(env) && { notification_url: webhookUrl.href }),
    expires: true,
    expiration_date_from: new Date(order.createdAt).toISOString(),
    expiration_date_to: new Date(order.createdAt + checkoutLifetime).toISOString(),
  }
}

async function issueCheckoutLink(request, env, checkout, order) {
  const { store, payment } = checkout
  const db = env.DB
  const now = Date.now()
  if (order.status === 'cancelled' || order.paymentStatus === 'paid' || order.testApproved) {
    return apiError('Este pedido já foi encerrado. Consulte a situação do pagamento.', 409)
  }
  if (!samePaymentAccount(order, payment)) return apiError('A conta de pagamento desta loja mudou.', 409)
  if (order.createdAt + checkoutLifetime <= now) return apiError('Este checkout venceu. Inicie um novo pedido na sacola.', 410)
  if (order.checkoutUrl && order.expiresAt > now) return paymentLinkResponse(order)
  const preference = paymentPreference(request, env, store, order)
  if (!preference) return apiError('Use o endereço HTTPS da loja para finalizar a compra.', 503)
  const { accessToken } = await openIntegration(env, store.id, mercadoPagoProvider, payment.sealed)
  const requestId = crypto.randomUUID()
  const key = [store.id, order.orderId]
  const claim = await db.prepare(`
    UPDATE order_checkout_links SET request_id = ?, lease_until = ?
    WHERE store_id = ? AND order_id = ? AND lease_until <= ? AND checkout_url IS NULL
    RETURNING request_id
  `).bind(requestId, now + paymentLease, ...key, now).first()
  if (!claim) {
    const current = await readCheckoutOrder(db, ...key)
    return current?.checkoutUrl ? paymentLinkResponse(current)
      : apiError('O link está sendo preparado. Tente novamente em instantes.', 409)
  }

  try {
    const created = await mercadoPagoOrderRequest(accessToken, '/checkout/preferences', preference)
    const checkoutUrl = validateCheckoutUrl(order.liveMode ? created?.init_point : created?.sandbox_init_point, order.liveMode)
    if (!checkoutUrl || String(created?.collector_id ?? '') !== order.sellerId) {
      return apiError('O Mercado Pago não disponibilizou o pagamento. Tente novamente em instantes.', 502)
    }
    const saved = await db.prepare(`
      UPDATE order_checkout_links SET checkout_url = ?, expires_at = ?, lease_until = 0
      WHERE store_id = ? AND order_id = ? AND request_id = ?
        AND EXISTS (SELECT 1 FROM store_integrations WHERE store_id = ? AND provider = ? AND sealed = ?)
        AND EXISTS (SELECT 1 FROM orders WHERE store_id = ? AND id = ? AND status != 'cancelled' AND payment_status = 'pending')
      RETURNING checkout_url AS checkoutUrl
    `).bind(
      checkoutUrl, order.createdAt + checkoutLifetime, ...key, requestId,
      store.id, mercadoPagoProvider, payment.sealed, ...key,
    ).first()
    return saved ? paymentLinkResponse({ ...order, ...saved }) : apiError('A conexão de pagamento mudou. Atualize a loja e tente novamente.', 409)
  } finally {
    await db.prepare(`
      UPDATE order_checkout_links SET lease_until = 0 WHERE store_id = ? AND order_id = ? AND request_id = ? AND lease_until > 0
    `).bind(...key, requestId).run().catch(() => undefined)
  }
}

export async function createPublicCheckout(request, env, checkout, purchase) {
  const { store, payment } = checkout
  const digest = await checkoutDigest(env, 'order', purchase)
  let order = await readCheckoutOrder(env.DB, store.id, purchase.id)
  if (!order) {
    const snapshot = await snapshotCheckoutItems(env.DB, store.id, purchase.items)
    if (snapshot instanceof Response) return snapshot
    if (snapshot.subtotalInCents !== purchase.subtotalInCents) {
      return apiError('O preço de um produto mudou. Atualize sua sacola para continuar.', 409)
    }
    const options = await checkoutShippingOptions(env, checkout, purchase.delivery?.postalCode, purchase.items)
    if (options instanceof Response) return options
    const shipping = options.find(({ id, priceInCents }) => id === purchase.shippingId && priceInCents === purchase.shippingInCents)
    if (!shipping) return apiError('A opção de frete ou o valor mudou. Calcule o frete novamente.', 409)
    await saveCheckoutOrder(env.DB, store, payment, purchase, digest, snapshot, shipping)
    order = await readCheckoutOrder(env.DB, store.id, purchase.id)
  }
  if (!order || order.submissionDigest !== digest) {
    return apiError('Este identificador já está associado a outra compra. Revise a sacola e tente novamente.', 409)
  }
  return await issueCheckoutLink(request, env, checkout, order)
}

export function checkoutStatusResponse(order) {
  return json({
    reference: checkoutReference(order.orderId),
    status: order.status,
    paymentStatus: order.liveMode && order.paymentId ? 'paid' : 'pending',
    testMode: !order.liveMode,
    testApproved: Boolean(order.testApproved),
  })
}

export async function readPaymentRecord(env, storeId, integration, paymentId) {
  const { accessToken } = await openIntegration(env, storeId, mercadoPagoProvider, integration.sealed)
  return await mercadoPagoOrderRequest(accessToken, '/v1/payments/' + paymentId)
}

function cents(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const decimal = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(String(value))
  return decimal ? Number(decimal[1]) * 100 + Number((decimal[2] || '').padEnd(2, '0')) : null
}

export async function confirmCheckoutPayment(env, order, integration, paymentId, payment) {
  if (String(payment.id) !== paymentId || String(payment.collector_id) !== order.sellerId
    || payment.external_reference !== order.externalReference || Number(payment.live_mode) !== order.liveMode
    || typeof payment.live_mode !== 'boolean' || payment.currency_id !== 'BRL'
    || payment.status !== 'approved' || cents(payment.transaction_amount_refunded ?? 0) !== 0
    || cents(payment.transaction_amount) !== order.totalInCents) return

  const db = env.DB
  const key = [order.storeId, order.orderId]
  const statements = [db.prepare(`
    UPDATE public_checkout_orders SET payment_id = ?, test_approved = ?
    WHERE store_id = ? AND order_id = ? AND payment_id IS NULL
      AND EXISTS (
        SELECT 1 FROM store_integrations WHERE store_id = ? AND provider = ? AND sealed = ?
      )
  `).bind(paymentId, order.liveMode ? 0 : 1, ...key, order.storeId, mercadoPagoProvider, integration.sealed)]

  if (order.liveMode) {
    statements.push(db.prepare(`
      UPDATE orders SET payment_status = 'paid', status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END,
        version = ?, updated_at = ?
      WHERE store_id = ? AND id = ? AND payment_status = 'pending'
        AND EXISTS (SELECT 1 FROM public_checkout_orders WHERE store_id = ? AND order_id = ? AND payment_id = ?)
    `).bind(crypto.randomUUID(), Date.now(), ...key, ...key, paymentId))
  }
  await db.batch(statements)
}

export async function verifyCheckoutReturn(env, order, paymentId) {
  const integration = await readIntegration(env.DB, order.storeId, mercadoPagoProvider)
  if (!samePaymentAccount(order, integration)) return checkoutStatusResponse(order)
  const payment = await readPaymentRecord(env, order.storeId, integration, paymentId)
  if (!payment) return apiError('Ainda não foi possível consultar o pagamento.', 502)
  await confirmCheckoutPayment(env, order, integration, paymentId, payment)
  return checkoutStatusResponse(await readCheckoutOrder(env.DB, order.storeId, order.orderId))
}

export function checkoutWebhookSecret(env) {
  return typeof env.MP_WEBHOOK_SECRET === 'string' && env.MP_WEBHOOK_SECRET.trim().length >= 24
    ? env.MP_WEBHOOK_SECRET.trim() : ''
}

export async function reconcileCheckoutWebhook(env, target, paymentId) {
  const { storeId, userId } = target
  let integrations
  if (storeId) {
    const integration = await readIntegration(env.DB, storeId, mercadoPagoProvider)
    integrations = integration ? [{ storeId, ...integration }] : []
  } else if (userId) {
    const { results } = await env.DB.prepare(`
      SELECT store_id AS storeId, sealed, metadata FROM store_integrations
      WHERE provider = ? AND json_extract(metadata, '$.userId') = ? LIMIT 2
    `).bind(mercadoPagoProvider, userId).all()
    integrations = results.length === 1 ? results.map((row) => ({ ...row, metadata: JSON.parse(row.metadata) })) : []
  } else {
    integrations = []
  }
  const [integration] = integrations.filter(liveIntegration)
  if (!integration) return false
  const payment = await readPaymentRecord(env, integration.storeId, integration, paymentId)
  if (!payment) return false
  if (typeof payment.external_reference !== 'string' || !/^vitrine_[A-Za-z0-9_-]{43}$/.test(payment.external_reference)) return true
  const order = await env.DB.prepare(`
    SELECT ${paymentFields} ${paymentsFrom}
    WHERE p.store_id = ? AND p.external_reference = ? AND l.checkout_url IS NOT NULL
  `).bind(integration.storeId, payment.external_reference).first()
  if (!order || !samePaymentAccount(order, integration)) return true
  await confirmCheckoutPayment(env, order, integration, paymentId, payment)
  return true
}
