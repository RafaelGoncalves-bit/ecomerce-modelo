import { useEffect, useState } from 'react'
import { imageAccept, optimizeImage, requestAdmin } from '../../data/adminApi.js'
import AdminDialog from './AdminDialog.jsx'

const maxPriceInCents = 99_999_999
const inputClass = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 py-2 text-base font-medium text-title-primary placeholder:text-subtitle-primary/70'
const priceFormat = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function parsePriceInCents(value) {
  const price = value.trim()
  const parts = price.match(/^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/)
    ?? price.match(/^(\d+)\.(\d{1,2})$/)
  if (!parts) return null

  const [, whole, fraction = ''] = parts
  const cents = Number(whole.replaceAll('.', '')) * 100 + Number(fraction.padEnd(2, '0'))
  return cents > 0 && cents <= maxPriceInCents ? cents : null
}

function Field({ label, children, className = '' }) {
  return (
    <label className={`grid min-w-0 gap-1.5 text-sm font-bold ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function EditorForm({ product, onBusy, onCancel, onSave, onSessionExpired }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [imagePreview, setImagePreview] = useState('')
  const preview = imagePreview || product?.image

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
  }, [imagePreview])

  function selectImage(event) {
    const file = event.currentTarget.files[0]
    setImagePreview(file && imageAccept.split(',').includes(file.type) ? URL.createObjectURL(file) : '')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    const cents = parsePriceInCents(values.get('price'))

    if (cents === null) {
      setError('Informe um preço entre R$ 0,01 e R$ 999.999,99.')
      form.elements.price.focus()
      return
    }

    setError('')
    setPending(true)
    onBusy(true)
    try {
      const body = new FormData()
      for (const field of ['name', 'category', 'description', 'alt']) {
        body.set(field, values.get(field).trim())
      }
      body.set('priceInCents', String(cents))
      const upload = values.get('image')
      if (upload.size || !product) {
        const image = await optimizeImage(upload)
        body.set('image', image, image.type === 'image/webp' ? 'produto.webp' : upload.name)
      }

      const url = product ? `/api/admin/products/${encodeURIComponent(product.id)}` : '/api/admin/products'
      const result = await requestAdmin(url, { method: product ? 'PUT' : 'POST', body })
      onSave(result.product, Boolean(product))
    } catch (error) {
      if (error.status === 401) onSessionExpired()
      else setError(error.message)
    } finally {
      setPending(false)
      onBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={pending}>
      <fieldset className="grid min-w-0 gap-4 disabled:opacity-70" disabled={pending}>
        <Field label="Nome do produto">
          <input className={inputClass} name="name" defaultValue={product?.name} data-initial-focus minLength={2} maxLength={100} required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoria">
            <input className={inputClass} name="category" defaultValue={product?.category} placeholder="Ex. Decoração" minLength={2} maxLength={60} required />
          </Field>
          <Field label="Preço em reais">
            <input className={inputClass} name="price" defaultValue={product ? priceFormat.format(product.price) : ''} inputMode="decimal" placeholder="149,90" maxLength={16} required />
          </Field>
        </div>
        <Field label="Descrição">
          <textarea className={`${inputClass} min-h-24 resize-y`} name="description" defaultValue={product?.description} rows={3} maxLength={500} required />
        </Field>
        <div className="grid items-start gap-3 rounded-2xl border border-line p-3 sm:grid-cols-[5rem_minmax(0,1fr)]">
          {preview ? (
            <img src={preview} alt="" className="size-20 rounded-xl bg-surface object-cover" />
          ) : (
            <div className="grid size-20 place-items-center rounded-xl bg-surface px-1 text-center text-xs font-semibold text-subtitle-primary">Sem foto</div>
          )}
          <div className="min-w-0">
            <Field label="Foto do produto">
              <input
                className="min-h-11 w-full min-w-0 rounded-xl border border-line px-2 py-1.5 text-sm font-medium file:me-2 file:rounded-full file:bg-surface file:px-3 file:py-1.5 file:font-bold"
                name="image"
                type="file"
                accept={imageAccept}
                onChange={selectImage}
                aria-describedby="product-image-help"
                required={!product}
              />
            </Field>
            <p id="product-image-help" className="mt-1 text-xs leading-relaxed text-subtitle-primary">
              {product ? 'Escolha um arquivo para substituir a foto atual.' : 'JPEG, PNG ou WebP. Otimizamos a foto antes de publicar.'}
            </p>
          </div>
        </div>
        <Field label="Texto alternativo da foto">
          <input className={inputClass} name="alt" defaultValue={product?.alt} placeholder="Ex. Vaso redondo de cerâmica branca" minLength={2} maxLength={150} required />
        </Field>
        <div className="mt-2 flex flex-wrap items-center justify-end gap-3">
          <button type="button" className="min-h-11 rounded-full border border-line px-4 text-sm font-bold hover:border-primary hover:text-primary" onClick={onCancel}>Cancelar</button>
          <button type="submit" className="button-primary disabled:opacity-60">{pending ? 'Salvando…' : product ? 'Salvar alterações' : 'Publicar produto'}</button>
        </div>
      </fieldset>
      {error && <p role="alert" className="mt-4 rounded-xl bg-primary/10 px-4 py-3 text-sm font-semibold text-primary">{error}</p>}
    </form>
  )
}

export default function ProductEditor({ editor, onDismiss, onSave, onSessionExpired }) {
  const [busy, setBusy] = useState(false)

  function dismiss() {
    if (!busy) onDismiss()
  }

  return (
    <AdminDialog open={Boolean(editor)} title={editor?.product ? 'Editar produto' : 'Novo produto'} onDismiss={dismiss}>
      {editor && (
        <EditorForm
          key={editor.product?.id ?? 'new'}
          product={editor.product}
          onBusy={setBusy}
          onCancel={dismiss}
          onSave={onSave}
          onSessionExpired={onSessionExpired}
        />
      )}
    </AdminDialog>
  )
}
