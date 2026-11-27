import { apiError } from './catalog.js'

const maxImageBytes = 500 * 1024
const maxFormBytes = 544 * 1024

function matchesBytes(bytes, signature, offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte)
}

const imageValidators = {
  'image/webp': (bytes) => matchesBytes(bytes, [82, 73, 70, 70])
    && matchesBytes(bytes, [87, 69, 66, 80], 8),
  'image/jpeg': (bytes) => matchesBytes(bytes, [0xff, 0xd8, 0xff]),
  'image/png': (bytes) => matchesBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
}

function imageTooLarge() {
  return apiError('Envie uma imagem de até 500 KiB.', 413)
}

export async function readMultipart(request) {
  const contentType = request.headers.get('Content-Type') ?? ''
  if (!request.body || !/^multipart\/form-data\s*;/i.test(contentType)) {
    return apiError('Envie os dados como formulário multipart.', 400)
  }

  if (Number(request.headers.get('Content-Length')) > maxFormBytes) return imageTooLarge()

  let formBytes = 0
  const body = request.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      formBytes += chunk.byteLength
      if (formBytes > maxFormBytes) {
        controller.error(new Error('Formulário acima do limite.'))
      } else {
        controller.enqueue(chunk)
      }
    },
  }))

  try {
    return await new Response(body, { headers: { 'Content-Type': contentType } }).formData()
  } catch {
    if (formBytes > maxFormBytes) return imageTooLarge()
    return apiError('Não foi possível ler o formulário.', 400)
  }
}

export function readTextField(form, key) {
  const value = form.get(key)
  if (typeof value !== 'string' || value.includes('\0')) return ''
  return value.trim()
}

export function isTextLengthWithin(value, min, max) {
  const length = [...value].length
  return length >= min && length <= max
}

export function readImageAlt(form) {
  const alt = readTextField(form, 'alt')
  return isTextLengthWithin(alt, 2, 150)
    ? alt
    : apiError('O texto alternativo deve ter de 2 a 150 caracteres.', 400)
}

export async function readImage(form, required = true) {
  const image = form.get('image')
  if (!required && (image === null || (image instanceof File && !image.size && !image.name))) return null
  if (!(image instanceof File) || !image.size) return apiError('Selecione uma imagem.', 400)
  if (image.size > maxImageBytes) return imageTooLarge()
  if (!Object.hasOwn(imageValidators, image.type)) return apiError('Envie uma imagem WebP, JPEG ou PNG.', 415)

  const bytes = await image.arrayBuffer()
  if (!imageValidators[image.type](new Uint8Array(bytes))) {
    return apiError('O arquivo não corresponde ao formato da imagem.', 415)
  }

  return { type: image.type, bytes, version: crypto.randomUUID() }
}
