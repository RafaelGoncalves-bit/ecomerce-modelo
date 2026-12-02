import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { defaultSiteContent, normalizeSiteContent, siteContentFields } from '../../../shared/siteContent.js'
import { defaultStoreTheme, storeThemePresets, validateStoreTheme } from '../../../shared/storeDomain.js'
import { requestAdmin } from '../../data/adminApi.js'
import AdminDialog from './AdminDialog.jsx'
import SiteEditorPreview from './SiteEditorPreview.jsx'

const endpoint = '/api/admin/site-content'
const sections = {
  brand: 'Marca',
  hero: 'Abertura',
  catalog: 'Vitrine',
  about: 'Sobre',
  footer: 'Rodapé',
}
const sectionKeys = Object.keys(sections)
const fieldClass = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 py-2 text-base font-medium text-title-primary disabled:opacity-65'
const secondaryButtonClass = 'inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-paper px-4 py-2 text-center text-sm font-extrabold hover:border-primary hover:text-primary disabled:opacity-55'
const themeFields = [
  { key: 'primary', label: 'Cor principal (botões)' },
  { key: 'secondary', label: 'Cor escura (rodapé e títulos)' },
  { key: 'paper', label: 'Fundo principal' },
  { key: 'surface', label: 'Superfície (destaques)' },
]

function hasDraftShape(content) {
  return sectionKeys.every((section) => siteContentFields[section].every(
    ({ name }) => typeof content?.[section]?.[name] === 'string',
  ))
}

function readDraft(draftKey, version, fallbackTheme) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(draftKey))
    if (stored?.version === version && hasDraftShape(stored.content)) {
      const themeCheck = validateStoreTheme(stored.theme ?? fallbackTheme)
      return { content: stored.content, theme: themeCheck.theme ?? fallbackTheme }
    }
  } catch {
    return null
  }

  return null
}

function cacheDraft(draftKey, draft, theme, version) {
  try {
    if (draft) sessionStorage.setItem(draftKey, JSON.stringify({ content: draft, theme, version }))
    else sessionStorage.removeItem(draftKey)
  } catch {
    // Editing remains available in the current page if browser storage is blocked.
  }
}

function hasChanges(published, draft, theme) {
  const contentChanged = sectionKeys.some((section) => siteContentFields[section].some(
    ({ name }) => published.content[section][name] !== draft[section][name],
  ))
  return contentChanged || Object.keys(defaultStoreTheme).some((key) => published.theme[key] !== theme[key])
}

function ColorField({ id, label, value, disabled, onChange }) {
  return (
    <label htmlFor={id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper p-3 text-sm font-bold">
      <span className="grid gap-0.5">
        <span>{label}</span>
        <span className="text-xs font-medium uppercase text-subtitle-primary">{value}</span>
      </span>
      <input
        id={id}
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="h-10 w-14 cursor-pointer rounded-lg border border-line bg-paper p-0.5"
      />
    </label>
  )
}

function ContentFields({ id, section, values, disabled, onChange }) {
  return (
    <fieldset className="grid min-w-0 gap-4 p-4 sm:p-5" disabled={disabled} aria-label={sections[section]}>
      {siteContentFields[section].map(({ name, label, maxLength, multiline, optional, type }) => {
        const input = {
          id: `${id}-${section}-${name}`,
          name,
          value: values[name],
          maxLength,
          required: !optional,
          onChange: (event) => onChange(name, event.target.value),
        }

        return (
          <div key={name} className="grid min-w-0 gap-1.5 text-sm font-bold">
            <label htmlFor={input.id}>{label} {optional && <span className="font-medium text-subtitle-primary">(opcional)</span>}</label>
            {multiline ? (
              <textarea {...input} rows={3} className={`${fieldClass} resize-y`} />
            ) : (
              <input {...input} type={type ?? 'text'} className={fieldClass} />
            )}
          </div>
        )
      })}
    </fieldset>
  )
}

export default function SiteEditor({ activeStore, onStoreUpdated, onSessionExpired }) {
  const draftKey = `store:${activeStore.id}:site-editor:draft`
  const previewPath = `/loja/${activeStore.slug}/preview/loja`
  const [published, setPublished] = useState(null)
  const [draft, setDraft] = useState(defaultSiteContent)
  const [draftTheme, setDraftTheme] = useState(activeStore.theme ?? defaultStoreTheme)
  const [loadError, setLoadError] = useState('')
  const [publishError, setPublishError] = useState(null)
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [revision, setRevision] = useState(0)
  const [confirmation, setConfirmation] = useState(null)
  const [section, setSection] = useState('hero')
  const frameRef = useRef(null)
  const id = useId()
  const dirty = Boolean(published && hasChanges(published, draft, draftTheme))

  useEffect(() => {
    const controller = new AbortController()

    requestAdmin(endpoint, { signal: controller.signal }).then(({ content, version, theme }) => {
      if (controller.signal.aborted) return

      const saved = content ?? defaultSiteContent
      const savedTheme = validateStoreTheme(theme ?? defaultStoreTheme).theme ?? defaultStoreTheme
      const restored = readDraft(draftKey, version, savedTheme)
      setPublished({ content: saved, version, theme: savedTheme })
      setDraft(restored?.content ?? saved)
      setDraftTheme(restored?.theme ?? savedTheme)
      setLoadError('')
    }).catch((error) => {
      if (controller.signal.aborted) return
      if (error.status === 401 && onSessionExpired) onSessionExpired()
      else setLoadError(error.message)
    })

    return () => controller.abort()
  }, [draftKey, onSessionExpired, revision])

  useEffect(() => {
    if (published) cacheDraft(draftKey, dirty ? draft : null, dirty ? draftTheme : null, published.version)
  }, [dirty, draft, draftKey, draftTheme, published])

  const selectFromPreview = useCallback((nextSection) => {
    if (sectionKeys.includes(nextSection)) setSection(nextSection)
  }, [])

  function selectSection(nextSection) {
    setSection(nextSection)
    frameRef.current?.contentWindow?.postMessage({ type: 'site-preview:focus', section: nextSection }, window.location.origin)
  }

  function navigateTabs(event) {
    const position = sectionKeys.indexOf(section)
    const options = {
      ArrowLeft: sectionKeys.at(position - 1),
      ArrowRight: sectionKeys[(position + 1) % sectionKeys.length],
      Home: sectionKeys[0],
      End: sectionKeys.at(-1),
    }
    const next = options[event.key]
    if (!next) return

    event.preventDefault()
    selectSection(next)
    document.getElementById(`${id}-tab-${next}`)?.focus()
  }

  function editField(name, value) {
    setNotice('')
    setPublishError((previous) => previous?.status === 409 ? previous : null)
    setDraft((previous) => ({
      ...previous,
      [section]: { ...previous[section], [name]: value },
    }))
  }

  function editTheme(changes) {
    setNotice('')
    setPublishError((previous) => previous?.status === 409 ? previous : null)
    setDraftTheme((previous) => ({ ...previous, ...changes }))
  }

  function requestLatest() {
    setPublished(null)
    setPublishError(null)
    setNotice('')
    cacheDraft(draftKey, null)
    retryLoad()
  }

  function retryLoad() {
    setLoadError('')
    setRevision((previous) => previous + 1)
  }

  function confirmDiscard() {
    const loadLatest = confirmation === 'reload'
    setConfirmation(null)

    if (loadLatest) {
      requestLatest()
      return
    }

    setDraft(published.content)
    setDraftTheme(published.theme)
    setPublishError(null)
    setNotice('Rascunho descartado.')
  }

  async function publish() {
    if (!published || pending || !dirty || publishError?.status === 409) return

    setNotice('')
    const validation = normalizeSiteContent(draft)
    if (validation.error) {
      setPublishError({ message: validation.error, status: 400 })
      if (validation.section && validation.field) {
        selectSection(validation.section)
        requestAnimationFrame(() => document.getElementById(`${id}-${validation.section}-${validation.field}`)?.focus())
      }
      return
    }

    const themeCheck = validateStoreTheme(draftTheme)
    if (themeCheck.error) {
      setPublishError({ message: themeCheck.error, status: 400 })
      return
    }

    setPublishError(null)
    setPending(true)
    try {
      const result = await requestAdmin(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: validation.content, version: published.version, theme: themeCheck.theme }),
      })
      setPublished(result)
      setDraft(result.content)
      setDraftTheme(result.theme)
      onStoreUpdated?.({ ...activeStore, theme: result.theme })
      setNotice('Alterações publicadas na loja.')
    } catch (error) {
      if (error.status === 401 && onSessionExpired) onSessionExpired()
      else setPublishError({ message: error.message, status: error.status })
    } finally {
      setPending(false)
    }
  }

  const stale = publishError?.status === 409

  return (
    <section className="min-w-0" aria-labelledby={`${id}-title`}>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4 sm:mb-7">
        <div>
          <h1 id={`${id}-title`} className="text-3xl font-extrabold tracking-tight sm:text-4xl">Editor da loja</h1>
          <p className="mt-2 max-w-lg text-sm text-subtitle-primary">Selecione uma seção no menu ou na prévia para editar.</p>
        </div>
        {published && (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {dirty && <span className="me-1 text-xs font-extrabold text-title-secondary">Rascunho</span>}
            <button type="button" className={secondaryButtonClass} disabled={!dirty || pending || stale} onClick={() => setConfirmation('discard')}>
              Descartar rascunho
            </button>
            <button type="button" className="button-primary disabled:opacity-55" disabled={!dirty || pending || stale} onClick={publish}>
              {pending ? 'Publicando…' : 'Publicar alterações'}
            </button>
          </div>
        )}
      </header>

      <p role="status" className={notice ? 'mb-4 rounded-xl border border-line bg-paper px-4 py-3 text-sm font-bold text-title-primary' : 'sr-only'}>{notice}</p>
      {(loadError || publishError) && (
        <div className="mb-4 rounded-xl border border-primary/20 bg-paper px-4 py-3">
          <p role="alert" className="text-sm font-bold text-primary">{loadError || publishError.message}</p>
          {loadError && <button type="button" className={`mt-3 ${secondaryButtonClass}`} onClick={retryLoad}>Tentar novamente</button>}
          {stale && (
            <button type="button" className={`mt-3 ${secondaryButtonClass}`} onClick={() => setConfirmation('reload')}>
              Carregar versão publicada
            </button>
          )}
        </div>
      )}

      {!published && !loadError && <p role="status" className="text-sm text-subtitle-primary">Carregando o conteúdo da loja…</p>}

      {published && (
        <div className="grid min-w-0 items-start gap-4 min-[1360px]:grid-cols-[18rem_minmax(0,1fr)] min-[1536px]:grid-cols-[20rem_minmax(0,1fr)]" aria-busy={pending}>
          <div className="grid min-w-0 gap-4">
            <div className="min-w-0 overflow-hidden rounded-2xl border border-line bg-paper">
              <div className="flex flex-wrap gap-1 border-b border-line p-3" role="tablist" aria-label="Seções da loja" onKeyDown={navigateTabs}>
                {sectionKeys.map((key) => (
                  <button
                    key={key}
                    id={`${id}-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={section === key}
                    aria-controls={`${id}-fields`}
                    tabIndex={section === key ? 0 : -1}
                    className="min-h-10 rounded-lg px-3 text-xs font-extrabold text-subtitle-primary hover:bg-surface aria-selected:bg-secondary aria-selected:text-on-secondary"
                    onClick={() => selectSection(key)}
                  >
                    {sections[key]}
                  </button>
                ))}
              </div>
              <div id={`${id}-fields`} role="tabpanel" aria-labelledby={`${id}-tab-${section}`}>
                <ContentFields id={id} section={section} values={draft[section]} disabled={pending} onChange={editField} />
              </div>
              <fieldset className="grid gap-3 border-t border-line p-4 sm:p-5" disabled={pending}>
                <legend className="px-1 text-sm font-extrabold">Cores da loja</legend>
                <p className="text-xs leading-relaxed text-subtitle-primary">
                  As cores aparecem na prévia agora e só serão publicadas quando você confirmar.
                </p>
                <div className="flex flex-wrap gap-2">
                  {storeThemePresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={Object.keys(defaultStoreTheme).every((key) => draftTheme[key] === preset.theme[key])}
                      onClick={() => editTheme(preset.theme)}
                      className="min-h-9 rounded-full border border-line bg-surface/60 px-3 text-xs font-extrabold text-title-primary hover:border-secondary aria-pressed:border-primary aria-pressed:text-primary"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {themeFields.map(({ key, label }) => (
                    <ColorField
                      key={key}
                      id={`${id}-theme-${key}`}
                      label={label}
                      value={draftTheme[key]}
                      disabled={pending}
                      onChange={(value) => editTheme({ [key]: value })}
                    />
                  ))}
                </div>
              </fieldset>
            </div>
          </div>
          <SiteEditorPreview
            frameRef={frameRef}
            content={draft}
            theme={draftTheme}
            previewPath={previewPath}
            onSectionClick={selectFromPreview}
          />
        </div>
      )}

      <AdminDialog
        open={Boolean(confirmation)}
        title={confirmation === 'reload' ? 'Carregar a versão publicada?' : 'Descartar o rascunho?'}
        onDismiss={() => setConfirmation(null)}
      >
        <p className="text-sm text-subtitle-primary">O editor voltará a exibir o conteúdo atualmente publicado na loja.</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <button className={secondaryButtonClass} type="button" data-initial-focus onClick={() => setConfirmation(null)}>Cancelar</button>
          <button className="button-primary" type="button" onClick={confirmDiscard}>
            {confirmation === 'reload' ? 'Descartar e carregar' : 'Descartar alterações'}
          </button>
        </div>
      </AdminDialog>
    </section>
  )
}
