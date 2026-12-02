import { useCallback, useEffect, useState } from 'react'

const modeClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-xs font-extrabold text-subtitle-primary hover:text-title-primary aria-pressed:bg-paper aria-pressed:text-title-primary aria-pressed:shadow-xs'

function DeviceIcon({ mobile }) {
  return <span aria-hidden="true" className={mobile ? 'h-4 w-2.5 shrink-0 rounded-xs border border-current' : 'h-3 w-4 shrink-0 rounded-xs border border-current'} />
}

export default function SiteEditorPreview({ frameRef, content, theme, previewPath = '/preview/loja', onSectionClick }) {
  const [mobile, setMobile] = useState(() => window.innerWidth < 768)

  const syncFrame = useCallback(() => {
    const frame = frameRef.current?.contentWindow
    if (!frame) return
    frame.postMessage({ type: 'site-preview:content', content }, window.location.origin)
    frame.postMessage({ type: 'site-preview:theme', theme }, window.location.origin)
  }, [content, frameRef, theme])

  useEffect(() => {
    function handlePreviewMessage(event) {
      const frame = frameRef.current?.contentWindow
      if (!frame || event.origin !== window.location.origin || event.source !== frame) return

      if (event.data?.type === 'site-preview:ready') {
        syncFrame()
      }

      if (event.data?.type === 'site-preview:section') onSectionClick(event.data.section)
    }

    window.addEventListener('message', handlePreviewMessage)
    syncFrame()

    return () => window.removeEventListener('message', handlePreviewMessage)
  }, [frameRef, onSectionClick, syncFrame])

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-paper" aria-label="Prévia visual da loja">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
        <h2 className="font-extrabold">Prévia da loja</h2>
        <div className="flex gap-1 rounded-xl bg-surface p-1" role="group" aria-label="Largura da prévia">
          <button type="button" className={modeClass} aria-pressed={!mobile} onClick={() => setMobile(false)}>
            <DeviceIcon /> Desktop
          </button>
          <button type="button" className={modeClass} aria-pressed={mobile} onClick={() => setMobile(true)}>
            <DeviceIcon mobile /> Celular
          </button>
        </div>
      </header>
      <div className="max-w-full overflow-x-auto bg-surface/75 p-2 sm:p-3">
        <div className={`mx-auto overflow-hidden rounded-xl border border-line bg-paper shadow-sm ${mobile ? 'w-full max-w-[390px]' : 'w-full min-w-[768px]'}`}>
          <iframe
            ref={frameRef}
            src={previewPath}
            title="Prévia da loja"
            className="block h-[clamp(28rem,68vh,52rem)] w-full border-0 bg-paper"
            sandbox="allow-scripts allow-same-origin"
            onLoad={syncFrame}
          />
        </div>
      </div>
    </section>
  )
}
