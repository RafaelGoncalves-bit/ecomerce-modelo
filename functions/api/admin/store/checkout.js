import { planAllows } from '../../../../shared/plans.js'
import { adminUnavailable, requireAdmin } from '../../../_shared/adminAuth.js'
import { apiError, json, methodNotAllowed } from '../../../_shared/catalog.js'
import { integrationKeyAvailable, readIntegration } from '../../../_shared/integrations.js'
import { readJsonBody } from '../../../_shared/request.js'

const defaults = {
  enabled: false,
  mode: 'pickup',
  fixedPriceInCents: 0,
  pickupInstructions: '',
  weightGrams: 450,
  lengthCm: 20,
  widthCm: 15,
  heightCm: 10,
  maxUnits: 5,
}

const modes = new Set(['pickup', 'fixed', 'correios'])
const fields = `
  enabled, mode, fixed_price_in_cents AS fixedPriceInCents, pickup_instructions AS pickupInstructions,
  weight_grams AS weightGrams, length_cm AS lengthCm, width_cm AS widthCm, height_cm AS heightCm, max_units AS maxUnits
`

function integerBetween(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max
}

function validate(input) {
  if (typeof input?.enabled !== 'boolean' || !modes.has(input?.mode)) {
    return apiError('Escolha um formato de entrega válido.', 400)
  }
  const { fixedPriceInCents, weightGrams, lengthCm, widthCm, heightCm, maxUnits } = input
  const pickupInstructions = typeof input.pickupInstructions === 'string' ? input.pickupInstructions.trim() : ''
  if (pickupInstructions.length > 240 || !integerBetween(fixedPriceInCents, 0, 1_000_000)) {
    return apiError('Confira o valor do frete e as instruções de retirada.', 400)
  }
  if (!integerBetween(weightGrams, 1, 30_000) || !integerBetween(lengthCm, 11, 100)
    || !integerBetween(widthCm, 6, 100) || !integerBetween(heightCm, 1, 100)
    || lengthCm + widthCm + heightCm > 200 || !integerBetween(maxUnits, 1, 99)) {
    return apiError('Confira peso, dimensões e quantidade máxima da embalagem.', 400)
  }
  return { ...input, pickupInstructions }
}

export async function onRequest(context) {
  const { request, env } = context
  if (request.method !== 'GET' && request.method !== 'PUT') return methodNotAllowed('GET, PUT')
  const auth = await requireAdmin(context)
  if (auth instanceof Response) return auth
  const { id, planId } = auth.activeStore
  try {
    const [mp, correios] = await Promise.all([
      readIntegration(env.DB, id, 'mercado_pago'),
      readIntegration(env.DB, id, 'correios'),
    ])
    const hasKey = integrationKeyAvailable(env)
    const paymentConnected = Boolean(hasKey && mp && mp.metadata.expiresAt > Date.now())
    const correiosConnected = Boolean(hasKey && correios)
    const correiosAllowed = planAllows(planId, 'correiosCheckout')
    const readiness = { paymentConnected, correiosConnected, correiosAllowed }
    if (request.method === 'GET') {
      const settings = await env.DB.prepare(`SELECT ${fields} FROM store_checkout_settings WHERE store_id = ?`).bind(id).first()
      return json({ settings: settings ? { ...settings, enabled: Boolean(settings.enabled) } : defaults, ...readiness })
    }
    const body = await readJsonBody(request, 4096)
    if (body instanceof Response) return body
    const input = validate(body)
    if (input instanceof Response) return input
    if (input.mode === 'correios' && !correiosAllowed) return apiError('Correios no checkout exige o plano Crescer ou Pro.', 403)
    if (input.enabled && !paymentConnected) return apiError('Conecte o Mercado Pago antes de habilitar o checkout.', 409)
    if (input.enabled && input.mode === 'correios' && !correiosConnected) {
      return apiError('Configure uma chave dos Correios antes de habilitar este tipo de entrega.', 409)
    }
    const settings = await env.DB.prepare(`
      INSERT INTO store_checkout_settings (
        store_id, enabled, mode, fixed_price_in_cents, pickup_instructions, weight_grams, length_cm, width_cm, height_cm, max_units
      )
      SELECT id, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM stores WHERE id = ? AND plan_id = ?
      ON CONFLICT (store_id) DO UPDATE SET enabled = excluded.enabled, mode = excluded.mode,
        fixed_price_in_cents = excluded.fixed_price_in_cents, pickup_instructions = excluded.pickup_instructions,
        weight_grams = excluded.weight_grams, length_cm = excluded.length_cm, width_cm = excluded.width_cm,
        height_cm = excluded.height_cm, max_units = excluded.max_units
      RETURNING ${fields}
    `).bind(
      Number(input.enabled), input.mode, input.fixedPriceInCents, input.pickupInstructions,
      input.weightGrams, input.lengthCm, input.widthCm, input.heightCm, input.maxUnits, id, planId,
    ).first()
    if (!settings) return apiError('O plano da loja mudou. Recarregue o painel.', 409)
    return json({ settings: { ...settings, enabled: Boolean(settings.enabled) }, ...readiness })
  } catch {
    return adminUnavailable()
  }
}
