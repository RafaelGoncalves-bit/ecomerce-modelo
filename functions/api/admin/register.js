import { normalizeSiteEmail } from '../../../shared/siteContent.js'
import { findPlan } from '../../../shared/plans.js'
import { normalizeSlug, validateSlug } from '../../../shared/storeDomain.js'
import {
  adminConfig,
  adminUnavailable,
  registerMerchantAccount,
} from '../../_shared/adminAuth.js'
import { apiError, methodNotAllowed } from '../../_shared/catalog.js'
import { readJsonBody } from '../../_shared/request.js'

const usernamePattern = /^[A-Za-z0-9._-]{3,64}$/

export async function onRequest(context) {
  const { request } = context
  if (request.method !== 'POST') return methodNotAllowed('POST')

  const config = adminConfig(context)
  if (config instanceof Response) return config

  try {
    const payload = await readJsonBody(request, 4096, 'Não foi possível ler os dados do cadastro.')
    if (payload instanceof Response) return payload

    const storeName = typeof payload?.storeName === 'string' ? payload.storeName.trim() : ''
    if (storeName.length < 2 || storeName.length > 60) {
      return apiError('Informe o nome da loja com 2 a 60 caracteres.', 400)
    }

    const rawSlug = typeof payload?.slug === 'string' && payload.slug.trim()
      ? payload.slug.trim().toLowerCase()
      : normalizeSlug(storeName)
    const slugCheck = validateSlug(rawSlug)
    if (slugCheck.error) return apiError(slugCheck.error, 400)

    const username = typeof payload?.username === 'string' ? payload.username.trim() : ''
    if (!usernamePattern.test(username)) {
      return apiError('O usuário deve ter de 3 a 64 caracteres (letras, números, ponto, traço ou sublinhado).', 400)
    }

    const email = normalizeSiteEmail(payload?.email)
    if (!email) {
      return apiError('Informe um e-mail válido.', 400)
    }

    const password = typeof payload?.password === 'string' ? payload.password : ''
    if (password.length < 10 || password.length > 256) {
      return apiError('A senha deve ter pelo menos 10 caracteres.', 400)
    }

    const planId = payload?.planId ?? 'inicio'
    if (!findPlan(planId)) return apiError('Selecione um plano válido.', 400)

    return await registerMerchantAccount(request, config, {
      storeName,
      slug: slugCheck.slug,
      username,
      email,
      password,
      planId,
    })
  } catch (error) {
    console.error('Falha ao criar conta e loja no D1.', error)
    return adminUnavailable()
  }
}
