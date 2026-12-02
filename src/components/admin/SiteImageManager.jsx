import { useEffect, useId, useRef, useState } from 'react'
import { imageAccept, optimizeImage, requestAdmin } from '../../data/adminApi.js'
import { siteImageSlots } from '../../data/siteImages.js'
import AdminDialog from './AdminDialog.jsx'

const secondaryButtonClass = 'inline-flex min-h-11 items-center justify-center rounded-full border border-line px-4 text-sm font-bold text-title-primary hover:border-primary hover:text-primary disabled:opacity-55'
const fieldClass = 'min-h-11 w-full rounded-xl border border-line bg-paper px-3 py-2 text-base font-medium text-title-primary'

function SiteImageEditor({ slot, details, photo, onChange, onSessionExpired }) {
  const current = photo ?? details.defaults
  const photoId = useId()
  const fileInput = useRef(null)
  const [alt, setAlt] = useState(current.alt)
  const [selection, setSelection] = useState(null)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmRestore, setConfirmRestore] = useState(false)
  const previewImage = selection?.url

  useEffect(() => () => {
    if (previewImage) URL.revokeObjectURL(previewImage)
  }, [previewImage])

  function handleSelect(event) {
    const file = event.target.files[0]
    setSelection(file ? { file, url: URL.createObjectURL(file) } : null)
    setError('')
    setNotice('')
  }

  function completed(nextPhoto, message) {
    onChange(slot, nextPhoto)
    setAlt(nextPhoto?.alt ?? details.defaults.alt)
    setSelection(null)
    if (fileInput.current) fileInput.current.value = ''
    setNotice(message)
  }

  function showError(error) {
    if (error.status === 401) onSessionExpired?.()
    setError(error.message)
  }

  async function saveImage(event) {
    event.preventDefault()
    if (!selection || pending) return

    setError('')
    setNotice('')
    setPending('save')
    try {
      const image = await optimizeImage(selection.file, details.maxDimension)
      const form = new FormData()
      form.set('image', image, image.type === 'image/webp' ? 'foto.webp' : selection.file.name)
      form.set('alt', alt.trim())
      const { image: imageUrl, alt: nextAlt } = await requestAdmin(`/api/admin/site-images/${slot}`, {
        method: 'PUT',
        body: form,
      })
      completed({ image: imageUrl, alt: nextAlt }, 'Foto publicada na loja.')
    } catch (error) {
      showError(error)
    } finally {
      setPending('')
    }
  }

  async function restoreImage() {
    setConfirmRestore(false)
    setError('')
    setNotice('')
    setPending('restore')
    try {
      await requestAdmin(`/api/admin/site-images/${slot}`, { method: 'DELETE' })
      completed(null, 'Foto padrão restaurada.')
    } catch (error) {
      showError(error)
    } finally {
      setPending('')
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-paper" aria-labelledby={photoId}>
      <div className="relative aspect-16/10 overflow-hidden bg-surface">
        <img className="size-full object-cover" src={previewImage ?? current.image} alt="" />
        <span className="absolute start-3 top-3 rounded-full bg-paper px-3 py-1.5 text-xs font-extrabold text-title-primary">
          {selection ? 'Prévia da nova foto' : photo ? 'Foto personalizada' : 'Foto padrão'}
        </span>
      </div>
      <div className="p-5 sm:p-6">
        <h2 id={photoId} className="text-xl font-extrabold tracking-tight">{details.title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-subtitle-primary">{details.description}</p>
        <form className="mt-5" onSubmit={saveImage} aria-busy={Boolean(pending)}>
          <fieldset className="grid min-w-0 gap-4" disabled={Boolean(pending)}>
            <label className="grid min-w-0 gap-1.5 text-sm font-bold">
              <span>Nova imagem</span>
              <input
                className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-2 py-1.5 text-sm file:me-2 file:rounded-full file:bg-surface file:px-3 file:py-1.5 file:font-bold"
                ref={fileInput}
                type="file"
                accept={imageAccept}
                onChange={handleSelect}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-bold">
              <span>Texto alternativo da foto</span>
              <input
                className={fieldClass}
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
                required
                minLength={2}
                maxLength={150}
              />
            </label>
            <div className="flex flex-wrap gap-2.5">
              <button className="button-primary disabled:opacity-55" type="submit" disabled={!selection}>
                {pending === 'save' ? 'Salvando…' : 'Salvar foto'}
              </button>
              {photo && (
                <button className={secondaryButtonClass} type="button" onClick={() => setConfirmRestore(true)}>
                  {pending === 'restore' ? 'Restaurando…' : 'Restaurar padrão'}
                </button>
              )}
            </div>
          </fieldset>
        </form>
        {error && <p role="alert" className="mt-3 text-sm font-bold text-primary">{error}</p>}
        <p role="status" className={notice ? 'mt-3 text-sm font-bold text-title-primary' : 'sr-only'}>{notice}</p>
      </div>
      <AdminDialog title="Restaurar a foto padrão?" open={confirmRestore} onDismiss={() => setConfirmRestore(false)}>
        <p className="text-sm text-subtitle-primary">A imagem original do modelo voltará a aparecer na loja.</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button className={secondaryButtonClass} type="button" data-initial-focus onClick={() => setConfirmRestore(false)}>Cancelar</button>
          <button className="button-primary" type="button" onClick={restoreImage}>Restaurar foto</button>
        </div>
      </AdminDialog>
    </article>
  )
}

export default function SiteImageManager({ onSessionExpired }) {
  const [images, setImages] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    requestAdmin('/api/admin/site-images', { signal: controller.signal })
      .then(({ images }) => { if (!controller.signal.aborted) setImages(images) })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.status === 401) onSessionExpired?.()
        else setError(error.message)
      })

    return () => controller.abort()
  }, [attempt, onSessionExpired])

  function changePhoto(slot, photo) {
    setImages((current) => ({ ...current, [slot]: photo }))
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-line bg-paper p-5">
        <p role="alert" className="text-subtitle-primary">{error}</p>
        <button className="button-primary mt-4" type="button" onClick={() => {
          setError('')
          setAttempt((current) => current + 1)
        }}>Tentar novamente</button>
      </div>
    )
  }

  if (!images) return <p role="status" className="text-sm text-subtitle-primary">Carregando fotos…</p>

  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      {Object.entries(siteImageSlots).map(([slot, details]) => (
        <SiteImageEditor
          key={slot}
          slot={slot}
          details={details}
          photo={images[slot]}
          onChange={changePhoto}
          onSessionExpired={onSessionExpired}
        />
      ))}
    </div>
  )
}
