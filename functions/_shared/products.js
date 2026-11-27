import { apiError } from './catalog.js'
import { isTextLengthWithin, readImage, readImageAlt, readMultipart, readTextField } from './upload.js'

export async function readProduct(request, imageRequired) {
  const form = await readMultipart(request)
  if (form instanceof Response) return form

  const name = readTextField(form, 'name')
  const category = readTextField(form, 'category')
  const description = readTextField(form, 'description')
  const price = readTextField(form, 'priceInCents')

  if (!isTextLengthWithin(name, 2, 100)) return apiError('O nome deve ter de 2 a 100 caracteres.', 400)
  if (!isTextLengthWithin(category, 2, 60)) return apiError('A categoria deve ter de 2 a 60 caracteres.', 400)
  if (!isTextLengthWithin(description, 1, 500)) return apiError('A descrição deve ter de 1 a 500 caracteres.', 400)
  if (!/^[1-9][0-9]{0,7}$/.test(price)) return apiError('Informe um preço entre R$ 0,01 e R$ 999.999,99.', 400)

  const alt = readImageAlt(form)
  if (alt instanceof Response) return alt

  const image = await readImage(form, imageRequired)
  if (image instanceof Response) return image

  return { name, category, description, priceInCents: Number(price), alt, image }
}
