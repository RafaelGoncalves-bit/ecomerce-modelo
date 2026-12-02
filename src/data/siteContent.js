import { useEffect, useState } from 'react'
import { defaultSiteContent } from '../../shared/siteContent.js'
import { withStoreParam } from './storefront.js'

const siteSections = Object.keys(defaultSiteContent)

function readSiteContent(content) {
  return Object.fromEntries(Object.entries(defaultSiteContent).map(([section, defaults]) => [
    section,
    Object.fromEntries(Object.entries(defaults).map(([field, fallback]) => {
      const value = content?.[section]?.[field]
      return [field, typeof value === 'string' ? value : fallback]
    })),
  ]))
}

export function useSiteContent(isPreview, storeSlug) {
  const [published, setPublished] = useState(defaultSiteContent)
  const [draft, setDraft] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadContent() {
      try {
        const response = await fetch(withStoreParam('/api/site-content', storeSlug), { signal: controller.signal })
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return

        const { content } = await response.json()
        if (content && !controller.signal.aborted) setPublished(readSiteContent(content))
      } catch {
        // The published storefront can still render its default content.
      }
    }

    loadContent()
    return () => controller.abort()
  }, [storeSlug])

  useEffect(() => {
    if (!isPreview) return

    function receivePreviewMessage(event) {
      if (event.source !== window.parent || event.origin !== window.location.origin) return

      const { type, content, section } = event.data ?? {}
      if (type === 'site-preview:content' && content && typeof content === 'object') {
        setDraft(readSiteContent(content))
      }

      if (type === 'site-preview:focus' && siteSections.includes(section)) {
        document.querySelector(`[data-site-section="${section}"]`)?.scrollIntoView({ behavior: 'instant' })
      }
    }

    window.addEventListener('message', receivePreviewMessage)
    window.parent.postMessage({ type: 'site-preview:ready' }, window.location.origin)
    return () => window.removeEventListener('message', receivePreviewMessage)
  }, [isPreview])

  return (isPreview && draft) || published
}
