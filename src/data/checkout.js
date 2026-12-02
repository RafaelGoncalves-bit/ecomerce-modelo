import { withStoreParam } from './storefront.js'

export async function requestCheckout(path, storeSlug, { body, signal } = {}) {
  const response = await fetch(withStoreParam(path, storeSlug), {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal,
    cache: 'no-store',
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    throw Object.assign(new Error(data?.error || 'O checkout está indisponível no momento. Tente novamente.'), { status: response.status })
  }
  return data
}

export function validatePaymentLink(value) {
  const url = new URL(value)
  const allowedHosts = [
    'mercadopago.com.br', 'mercadopago.com', 'www.mercadopago.com.br', 'www.mercadopago.com',
    'sandbox.mercadopago.com.br', 'sandbox.mercadopago.com',
  ]
  if (url.protocol !== 'https:' || !allowedHosts.includes(url.hostname) || url.port || url.username || url.password) {
    throw new Error('O Mercado Pago retornou um endereço inválido. Tente novamente.')
  }
  return url.href
}

export const checkoutIntentKey = 'vitrine:checkout:pedido'
