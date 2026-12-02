import { apiError, json } from '../../../../_shared/catalog.js'
import { mercadoPagoProvider } from '../../../../_shared/mercadoPago.js'
import { mercadoPagoOrderRequest, validateCheckoutUrl, withMercadoPagoOrder } from '../../../../_shared/mercadoPagoOrders.js'

async function checkout({ db, storeId, order, integration, accessToken, externalReference }) {
  if (order.status === 'cancelled' || order.paymentStatus === 'paid') {
    return apiError('O pedido está cancelado ou já consta como pago.', 409)
  }
  if (order.channel === 'online') {
    const link = await db.prepare(`
      SELECT checkout_url AS checkoutUrl FROM order_checkout_links
      WHERE store_id = ? AND order_id = ? AND seller_id = ? AND live_mode = ? AND expires_at > ?
    `).bind(storeId, order.id, integration.metadata.userId, Number(integration.metadata.liveMode), Date.now()).first()
    return link?.checkoutUrl ? json({ checkoutUrl: link.checkoutUrl, testMode: !integration.metadata.liveMode })
      : apiError('O checkout da vitrine expirou. Acompanhe o pagamento ou registre um novo pedido.', 409)
  }

  const orderKey = [storeId, order.id]
  const sellerId = integration.metadata.userId
  const liveMode = Number(integration.metadata.liveMode)
  const requestId = crypto.randomUUID()
  const now = Date.now()
  const claim = await db.prepare(`
    INSERT INTO order_checkout_links (store_id, order_id, seller_id, live_mode, request_id, lease_until)
    SELECT store_id, id, ?, ?, ?, ? FROM orders
    WHERE store_id = ? AND id = ? AND status != 'cancelled' AND payment_status = 'pending'
    ON CONFLICT (store_id, order_id) DO UPDATE
    SET request_id = excluded.request_id, lease_until = excluded.lease_until
    WHERE seller_id = excluded.seller_id AND live_mode = excluded.live_mode AND lease_until <= ?
      AND (checkout_url IS NULL OR expires_at <= ?)
    RETURNING request_id
  `).bind(sellerId, liveMode, requestId, now + 20000, ...orderKey, now, now).first()

  if (!claim) {
    const current = await db.prepare(`
      SELECT link.seller_id AS sellerId, link.live_mode AS liveMode,
        link.checkout_url AS checkoutUrl, link.expires_at AS expiresAt
      FROM order_checkout_links AS link
      JOIN orders AS customer_order ON customer_order.store_id = link.store_id AND customer_order.id = link.order_id
      JOIN store_integrations AS connection ON connection.store_id = link.store_id AND connection.provider = ?
      WHERE link.store_id = ? AND link.order_id = ? AND connection.sealed = ?
        AND customer_order.status != 'cancelled' AND customer_order.payment_status = 'pending'
    `).bind(mercadoPagoProvider, ...orderKey, integration.sealed).first()
    if (current && (current.sellerId !== sellerId || current.liveMode !== liveMode)) {
      return apiError('Este pedido já foi associado a outra conta ou ambiente do Mercado Pago.', 409)
    }
    if (current?.checkoutUrl && current.expiresAt > Date.now()) {
      return json({ checkoutUrl: current.checkoutUrl, testMode: !liveMode })
    }
    return apiError('O link ainda está sendo gerado ou o pedido mudou. Atualize a lista e tente novamente.', 409)
  }

  try {
    const expiresAt = now + 72 * 60 * 60 * 1000
    const preference = await mercadoPagoOrderRequest(accessToken, '/checkout/preferences', {
      items: order.items.map(({ productId, name, quantity, unitPriceInCents }) => ({
        id: productId, title: name, quantity, currency_id: 'BRL', unit_price: unitPriceInCents / 100,
      })),
      external_reference: externalReference,
      expires: true,
      expiration_date_from: new Date(now).toISOString(),
      expiration_date_to: new Date(expiresAt).toISOString(),
    })
    const checkoutUrl = validateCheckoutUrl(liveMode ? preference?.init_point : preference?.sandbox_init_point, liveMode)
    if (!checkoutUrl || String(preference?.collector_id ?? '') !== sellerId) {
      return apiError('O Mercado Pago não gerou o link. Confira a conta conectada e tente novamente.', 502)
    }

    const saved = await db.prepare(`
      UPDATE order_checkout_links SET checkout_url = ?, expires_at = ?, lease_until = 0
      WHERE store_id = ? AND order_id = ? AND request_id = ?
        AND EXISTS (
          SELECT 1 FROM orders WHERE store_id = ? AND id = ?
            AND status != 'cancelled' AND payment_status = 'pending'
        )
        AND EXISTS (
          SELECT 1 FROM store_integrations WHERE store_id = ? AND provider = ? AND sealed = ?
        )
      RETURNING checkout_url AS checkoutUrl
    `).bind(checkoutUrl, expiresAt, ...orderKey, requestId, ...orderKey, storeId, mercadoPagoProvider, integration.sealed).first()
    return saved ? json({ ...saved, testMode: !liveMode })
      : apiError('O pedido ou a conexão mudou. Atualize a lista antes de gerar o link.', 409)
  } finally {
    await db.prepare(`
      UPDATE order_checkout_links SET lease_until = 0
      WHERE store_id = ? AND order_id = ? AND request_id = ? AND lease_until > 0
    `).bind(...orderKey, requestId).run().catch(() => undefined)
  }
}

export function onRequest(context) {
  return withMercadoPagoOrder(context, checkout)
}
