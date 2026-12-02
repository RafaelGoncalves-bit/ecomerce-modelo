import { planAllows } from '../../shared/plans.js'
import { apiError, productIdPattern } from './catalog.js'
import { correiosProvider, quoteCorreios, readCorreiosParcel } from './correios.js'
import { base64Url, integrationKeyAvailable, openIntegration, readIntegration } from './integrations.js'
import { mercadoPagoProvider } from './mercadoPago.js'
import { resolvePublicStore } from './tenant.js'

const encoder = new TextEncoder()
const phonePattern = /^[+\d().\s-]{10,30}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const statePattern = /^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/
const loopback = new Set(['localhost', '127.0.0.1', '[::1]'])
const maxCheckoutCents = 197999998020

export function checkoutUnavailable() {
  return apiError('O checkout está indisponível no momento.', 503)
}

export function checkoutOriginError(request) {
  const url = new URL(request.url)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback.has(url.hostname))) {
    return apiError('Use HTTPS para finalizar a compra.', 400)
  }
  if (request.headers.get('Origin') !== url.origin) return apiError('A origem da solicitação não é permitida.', 403)
  return null
}

export async function checkoutContext(request, env) {
  const store = await resolvePublicStore(request, env)
  if (store instanceof Response) return store
  const [settings, payment] = await Promise.all([
    env.DB.prepare(`
      SELECT enabled, mode, fixed_price_in_cents AS fixedPriceInCents, pickup_instructions AS pickupInstructions,
        weight_grams AS weightGrams, length_cm AS lengthCm, width_cm AS widthCm, height_cm AS heightCm, max_units AS maxUnits
      FROM store_checkout_settings WHERE store_id = ?
    `).bind(store.id).first(),
    readIntegration(env.DB, store.id, mercadoPagoProvider),
  ])
  const allowed = settings?.mode !== 'correios' || planAllows(store.planId, 'correiosCheckout')
  const hasPayment = integrationKeyAvailable(env)
    && Number.isFinite(payment?.metadata?.expiresAt) && payment.metadata.expiresAt > Date.now()
    && typeof payment.metadata.liveMode === 'boolean' && /^\d{1,30}$/.test(payment.metadata.userId)
  const correios = settings?.mode === 'correios' && allowed && hasPayment
    ? await readIntegration(env.DB, store.id, correiosProvider)
    : null
  const available = Boolean(settings?.enabled && allowed && hasPayment && (settings.mode !== 'correios' || correios))
  return { store, settings, payment, correios, available }
}

export async function checkoutDigest(env, keyScope, value) {
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(env.INTEGRATIONS_ENCRYPTION_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(JSON.stringify([keyScope, value])))
  return base64Url(new Uint8Array(digest))
}

const checkoutLimits = { quote: 40, create: 20, verify: 30 }

export async function checkoutRateLimit(env, request, storeId, action) {
  const address = request.headers.get('CF-Connecting-IP') || 'local'
  const bucket = await checkoutDigest(env, 'rate', [storeId, action, address])
  const windowMs = 10 * 60 * 1000
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs
  const limit = checkoutLimits[action]
  const row = await env.DB.prepare(`
    INSERT INTO checkout_rate_limits (bucket, window_start, hits) VALUES (?, ?, 1)
    ON CONFLICT (bucket, window_start) DO UPDATE SET hits = hits + 1 WHERE hits < ?
    RETURNING hits
  `).bind(bucket, windowStart, limit).first()
  if (!row) {
    const retryAfter = Math.max(1, Math.ceil((windowStart + windowMs - Date.now()) / 1000))
    return apiError('Muitas tentativas. Tente novamente em alguns minutos.', 429, { 'Retry-After': String(retryAfter) })
  }
  if (row.hits === 1) {
    await env.DB.prepare('DELETE FROM checkout_rate_limits WHERE window_start < ?').bind(windowStart - windowMs).run()
  }
  return null
}

export function checkoutPostalCode(value) {
  const code = typeof value === 'string' ? value.trim() : ''
  return /^\d{5}-?\d{3}$/.test(code) ? code.replace('-', '') : ''
}

export function readCheckoutItems(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) {
    return apiError('Inclua de 1 a 20 produtos na sacola.', 400)
  }

  const itemsById = new Map()
  for (const item of value) {
    if (typeof item?.productId !== 'string' || !productIdPattern.test(item.productId)
      || itemsById.has(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      return apiError('Confira os produtos e as quantidades da sacola.', 400)
    }
    itemsById.set(item.productId, item.quantity)
  }
  return [...itemsById].sort(([first], [second]) => first.localeCompare(second))
    .map(([productId, quantity]) => ({ productId, quantity }))
}

export async function snapshotCheckoutItems(db, storeId, items) {
  const { results } = await db.prepare(`
    SELECT products.id AS productId, products.name, products.price_in_cents AS unitPriceInCents,
      json_extract(item.value, '$.quantity') AS quantity
    FROM json_each(?) AS item
    JOIN products ON products.id = json_extract(item.value, '$.productId') AND products.store_id = ?
    ORDER BY CAST(item.key AS INTEGER)
  `).bind(JSON.stringify(items), storeId).all()

  if (results.length !== items.length) return apiError('Um produto da sacola não está mais disponível nesta loja.', 409)
  const subtotalInCents = results.reduce((total, item) => total + item.quantity * item.unitPriceInCents, 0)
  return { items: results, subtotalInCents }
}

export async function checkoutShippingOptions(env, checkout, postalCode, items) {
  const { settings, store, correios } = checkout
  if (settings.mode === 'pickup') {
    return [{ id: 'pickup', label: 'Retirada na loja', priceInCents: 0, deliveryDays: null }]
  }
  if (settings.mode === 'fixed') {
    return [{ id: 'fixed', label: 'Entrega da loja', priceInCents: settings.fixedPriceInCents, deliveryDays: null }]
  }

  const units = items.reduce((total, item) => total + item.quantity, 0)
  if (units > settings.maxUnits) {
    return apiError(`O limite de itens por pacote desta loja é ${settings.maxUnits}. Reduza a quantidade na sacola para cotar o frete.`, 422)
  }
  const parcel = readCorreiosParcel({
    cepDestino: postalCode, pesoGramas: settings.weightGrams, comprimentoCm: settings.lengthCm,
    larguraCm: settings.widthCm, alturaCm: settings.heightCm,
  })
  if (parcel instanceof Response) return parcel
  const { accessKey } = await openIntegration(env, store.id, correiosProvider, correios.sealed)
  const result = await quoteCorreios(env, accessKey, correios.metadata, parcel)
  if (result instanceof Response) return apiError('O frete dos Correios está indisponível no momento.', 503)
  return result.quotes.filter(({ priceInCents }) => priceInCents <= 9999999)
    .map(({ code, label, priceInCents, deliveryDays }) => ({ id: code, label, priceInCents, deliveryDays }))
}

function inputText(value, max) {
  if (typeof value !== 'string') return ''
  const normalized = value.trim()
  return normalized.length <= max && !/\p{Cc}/u.test(normalized) ? normalized : ''
}

function readDelivery(value) {
  const postalCode = checkoutPostalCode(value?.postalCode)
  const street = inputText(value?.street, 120)
  const number = inputText(value?.number, 20)
  const complement = inputText(value?.complement, 80)
  const district = inputText(value?.district, 100)
  const city = inputText(value?.city, 100)
  const state = inputText(value?.state, 2).toUpperCase()
  if (!postalCode || !street || !number || !district || !city || !statePattern.test(state)) {
    return apiError('Preencha o endereço de entrega e o CEP.', 400)
  }
  return { postalCode, street, number, complement, district, city, state }
}

export function readCheckoutPurchase(payload) {
  const id = payload?.id
  const customerName = inputText(payload?.customerName, 100)
  const customerEmail = inputText(payload?.customerEmail, 254).toLowerCase()
  const phone = typeof payload?.customerPhone === 'string' ? payload.customerPhone.trim() : ''
  const customerPhone = phone.replace(/\D/g, '')
  const shippingId = payload?.shippingId
  const shippingInCents = payload?.shippingInCents
  const subtotalInCents = payload?.subtotalInCents

  if (typeof id !== 'string' || !productIdPattern.test(id)) return apiError('Identificador do pedido inválido.', 400)
  if (customerName.length < 2 || !emailPattern.test(customerEmail) || !phonePattern.test(phone) || !/^\d{10,15}$/.test(customerPhone)) {
    return apiError('Informe um nome, e-mail e telefone válidos para a compra.', 400)
  }
  if (typeof shippingId !== 'string' || !/^(pickup|fixed|\d{5})$/.test(shippingId)
    || !Number.isInteger(shippingInCents) || shippingInCents < 0 || shippingInCents > 9999999) {
    return apiError('Selecione uma opção de entrega ou retirada.', 400)
  }
  if (!Number.isInteger(subtotalInCents) || subtotalInCents < 1 || subtotalInCents + shippingInCents > maxCheckoutCents) {
    return apiError('O subtotal da sacola é inválido.', 400)
  }
  const items = readCheckoutItems(payload.items)
  if (items instanceof Response) return items
  const delivery = shippingId === 'pickup' ? null : readDelivery(payload.delivery)
  if (delivery instanceof Response) return delivery
  return { id, customerName, customerEmail, customerPhone, items, delivery, shippingId, shippingInCents, subtotalInCents }
}
