export const reservedSlugs = new Set([
  'admin',
  'api',
  'app',
  'assets',
  'cdn-cgi',
  'criar-loja',
  'loja',
  'lojas',
  'plataforma',
  'preview',
  'produtos',
  'static',
  'www',
])

export const slugPattern = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/
const hexColorPattern = /^#[0-9a-f]{6}$/
const domainLabelPattern = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const ipv4Pattern = /^(?:\d{1,3}\.){3}\d{1,3}$/

export const defaultStoreTheme = {
  primary: '#963f2b',
  secondary: '#26231e',
  paper: '#faf8f3',
  surface: '#f0e7da',
}

export const storeThemePresets = [
  {
    id: 'morada',
    name: 'Terracota (Padrão)',
    theme: { ...defaultStoreTheme },
  },
  {
    id: 'oliva',
    name: 'Oliva Botânico',
    theme: {
      primary: '#4a5d3b',
      secondary: '#1e241b',
      paper: '#f8faf5',
      surface: '#e8eee0',
    },
  },
  {
    id: 'indigo',
    name: 'Índigo Urbano',
    theme: {
      primary: '#2d4b8e',
      secondary: '#171f30',
      paper: '#f7f9fc',
      surface: '#e6ecf5',
    },
  },
  {
    id: 'grafite',
    name: 'Grafite Minimal',
    theme: {
      primary: '#1f1f1f',
      secondary: '#111111',
      paper: '#fafafa',
      surface: '#ececec',
    },
  },
]

export function normalizeSlug(value) {
  if (typeof value !== 'string') return ''
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 48)
}

export function validateSlug(value) {
  const slug = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!slugPattern.test(slug)) {
    return { error: 'O endereço da loja deve ter de 2 a 48 caracteres (letras minúsculas, números e hífen).' }
  }
  if (reservedSlugs.has(slug)) {
    return { error: 'Este endereço é reservado pela plataforma. Escolha outro nome.' }
  }
  return { slug }
}

export function normalizeHostname(value) {
  if (typeof value !== 'string') return ''
  let host = value.trim().toLowerCase()
  host = host.replace(/^https?:\/\//, '')
  host = host.split('/')[0].split('?')[0].split('#')[0]
  host = host.replace(/:\d+$/, '').replace(/\.+$/, '')
  return host
}

export function validateCustomDomain(value, platformDomain = '') {
  const domain = normalizeHostname(value)
  if (!domain) {
    return { error: 'Informe o domínio próprio da loja, como www.sualoja.com.br.' }
  }
  if (domain.length > 253) {
    return { error: 'O domínio ultrapassa o limite de 253 caracteres.' }
  }
  if (domain === 'localhost' || ipv4Pattern.test(domain) || domain.includes(':')) {
    return { error: 'Informe um domínio público válido (não use IP ou localhost).' }
  }

  const labels = domain.split('.')
  if (labels.length < 2 || labels.some((label) => !domainLabelPattern.test(label))) {
    return { error: 'Informe um domínio válido, por exemplo www.sualoja.com.br.' }
  }
  if (labels.at(-1).length < 2 || /^\d+$/.test(labels.at(-1))) {
    return { error: 'O domínio precisa terminar com uma extensão válida (ex.: .com.br, .com).' }
  }
  if (domain.endsWith('.pages.dev') || domain.endsWith('.workers.dev')) {
    return { error: 'Use um domínio próprio registrado por você, não um domínio pages.dev/workers.dev.' }
  }

  const normalizedPlatform = normalizeHostname(platformDomain)
  if (normalizedPlatform && (domain === normalizedPlatform || domain.endsWith(`.${normalizedPlatform}`))) {
    return { error: `Use o modo "Domínio da plataforma" para endereços em ${normalizedPlatform}.` }
  }

  return { domain }
}

export function normalizeWhatsAppNumber(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/\D+/g, '')
}

export function validateWhatsAppNumber(value) {
  const digits = normalizeWhatsAppNumber(value)
  if (!digits) return { whatsappNumber: '' }
  if (!/^[1-9][0-9]{7,14}$/.test(digits)) {
    return { error: 'Informe o WhatsApp com DDI e DDD usando apenas números (8 a 15 dígitos).' }
  }
  return { whatsappNumber: digits }
}

export function normalizeHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback
  const color = value.trim().toLowerCase()
  return hexColorPattern.test(color) ? color : null
}

export function validateStoreTheme(source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return { error: 'Informe as cores do tema da loja.' }
  }

  const theme = {}
  for (const [key, fallback] of Object.entries(defaultStoreTheme)) {
    const normalized = normalizeHexColor(source[key], fallback)
    if (!normalized) {
      return { error: 'Informe cores válidas no formato hexadecimal (#rrggbb).' }
    }
    theme[key] = normalized
  }
  return { theme }
}

export function buildStoreUrls({ slug, domainMode, customDomain, origin = '', platformDomain = '' }) {
  const cleanOrigin = typeof origin === 'string' ? origin.replace(/\/+$/, '') : ''
  const cleanPlatformDomain = normalizeHostname(platformDomain)
  const platformPathUrl = cleanOrigin ? `${cleanOrigin}/loja/${slug}` : `/loja/${slug}`
  const platformSubdomainUrl = cleanPlatformDomain ? `https://${slug}.${cleanPlatformDomain}` : null
  const customDomainUrl = customDomain ? `https://${customDomain}` : null
  const platformUrl = platformSubdomainUrl || platformPathUrl
  const primaryUrl = domainMode === 'custom' && customDomainUrl ? customDomainUrl : platformUrl

  return {
    platformPathUrl,
    platformSubdomainUrl,
    platformUrl,
    customDomainUrl,
    primaryUrl,
  }
}
