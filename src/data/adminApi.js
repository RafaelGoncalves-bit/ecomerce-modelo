export const imageAccept = 'image/jpeg,image/png,image/webp'

const imageTypes = imageAccept.split(',')
const maxImageBytes = 500 * 1024

export async function requestAdmin(url, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')

  let response
  try {
    response = await fetch(url, { ...options, credentials: 'same-origin', cache: 'no-store', headers })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Não foi possível conectar ao painel. Tente novamente em instantes.', { cause: error })
  }

  if (response.status === 204) return null

  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw Object.assign(new Error('O painel precisa da API da Cloudflare. Para testar no seu computador, use o ambiente Cloudflare indicado no README.'), {
      status: response.ok ? 503 : response.status,
    })
  }

  const result = await response.json().catch(() => null)
  if (!response.ok || !result) {
    throw Object.assign(new Error(result?.error || 'Não foi possível concluir a solicitação. Tente novamente.'), { status: response.status })
  }

  return result
}

export async function optimizeImage(file, maxDimension = 1000) {
  if (!file?.size || !imageTypes.includes(file.type)) {
    throw new Error('Selecione uma imagem JPEG, PNG ou WebP.')
  }

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Não foi possível abrir a foto. Selecione outro arquivo.')
  })

  try {
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível preparar a foto neste navegador.')

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.86, 0.72, 0.58]) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality))
      if (blob?.type === 'image/webp' && blob.size <= maxImageBytes) return blob
    }

    if (scale === 1 && file.size <= maxImageBytes) return file
    throw new Error('A foto ficou acima de 500 KiB. Tente uma imagem menor.')
  } finally {
    bitmap.close()
  }
}
