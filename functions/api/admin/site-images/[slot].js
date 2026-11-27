import { requireAdmin } from '../../../_shared/adminAuth.js'
import {
  apiError,
  catalogUnavailable,
  isSiteImageSlot,
  json,
  methodNotAllowed,
  noContent,
  toPublicSiteImage,
} from '../../../_shared/catalog.js'
import { readImage, readImageAlt, readMultipart } from '../../../_shared/upload.js'

async function saveSiteImage(db, slot, request) {
  const form = await readMultipart(request)
  if (form instanceof Response) return form

  const alt = readImageAlt(form)
  if (alt instanceof Response) return alt
  const photo = await readImage(form)
  if (photo instanceof Response) return photo

  await db.prepare(`
    INSERT INTO site_images (slot, alt, image_type, image_bytes, image_version)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(slot) DO UPDATE SET
      alt = excluded.alt,
      image_type = excluded.image_type,
      image_bytes = excluded.image_bytes,
      image_version = excluded.image_version
  `).bind(slot, alt, photo.type, photo.bytes, photo.version).run()

  return json({ slot, ...toPublicSiteImage({ slot, alt, imageVersion: photo.version }) })
}

export async function onRequest(context) {
  const { request, env, params } = context
  if (request.method !== 'PUT' && request.method !== 'DELETE') return methodNotAllowed('PUT, DELETE')

  const denied = await requireAdmin(context)
  if (denied) return denied

  const { slot } = params
  if (!isSiteImageSlot(slot)) return apiError('Área de foto não encontrada.', 404)
  if (!env.DB) return catalogUnavailable()

  try {
    if (request.method === 'PUT') return await saveSiteImage(env.DB, slot, request)
    await env.DB.prepare('DELETE FROM site_images WHERE slot = ?').bind(slot).run()
    return noContent()
  } catch (error) {
    console.error('Falha ao alterar a foto do site no D1.', error)
    return catalogUnavailable()
  }
}
