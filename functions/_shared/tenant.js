import { defaultSiteContent } from '../../shared/siteContent.js'
import {
  buildStoreUrls,
  defaultStoreTheme,
  normalizeHostname,
  reservedSlugs,
  slugPattern,
} from '../../shared/storeDomain.js'
import { apiError } from './catalog.js'

export const storeColumns = `
  id,
  owner_user_id AS ownerUserId,
  slug,
  name,
  domain_mode AS domainMode,
  custom_domain AS customDomain,
  custom_domain_status AS customDomainStatus,
  custom_hostname_id AS customHostnameId,
  custom_domain_error AS customDomainError,
  whatsapp_number AS whatsappNumber,
  theme_primary AS themePrimary,
  theme_secondary AS themeSecondary,
  theme_paper AS themePaper,
  theme_surface AS themeSurface,
  plan_id AS planId,
  requested_plan_id AS requestedPlanId,
  is_default AS isDefault,
  created_at AS createdAt,
  updated_at AS updatedAt
`

const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]'])

export function isPlatformHost(hostname, env = {}) {
  if (!hostname) return false
  if (loopbackHosts.has(hostname) || hostname.endsWith('.pages.dev') || hostname.endsWith('.workers.dev')) {
    return true
  }

  const platformDomain = normalizeHostname(env.PLATFORM_DOMAIN || '')
  if (!platformDomain) return false
  return hostname === platformDomain || hostname === `www.${platformDomain}`
}

export function toStoreTheme(row) {
  return {
    primary: row.themePrimary || defaultStoreTheme.primary,
    secondary: row.themeSecondary || defaultStoreTheme.secondary,
    paper: row.themePaper || defaultStoreTheme.paper,
    surface: row.themeSurface || defaultStoreTheme.surface,
  }
}

export function toPublicStore(row, env = {}, origin = '') {
  const urls = buildStoreUrls({
    slug: row.slug,
    domainMode: row.domainMode,
    customDomain: row.customDomain,
    origin,
    platformDomain: env.PLATFORM_DOMAIN || '',
  })

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    domainMode: row.domainMode,
    customDomain: row.customDomain || null,
    whatsappNumber: row.whatsappNumber || '',
    theme: toStoreTheme(row),
    isDefault: Boolean(row.isDefault),
    urls,
  }
}

export function toAdminStore(row, env = {}, origin = '') {
  const platformDomain = normalizeHostname(env.PLATFORM_DOMAIN || '')
  const dnsTarget = normalizeHostname(env.PLATFORM_CNAME_TARGET || '') || platformDomain || null
  return {
    ...toPublicStore(row, env, origin),
    customDomainStatus: row.customDomainStatus || 'unconfigured',
    customDomainError: row.customDomainError || '',
    planId: row.planId,
    requestedPlanId: row.requestedPlanId || null,
    dnsTarget,
    platformDomain: platformDomain || null,
    saasIntegrationEnabled: Boolean(env.CLOUDFLARE_ZONE_ID && env.CLOUDFLARE_API_TOKEN),
  }
}

export async function findStoreById(db, id) {
  return await db.prepare(`SELECT ${storeColumns} FROM stores WHERE id = ?`).bind(id).first()
}

export async function findStoreBySlug(db, slug) {
  return await db.prepare(`SELECT ${storeColumns} FROM stores WHERE slug = ?`).bind(slug).first()
}

export async function findDefaultStore(db) {
  return await db.prepare(`
    SELECT ${storeColumns}
    FROM stores
    ORDER BY is_default DESC, created_at ASC
    LIMIT 1
  `).first()
}

export async function resolvePublicStoreContext(request, env) {
  if (!env.DB) return apiError('A loja está indisponível no momento.', 503)

  const url = new URL(request.url)
  const requestedSlug = (url.searchParams.get('store') || url.searchParams.get('loja') || '').trim().toLowerCase()

  if (requestedSlug) {
    if (!slugPattern.test(requestedSlug)) {
      return apiError('Loja não encontrada.', 404)
    }
    const store = await findStoreBySlug(env.DB, requestedSlug)
    return store ? { store, isPlatformRoot: false } : apiError('Loja não encontrada.', 404)
  }

  const hostname = normalizeHostname(url.hostname)
  if (hostname) {
    const customMatch = await env.DB.prepare(`
      SELECT ${storeColumns}
      FROM stores
      WHERE domain_mode = 'custom' AND custom_domain = ?
      LIMIT 1
    `).bind(hostname).first()

    if (customMatch) return { store: customMatch, isPlatformRoot: false }
  }

  const platformDomain = normalizeHostname(env.PLATFORM_DOMAIN || '')
  if (platformDomain && hostname.endsWith(`.${platformDomain}`)) {
    const subdomain = hostname.slice(0, -(platformDomain.length + 1))
    if (subdomain && !subdomain.includes('.') && !reservedSlugs.has(subdomain)) {
      const subdomainMatch = await findStoreBySlug(env.DB, subdomain)
      return subdomainMatch ? { store: subdomainMatch, isPlatformRoot: false } : apiError('Loja não encontrada.', 404)
    }
  }

  if (isPlatformHost(hostname, env)) {
    const defaultStore = await findDefaultStore(env.DB)
    return defaultStore
      ? { store: defaultStore, isPlatformRoot: true }
      : apiError('Nenhuma loja configurada na plataforma.', 404)
  }

  return apiError('Loja não encontrada para este domínio.', 404)
}

export async function resolvePublicStore(request, env) {
  const result = await resolvePublicStoreContext(request, env)
  return result instanceof Response ? result : result.store
}

export function createInitialSiteContent(storeName) {
  const cleanName = storeName.trim()
  const wordmark = `${cleanName.toLocaleLowerCase('pt-BR')}.`.slice(0, 28)
  return {
    ...defaultSiteContent,
    brand: {
      name: cleanName,
      wordmark,
      label: 'LOJA OFICIAL',
    },
    hero: {
      ...defaultSiteContent.hero,
      title: 'Bem-vindo à',
      highlight: cleanName,
      description: `Conheça os produtos selecionados da ${cleanName}.`,
      caption: cleanName,
    },
    about: {
      ...defaultSiteContent.about,
      description: `A ${cleanName} reúne produtos selecionados com cuidado para o dia a dia.`,
    },
  }
}
