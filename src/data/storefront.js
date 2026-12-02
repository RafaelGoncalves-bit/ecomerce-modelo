import { useEffect, useState } from 'react'
import { defaultStoreTheme } from '../../shared/storeDomain.js'

export function withStoreParam(url, storeSlug) {
  if (!storeSlug) return url
  const separator = url.includes('?') ? '&' : '?'
  return `${url}${separator}store=${encodeURIComponent(storeSlug)}`
}

const defaultStoreState = {
  id: 'default-morada',
  slug: 'morada',
  name: 'Morada',
  domainMode: 'platform',
  customDomain: null,
  whatsappNumber: '',
  theme: defaultStoreTheme,
  isDefault: true,
}

export function useStorefront(storeSlug) {
  const [state, setState] = useState({ store: null, isPlatformRoot: false, status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    async function loadStore() {
      try {
        const response = await fetch(withStoreParam('/api/store', storeSlug), { signal: controller.signal })
        const isJson = response.headers.get('content-type')?.includes('application/json')

        if (import.meta.env.DEV && !isJson && (response.ok || response.status === 404)) {
          if (!controller.signal.aborted) {
            setState({ store: defaultStoreState, isPlatformRoot: !storeSlug, status: 'ready' })
          }
          return
        }

        if (response.status === 404) {
          if (!controller.signal.aborted) setState({ store: null, isPlatformRoot: false, status: 'not_found' })
          return
        }

        if (!response.ok || !isJson) {
          throw new Error('Loja indisponível')
        }

        const data = await response.json()
        if (!controller.signal.aborted) {
          setState({
            store: data.store ?? defaultStoreState,
            isPlatformRoot: Boolean(data.isPlatformRoot) && !storeSlug,
            status: 'ready',
          })
        }
      } catch {
        if (!controller.signal.aborted) {
          setState({ store: defaultStoreState, isPlatformRoot: !storeSlug, status: 'error' })
        }
      }
    }

    loadStore()
    return () => controller.abort()
  }, [storeSlug])

  return state
}

export function usePlatformStores() {
  const [state, setState] = useState({ stores: [], status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    async function loadStores() {
      try {
        const response = await fetch('/api/stores', { signal: controller.signal })
        const isJson = response.headers.get('content-type')?.includes('application/json')

        if (import.meta.env.DEV && !isJson && (response.ok || response.status === 404)) {
          if (!controller.signal.aborted) {
            setState({
              stores: [{
                id: defaultStoreState.id,
                slug: defaultStoreState.slug,
                name: defaultStoreState.name,
                domainMode: 'platform',
                customDomain: null,
                isDefault: true,
                urls: {
                  platformPathUrl: '/loja/morada',
                  platformSubdomainUrl: null,
                  primaryUrl: '/loja/morada',
                },
              }],
              status: 'ready',
            })
          }
          return
        }

        if (!response.ok || !isJson) throw new Error('Lojas indisponíveis')
        const data = await response.json()
        if (!controller.signal.aborted) {
          setState({ stores: Array.isArray(data.stores) ? data.stores : [], status: 'ready' })
        }
      } catch {
        if (!controller.signal.aborted) {
          setState({ stores: [], status: 'error' })
        }
      }
    }

    loadStores()
    return () => controller.abort()
  }, [])

  return state
}

function parseHex(hex) {
  const clean = hex.replace('#', '')
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ]
}

function toHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`
}

function mixColors(hexA, hexB, weightB) {
  const [r1, g1, b1] = parseHex(hexA)
  const [r2, g2, b2] = parseHex(hexB)
  const w1 = 1 - weightB
  return toHex([r1 * w1 + r2 * weightB, g1 * w1 + g2 * weightB, b1 * w1 + b2 * weightB])
}

function relativeLuminance(hex) {
  const channels = parseHex(hex).map((c) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

export function applyStoreTheme(theme) {
  const root = document.documentElement
  const palette = theme ?? defaultStoreTheme
  const onPrimary = relativeLuminance(palette.primary) > 0.45 ? '#1f1d18' : '#fffdf8'
  const onSecondary = relativeLuminance(palette.secondary) > 0.45 ? '#1f1d18' : '#faf8f3'
  const primaryHover = mixColors(palette.primary, '#000000', 0.2)
  const line = mixColors(palette.surface, palette.secondary, 0.14)
  const subtitlePrimary = mixColors(palette.secondary, palette.paper, 0.28)
  const subtitleSecondary = mixColors(onSecondary, palette.secondary, 0.22)

  const entries = {
    '--color-primary': palette.primary,
    '--color-primary-hover': primaryHover,
    '--color-secondary': palette.secondary,
    '--color-on-primary': onPrimary,
    '--color-on-secondary': onSecondary,
    '--color-title-primary': palette.secondary,
    '--color-title-secondary': palette.primary,
    '--color-subtitle-primary': subtitlePrimary,
    '--color-subtitle-secondary': subtitleSecondary,
    '--color-paper': palette.paper,
    '--color-surface': palette.surface,
    '--color-line': line,
  }

  for (const [token, value] of Object.entries(entries)) {
    root.style.setProperty(token, value)
  }

  return () => {
    for (const token of Object.keys(entries)) {
      root.style.removeProperty(token)
    }
  }
}
