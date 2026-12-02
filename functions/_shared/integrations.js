const encoder = new TextEncoder()
const keyPattern = /^[a-f0-9]{64}$/i

export function base64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function decodeBase64Url(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (character) => character.charCodeAt(0))
}

export function integrationKeyAvailable(env) {
  return typeof env.INTEGRATIONS_ENCRYPTION_KEY === 'string' && keyPattern.test(env.INTEGRATIONS_ENCRYPTION_KEY)
}

async function keyFor(env) {
  if (!integrationKeyAvailable(env)) throw new Error('Chave de integrações indisponível.')
  const bytes = Uint8Array.from(env.INTEGRATIONS_ENCRYPTION_KEY.match(/../g), (pair) => Number.parseInt(pair, 16))
  return await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt'])
}

function encryptionOptions(iv, storeId, provider) {
  return { name: 'AES-GCM', iv, additionalData: encoder.encode(JSON.stringify([1, storeId, provider])) }
}

export async function sealIntegration(env, storeId, provider, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const sealed = await crypto.subtle.encrypt(encryptionOptions(iv, storeId, provider), await keyFor(env), encoder.encode(JSON.stringify(value)))
  return `v1.${base64Url(iv)}.${base64Url(new Uint8Array(sealed))}`
}

export async function openIntegration(env, storeId, provider, sealed) {
  const [version, iv, ciphertext] = sealed.split('.')
  if (version !== 'v1' || !iv || !ciphertext) throw new Error('Credencial de integração inválida.')
  const plaintext = await crypto.subtle.decrypt(
    encryptionOptions(decodeBase64Url(iv), storeId, provider),
    await keyFor(env),
    decodeBase64Url(ciphertext),
  )
  return JSON.parse(new TextDecoder().decode(plaintext))
}

export async function readIntegration(db, storeId, provider) {
  const row = await db.prepare(`
    SELECT sealed, metadata FROM store_integrations WHERE store_id = ? AND provider = ?
  `).bind(storeId, provider).first()
  return row && { sealed: row.sealed, metadata: JSON.parse(row.metadata) }
}

export async function saveIntegration(db, storeId, provider, sealed, metadata) {
  await db.prepare(`
    INSERT INTO store_integrations (store_id, provider, sealed, metadata, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (store_id, provider) DO UPDATE
    SET sealed = excluded.sealed, metadata = excluded.metadata, updated_at = excluded.updated_at
  `).bind(storeId, provider, sealed, JSON.stringify(metadata), Date.now()).run()
}

export async function deleteIntegration(db, storeId, provider) {
  await db.prepare('DELETE FROM store_integrations WHERE store_id = ? AND provider = ?').bind(storeId, provider).run()
}
