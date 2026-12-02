import { apiError } from './catalog.js'

export const correiosProvider = 'correios'

function normalizeCep(value) {
  if (typeof value !== 'string') return ''
  const cep = value.trim()
  return /^[0-9]{5}-?[0-9]{3}$/.test(cep) ? cep.replace('-', '') : ''
}

export function readCorreiosSettings(payload) {
  const accessKey = typeof payload?.accessKey === 'string' ? payload.accessKey.trim() : ''
  if (!/^[A-Za-z0-9._~+/=-]{20,512}$/.test(accessKey)) {
    return apiError('Informe uma chave de subdelegação válida do Correios Web Services.', 400)
  }

  const cepOrigem = normalizeCep(payload.cepOrigem)
  if (!cepOrigem) return apiError('Informe o CEP de origem com oito dígitos.', 400)

  const services = payload.servicos
  if (!Array.isArray(services) || services.length < 1 || services.length > 5) {
    return apiError('Informe de um a cinco serviços dos Correios.', 400)
  }

  const servicos = []
  for (const service of services) {
    const code = typeof service?.code === 'string' ? service.code.trim() : ''
    const label = typeof service?.label === 'string' ? service.label.trim() : ''
    if (!/^[0-9]{5}$/.test(code) || label.length < 2 || label.length > 40 || /\p{Cc}/u.test(label)) {
      return apiError('Cada serviço deve ter um código de cinco dígitos e um nome de 2 a 40 caracteres.', 400)
    }
    servicos.push({ code, label })
  }
  if (new Set(servicos.map(({ code }) => code)).size !== servicos.length) {
    return apiError('Cadastre cada código de serviço apenas uma vez.', 400)
  }

  return { accessKey, metadata: { cepOrigem, servicos } }
}

function inRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max
}

export function readCorreiosParcel(payload) {
  const cepDestino = normalizeCep(payload?.cepDestino)
  if (!cepDestino) return apiError('Informe o CEP de destino com oito dígitos.', 400)

  const { pesoGramas, comprimentoCm, larguraCm, alturaCm } = payload
  if (!inRange(pesoGramas, 1, 30_000)) return apiError('Informe o peso inteiro entre 1 e 30.000 gramas.', 400)

  if (!inRange(comprimentoCm, 11, 100) || !inRange(larguraCm, 6, 100) || !inRange(alturaCm, 1, 100)
    || comprimentoCm + larguraCm + alturaCm > 200) {
    return apiError('Use medidas inteiras em cm. O mínimo é 11 × 6 × 1, o máximo é 100 por lado e 200 na soma.', 400)
  }

  return { cepDestino, pesoGramas, comprimentoCm, larguraCm, alturaCm }
}

function toPriceInCents(value) {
  if (typeof value !== 'string' || !/^(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+),[0-9]{2}$/.test(value)) return null
  const cents = Number(value.replace(/[.,]/g, ''))
  return Number.isSafeInteger(cents) ? cents : null
}

async function fetchCorreios(base, endpoint, code, params, accessKey) {
  const url = new URL(`/${endpoint}/v1/nacional/${code}`, base)
  url.search = new URLSearchParams(params)
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${accessKey}` },
      redirect: 'error',
      signal: AbortSignal.timeout(8_000),
    })
    if (response.status === 401 || response.status === 403) return { failure: 'credentials' }
    if (response.status === 429) return { failure: 'rate-limit' }
    if ([400, 404, 422].includes(response.status)) return { failure: 'unavailable' }
    if (!response.ok) return { failure: 'upstream' }

    const result = await response.json()
    return result?.txErro ? { failure: 'unavailable' } : { result }
  } catch {
    return { failure: 'upstream' }
  }
}

export async function quoteCorreios(env, accessKey, { cepOrigem, servicos }, parcel) {
  const base = env.CORREIOS_ENVIRONMENT === 'homologation'
    ? 'https://apihom.correios.com.br'
    : 'https://api.correios.com.br'
  const route = { cepOrigem, cepDestino: parcel.cepDestino }
  const packageParams = {
    ...route,
    psObjeto: String(parcel.pesoGramas),
    tpObjeto: '2',
    comprimento: String(parcel.comprimentoCm),
    largura: String(parcel.larguraCm),
    altura: String(parcel.alturaCm),
  }

  const results = await Promise.all(servicos.map(async (service) => {
    const [price, prazo] = await Promise.all([
      fetchCorreios(base, 'preco', service.code, packageParams, accessKey),
      fetchCorreios(base, 'prazo', service.code, route, accessKey),
    ])
    const priceInCents = toPriceInCents(price.result?.pcFinal)
    const deliveryDays = prazo.result?.prazoEntrega
    const priceValid = priceInCents !== null
    const deadlineValid = inRange(deliveryDays, 0, Number.MAX_SAFE_INTEGER)
    if (priceValid && deadlineValid) return { quote: { ...service, priceInCents, deliveryDays } }
    return {
      unavailable: service,
      failures: [price.failure, prazo.failure],
      malformed: (!price.failure && !priceValid) || (!prazo.failure && !deadlineValid),
    }
  }))

  const quotes = results.flatMap(({ quote }) => quote ? [quote] : [])
  if (!quotes.length) {
    const failures = results.flatMap(({ failures }) => failures ?? [])
    if (failures.includes('credentials')) return apiError('A chave dos Correios foi recusada. Confira a validade e as permissões de preço e prazo no CWS.', 422)
    if (failures.includes('rate-limit')) return apiError('Os Correios limitaram as consultas. Tente novamente em instantes.', 503)
    if (failures.includes('upstream') || results.some(({ malformed }) => malformed)) {
      return apiError('Os Correios estão indisponíveis para cotação no momento. Tente novamente.', 502)
    }
  }

  return { quotes, unavailable: results.flatMap(({ unavailable }) => unavailable ? [unavailable] : []) }
}
