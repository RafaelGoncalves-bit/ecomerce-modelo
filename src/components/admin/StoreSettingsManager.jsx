import { useState } from 'react'
import {
  normalizeSlug,
  validateSlug,
  validateWhatsAppNumber,
} from '../../../shared/storeDomain.js'
import { requestAdmin } from '../../data/adminApi.js'

const fieldClass = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 py-2 text-base font-medium text-title-primary disabled:opacity-65'

export default function StoreSettingsManager({ activeStore, onStoreUpdated, onSessionExpired }) {
  const [name, setName] = useState(activeStore.name || '')
  const [slug, setSlug] = useState(activeStore.slug || '')
  const [whatsappNumber, setWhatsappNumber] = useState(activeStore.whatsappNumber || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const previewSlug = normalizeSlug(slug) || activeStore.slug
  const previewUrl = activeStore.platformDomain
    ? `https://${previewSlug}.${activeStore.platformDomain}`
    : `/loja/${previewSlug}`

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    const slugCheck = validateSlug(slug)
    if (slugCheck.error) {
      setError(slugCheck.error)
      return
    }
    const whatsappCheck = validateWhatsAppNumber(whatsappNumber)
    if (whatsappCheck.error) {
      setError(whatsappCheck.error)
      return
    }

    setSaving(true)
    try {
      const result = await requestAdmin('/api/admin/store/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          slug: slugCheck.slug,
          whatsappNumber: whatsappCheck.whatsappNumber,
        }),
      })
      onStoreUpdated(result.store)
      setName(result.store.name)
      setSlug(result.store.slug)
      setWhatsappNumber(result.store.whatsappNumber || '')
      setNotice('Configurações da loja atualizadas.')
    } catch (err) {
      if (err.status === 401) onSessionExpired?.()
      else setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="store-settings-title" className="grid gap-6">
      <header>
        <h1 id="store-settings-title" className="text-4xl font-extrabold tracking-tighter sm:text-5xl">
          Configurações da loja
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-subtitle-primary sm:text-base">
          Atualize o nome, o endereço na plataforma e o WhatsApp de pedidos desta loja.
        </p>
      </header>

      <p role="status" className={notice ? 'rounded-xl border border-line bg-paper px-4 py-3 text-sm font-bold text-title-primary' : 'sr-only'}>
        {notice}
      </p>
      {error && (
        <p role="alert" className="rounded-xl border border-primary/20 bg-paper px-4 py-3 text-sm font-bold text-primary">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="grid gap-6" aria-busy={saving}>
        <div className="grid gap-4 rounded-3xl border border-line bg-paper p-5 sm:p-6">
          <h2 className="text-lg font-extrabold tracking-tight">Identificação e pedidos</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-bold">
              <span>Nome da loja</span>
              <input
                className={fieldClass}
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={2}
                maxLength={60}
                disabled={saving}
                required
              />
            </label>
            <label className="grid gap-1.5 text-sm font-bold">
              <span>Endereço na plataforma (slug)</span>
              <input
                className={fieldClass}
                value={slug}
                onChange={(event) => setSlug(event.target.value.toLowerCase())}
                minLength={2}
                maxLength={48}
                disabled={saving}
                required
              />
              <span className="text-xs font-medium text-subtitle-primary">
                Prévia: <strong className="break-all">{previewUrl}</strong>
              </span>
            </label>
          </div>
          <label className="grid gap-1.5 text-sm font-bold sm:max-w-md">
            <span>WhatsApp para receber pedidos (opcional)</span>
            <input
              className={fieldClass}
              value={whatsappNumber}
              onChange={(event) => setWhatsappNumber(event.target.value)}
              placeholder="5511999999999"
              inputMode="numeric"
              maxLength={20}
              disabled={saving}
            />
            <span className="text-xs font-medium text-subtitle-primary">
              Informe DDI + DDD + número usando apenas dígitos (ex.: 5511999999999).
            </span>
          </label>
        </div>

        <div>
          <button type="submit" className="button-primary disabled:opacity-60" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar configurações'}
          </button>
        </div>
      </form>
    </section>
  )
}
