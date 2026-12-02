import { apiError, json } from '../../../../_shared/catalog.js'
import { confirmCheckoutPayment, readCheckoutOrder } from '../../../../_shared/checkoutPayments.js'
import { mercadoPagoProvider } from '../../../../_shared/mercadoPago.js'
import { mercadoPagoOrderRequest, withMercadoPagoOrder } from '../../../../_shared/mercadoPagoOrders.js'
import { findOrder } from '../../../../_shared/orders.js'

function paymentAmountInCents(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const decimal = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(String(value))
  return decimal ? Number(decimal[1]) * 100 + Number((decimal[2] || '').padEnd(2, '0')) : null
}

async function paymentStatus({ db, storeId, order, integration, accessToken, externalReference }) {
  const { userId, liveMode } = integration.metadata
  const link = await db.prepare(`
    SELECT seller_id AS sellerId, live_mode AS liveMode, checkout_url AS checkoutUrl
    FROM order_checkout_links WHERE store_id = ? AND order_id = ?
  `).bind(storeId, order.id).first()
  if (!link?.checkoutUrl) return apiError('Gere um link de pagamento para consultar este pedido.', 409)
  if (link.sellerId !== userId || link.liveMode !== Number(liveMode)) {
    return apiError('Conecte a conta original deste pedido para consultar o pagamento.', 409)
  }

  const params = new URLSearchParams({ external_reference: externalReference, sort: 'date_created', criteria: 'desc', limit: '20' })
  const data = await mercadoPagoOrderRequest(accessToken, '/v1/payments/search?' + params)
  if (!Array.isArray(data?.results)) return apiError('O Mercado Pago está indisponível para consulta.', 502)

  function matches(payment) {
    return payment?.external_reference === externalReference
      && String(payment.collector_id) === userId
      && payment.status === 'approved'
      && payment.currency_id === 'BRL'
      && paymentAmountInCents(payment.transaction_amount) === order.totalInCents
      && paymentAmountInCents(payment.transaction_amount_refunded ?? 0) === 0
  }

  const candidates = data.results.filter((payment) => matches(payment) && /^\d{1,30}$/.test(String(payment.id))).slice(0, 5)
  const details = await Promise.all(candidates.map(({ id }) => mercadoPagoOrderRequest(accessToken, '/v1/payments/' + id)))
  const approved = details.find((payment) => matches(payment) && payment.live_mode === liveMode && /^\d{1,30}$/.test(String(payment.id)))
  const paid = Boolean(approved)
  if (!paid && details.includes(null)) return apiError('O Mercado Pago está indisponível para consulta.', 502)
  if (approved && order.channel === 'online') {
    const onlineOrder = await readCheckoutOrder(db, storeId, order.id)
    if (onlineOrder) await confirmCheckoutPayment({ DB: db }, onlineOrder, integration, String(approved.id), approved)
  } else if (paid && liveMode) {
    await db.prepare(`
      UPDATE orders SET payment_status = 'paid', version = ?, updated_at = ?
      WHERE store_id = ? AND id = ? AND payment_status = 'pending'
        AND EXISTS (SELECT 1 FROM store_integrations WHERE store_id = ? AND provider = ? AND sealed = ?)
    `).bind(crypto.randomUUID(), Date.now(), storeId, order.id, storeId, mercadoPagoProvider, integration.sealed).run()
  }
  return json({ paid, testMode: !liveMode, order: await findOrder(db, storeId, order.id) })
}

export function onRequest(context) {
  return withMercadoPagoOrder(context, paymentStatus)
}
