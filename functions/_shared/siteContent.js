import { apiError, json } from './catalog.js'

const maxBodyBytes = 16_384
const versionPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/

export function siteContentUnavailable() {
  return apiError('O conteúdo da loja está indisponível no momento.', 503)
}

export async function readPublishedSiteContent(db) {
  const row = await db.prepare('SELECT body, version FROM site_content WHERE id = 1').first()
  return json(row ? { content: JSON.parse(row.body), version: row.version } : { content: null, version: null })
}

export function isSiteContentVersion(value) {
  return value === null || (typeof value === 'string' && versionPattern.test(value))
}

export async function readSiteContentPayload(request) {
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (!request.body || type !== 'application/json') {
    return apiError('Envie o conteúdo da loja em JSON.', 400)
  }
  if (Number(request.headers.get('Content-Length')) > maxBodyBytes) {
    return apiError('O conteúdo da loja ultrapassa o limite permitido.', 413)
  }

  const reader = request.body.getReader()
  const bytes = new Uint8Array(maxBodyBytes)
  let length = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.byteLength > maxBodyBytes) {
        await reader.cancel().catch(() => undefined)
        return apiError('O conteúdo da loja ultrapassa o limite permitido.', 413)
      }
      bytes.set(value, length)
      length += value.byteLength
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)))
  } catch {
    return apiError('Não foi possível ler o conteúdo da loja.', 400)
  } finally {
    reader.releaseLock()
  }
}

export async function publishSiteContent(db, content, expectedVersion) {
  const version = crypto.randomUUID()
  const body = JSON.stringify(content)
  const committed = expectedVersion === null
    ? await db.prepare(`
      INSERT INTO site_content (id, body, version)
      VALUES (1, ?, ?)
      ON CONFLICT(id) DO NOTHING
      RETURNING version
    `).bind(body, version).first()
    : await db.prepare(`
      UPDATE site_content
      SET body = ?, version = ?
      WHERE id = 1 AND version = ?
      RETURNING version
    `).bind(body, version, expectedVersion).first()

  if (!committed) {
    return apiError('Outra sessão publicou mudanças na loja. Recarregue o conteúdo antes de publicar novamente.', 409)
  }
  return json({ content, version: committed.version })
}
