import { apiError } from './catalog.js'

export async function readJsonBody(request, maxBytes = 8192, invalidMessage = 'Não foi possível ler os dados enviados.') {
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (!request.body || type !== 'application/json') {
    return apiError('Envie os dados em JSON.', 400)
  }
  if (Number(request.headers.get('Content-Length')) > maxBytes) {
    return apiError('Os dados enviados ultrapassam o limite permitido.', 413)
  }

  const reader = request.body.getReader()
  const bytes = new Uint8Array(maxBytes)
  let length = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.byteLength > maxBytes) {
        await reader.cancel().catch(() => undefined)
        return apiError('Os dados enviados ultrapassam o limite permitido.', 413)
      }
      bytes.set(value, length)
      length += value.byteLength
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)))
  } catch {
    return apiError(invalidMessage, 400)
  } finally {
    reader.releaseLock()
  }
}
