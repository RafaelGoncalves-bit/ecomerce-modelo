const siteSectionLabels = {
  brand: 'Marca',
  hero: 'Abertura',
  catalog: 'Vitrine',
  about: 'Sobre',
  footer: 'Rodapé',
}

export const siteContentFields = {
  brand: [
    { name: 'name', label: 'Nome da loja', maxLength: 60 },
    { name: 'wordmark', label: 'Nome exibido no logo', maxLength: 28 },
    { name: 'label', label: 'Frase curta da marca', maxLength: 50 },
  ],
  hero: [
    { name: 'title', label: 'Título principal', maxLength: 70 },
    { name: 'highlight', label: 'Trecho em destaque', maxLength: 70, optional: true },
    { name: 'description', label: 'Descrição da abertura', maxLength: 240, multiline: true },
    { name: 'buttonLabel', label: 'Texto do botão', maxLength: 40 },
    { name: 'caption', label: 'Legenda da foto', maxLength: 100, optional: true },
  ],
  catalog: [
    { name: 'title', label: 'Título da vitrine', maxLength: 80 },
    { name: 'description', label: 'Descrição da vitrine', maxLength: 240, multiline: true },
  ],
  about: [
    { name: 'title', label: 'Título da seção', maxLength: 70 },
    { name: 'highlight', label: 'Trecho em destaque', maxLength: 70, optional: true },
    { name: 'description', label: 'Sobre a loja', maxLength: 500, multiline: true },
    { name: 'buttonLabel', label: 'Texto do botão', maxLength: 40 },
  ],
  footer: [
    { name: 'tagline', label: 'Descrição da loja no rodapé', maxLength: 180, multiline: true },
    { name: 'instagram', label: 'Link do Instagram', maxLength: 300, optional: true, type: 'url' },
    { name: 'facebook', label: 'Link do Facebook', maxLength: 300, optional: true, type: 'url' },
    { name: 'pinterest', label: 'Link do Pinterest', maxLength: 300, optional: true, type: 'url' },
    { name: 'email', label: 'E-mail de contato', maxLength: 254, optional: true, type: 'email' },
  ],
}

export const defaultSiteContent = {
  brand: {
    name: 'Morada',
    wordmark: 'morada.',
    label: 'CASA & DESIGN',
  },
  hero: {
    title: 'Crie o seu',
    highlight: 'lugar no mundo.',
    description: 'Móveis, luminárias e objetos para fazer de cada canto um lugar seu.',
    buttonLabel: 'Explorar coleção',
    caption: 'Poltrona Alba',
  },
  catalog: {
    title: 'Peças para ficar.',
    description: 'Móveis e objetos escolhidos para o cotidiano.',
  },
  about: {
    title: 'A beleza de',
    highlight: 'se sentir em casa.',
    description: 'Madeira à vista, cerâmica fosca e luz suave. A Morada reúne peças que convivem bem entre si e com os objetos que já fazem parte da sua história.',
    buttonLabel: 'Ver as peças da coleção',
  },
  footer: {
    tagline: 'Móveis, luminárias e objetos para viver bem em casa.',
    instagram: 'https://www.instagram.com/',
    facebook: 'https://www.facebook.com/',
    pinterest: 'https://www.pinterest.com/',
    email: '',
  },
}

function hasUnsupportedCharacters(value, multiline) {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return (code < 32 && !(multiline && character === '\n')) || code === 127
  })
}

export function normalizeSiteLink(value) {
  const link = typeof value === 'string' ? value.trim() : ''
  if (!/^https:\/\//i.test(link) || hasUnsupportedCharacters(link, false)) return ''
  try {
    const url = new URL(link)
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password
      ? url.href
      : ''
  } catch {
    return ''
  }
}

export function normalizeSiteEmail(value) {
  if (typeof value !== 'string') return ''
  const email = value.trim()
  const mailboxPattern = /^[a-z0-9_+'-]+(?:\.[a-z0-9_+'-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
  return email.length <= 254 && email.split('@')[0].length <= 64 && mailboxPattern.test(email) ? email : ''
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function invalidField(section, field, reason) {
  return {
    error: `${siteSectionLabels[section]} · ${field.label}: ${reason}`,
    section,
    field: field.name,
  }
}

export function normalizeSiteContent(source) {
  if (!isRecord(source)) return { error: 'Envie todas as seções da loja.' }

  const content = {}
  for (const [section, fields] of Object.entries(siteContentFields)) {
    if (!isRecord(source[section])) {
      return { error: `Envie os campos da seção ${siteSectionLabels[section]}.`, section }
    }

    const normalized = {}
    for (const field of fields) {
      const rawValue = source[section][field.name]
      if (typeof rawValue !== 'string') return invalidField(section, field, 'informe um texto.')
      const value = rawValue.replace(/\r\n?/g, '\n').trim()
      if (!value && !field.optional) return invalidField(section, field, 'preencha este campo.')
      if (value.length > field.maxLength) {
        return invalidField(section, field, `use até ${field.maxLength} caracteres.`)
      }
      if (hasUnsupportedCharacters(value, field.multiline)) {
        return invalidField(section, field, 'remova caracteres de controle ou quebras de linha.')
      }

      let cleanValue = value
      if (value && field.type === 'url') {
        cleanValue = normalizeSiteLink(value)
        if (!cleanValue || cleanValue.length > field.maxLength) {
          return invalidField(section, field, 'informe um link HTTPS válido.')
        }
      }
      if (value && field.type === 'email') {
        cleanValue = normalizeSiteEmail(value)
        if (!cleanValue) return invalidField(section, field, 'informe um e-mail válido.')
      }

      normalized[field.name] = cleanValue
    }
    content[section] = normalized
  }
  return { content }
}
