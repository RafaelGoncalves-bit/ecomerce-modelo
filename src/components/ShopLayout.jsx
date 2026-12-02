import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useParams } from 'react-router'
import { validateStoreTheme } from '../../shared/storeDomain.js'
import { useProductCatalog } from '../data/catalog.js'
import { checkoutIntentKey, requestCheckout } from '../data/checkout.js'
import { useSiteContent } from '../data/siteContent.js'
import { resolveWhatsAppNumber, storeHref } from '../data/store.js'
import { applyStoreTheme, useStorefront } from '../data/storefront.js'
import PlatformPage from '../pages/PlatformPage.jsx'
import BagDrawer from './BagDrawer.jsx'
import Footer from './Footer.jsx'
import Header from './Header.jsx'

function StoreNotFound() {
  return (
    <main className="site-container grid min-h-dvh content-center justify-items-start gap-4 py-16">
      <p className="eyebrow">Loja não encontrada</p>
      <h1 className="text-4xl font-bold tracking-tight text-title-primary sm:text-5xl">
        Não encontramos uma loja neste endereço.
      </h1>
      <p className="max-w-lg text-base leading-relaxed text-subtitle-primary">
        Verifique se o endereço foi digitado corretamente ou crie sua própria loja na plataforma.
      </p>
      <div className="mt-2 flex flex-wrap gap-3">
        <Link className="button-primary" to="/criar-loja">Criar minha loja</Link>
        <Link
          className="inline-flex min-h-12 items-center justify-center rounded-full border border-line px-6 text-sm font-bold text-title-primary hover:border-primary hover:text-primary"
          to="/"
        >
          Ir para a página inicial
        </Link>
      </div>
    </main>
  )
}

function readBag(key) {
  try {
    const record = JSON.parse(localStorage.getItem(key) || '[]')
    if (!Array.isArray(record)) return []
    return record.filter((item) => typeof item?.id === 'string'
      && Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= 99).slice(0, 20)
  } catch {
    return []
  }
}

function ShopLayoutContent({ slug }) {
  const { hash, key, pathname } = useLocation()
  const basePath = slug ? `/loja/${slug}` : ''
  const isPreviewRoute = pathname === '/preview/loja' || pathname === `${basePath}/preview/loja`
  const isPreview = isPreviewRoute && window.parent !== window
  const storefront = useStorefront(slug)
  const content = useSiteContent(isPreview, slug)
  const { catalog, retry } = useProductCatalog(slug)
  const [bagOpen, setBagOpen] = useState(false)
  const bagKey = `vitrine:sacola:${slug || window.location.hostname}`
  const [bag, setBag] = useState(() => (isPreviewRoute ? [] : readBag(bagKey)))
  const [checkout, setCheckout] = useState(null)
  const [previewTheme, setPreviewTheme] = useState(null)
  const items = bag.flatMap(({ id, quantity }) => {
    const product = catalog.products.find((item) => item.id === id)
    return product ? [{ product, quantity }] : []
  })
  const itemCount = items.reduce((total, item) => total + item.quantity, 0)
  const whatsappNumber = resolveWhatsAppNumber(storefront.store)
  const resolvedSlug = slug || storefront.store?.slug || ''

  const isRootCheckPending = !slug && !isPreviewRoute && pathname === '/' && storefront.status === 'loading'
  const showPlatformRoot = !slug && !isPreviewRoute && pathname === '/' && storefront.isPlatformRoot

  useEffect(() => {
    if (isPreviewRoute || showPlatformRoot) return
    try {
      localStorage.setItem(bagKey, JSON.stringify(bag))
    } catch {
      // The current tab keeps the cart when storage is disabled.
    }
  }, [bag, bagKey, isPreviewRoute, showPlatformRoot])

  useEffect(() => {
    if (isPreviewRoute || !resolvedSlug || showPlatformRoot) return undefined
    const controller = new AbortController()
    requestCheckout('/api/checkout', resolvedSlug, { signal: controller.signal }).then((config) => {
      if (!controller.signal.aborted) setCheckout(config)
    }).catch(() => {
      if (!controller.signal.aborted) setCheckout({ available: false })
    })
    return () => controller.abort()
  }, [isPreviewRoute, resolvedSlug, showPlatformRoot])

  const onOrderPaid = useCallback((id) => {
    try {
      const intent = JSON.parse(sessionStorage.getItem(checkoutIntentKey))
      if (intent?.[0] === resolvedSlug && intent[1] === id) {
        sessionStorage.removeItem(checkoutIntentKey)
        const purchasedKey = intent[2]
        if (![bagKey, `vitrine:sacola:${resolvedSlug}`, `vitrine:sacola:${window.location.hostname}`].includes(purchasedKey)) return
        const purchasedBag = intent[3]
        if (JSON.stringify(readBag(purchasedKey)) !== purchasedBag) return
        if (purchasedKey === bagKey) {
          setBag((current) => JSON.stringify(current) === purchasedBag ? [] : current)
        } else {
          localStorage.removeItem(purchasedKey)
        }
      }
    } catch {
      // The receipt remains available when storage is disabled.
    }
  }, [bagKey, resolvedSlug])

  useEffect(() => {
    if (!isPreview) return undefined

    function receivePreviewTheme(event) {
      if (event.source !== window.parent || event.origin !== window.location.origin) return
      if (event.data?.type !== 'site-preview:theme') return

      const validation = validateStoreTheme(event.data.theme)
      if (validation.theme) setPreviewTheme(validation.theme)
    }

    window.addEventListener('message', receivePreviewTheme)
    return () => window.removeEventListener('message', receivePreviewTheme)
  }, [isPreview])

  useEffect(() => {
    if (showPlatformRoot || isRootCheckPending) return undefined
    const theme = isPreview ? previewTheme ?? storefront.store?.theme : storefront.store?.theme
    if (!theme) return undefined
    return applyStoreTheme(theme)
  }, [isPreview, isRootCheckPending, previewTheme, showPlatformRoot, storefront.store?.theme])

  useEffect(() => {
    if (showPlatformRoot || isRootCheckPending) return
    if (content?.brand?.name) {
      document.title = content.brand.label
        ? `${content.brand.name} — ${content.brand.label}`
        : content.brand.name
    }
  }, [content?.brand?.label, content?.brand?.name, isRootCheckPending, showPlatformRoot])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (hash) {
        document.getElementById(hash.slice(1))?.scrollIntoView()
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    })

    return () => cancelAnimationFrame(frame)
  }, [hash, key])

  if (isRootCheckPending) {
    return <p className="site-container py-12 text-sm text-subtitle-primary" role="status">Carregando…</p>
  }

  if (showPlatformRoot) {
    return <PlatformPage />
  }

  if (storefront.status === 'not_found') {
    return <StoreNotFound />
  }

  function addToBag(product) {
    setBag((currentItems) => {
      const existingItem = currentItems.find((item) => item.id === product.id)

      if (!existingItem) {
        const active = currentItems.filter((item) => catalog.products.some(({ id }) => id === item.id))
        return active.length < 20 ? [...active, { id: product.id, quantity: 1 }] : active
      }

      return currentItems.map((item) => (
        item === existingItem ? { ...item, quantity: Math.min(99, item.quantity + 1) } : item
      ))
    })
    setBagOpen(true)
  }

  function changeQuantity(productId, quantity) {
    setBag((currentItems) => {
      if (quantity <= 0) {
        return currentItems.filter((item) => item.id !== productId)
      }

      return currentItems.map((item) => (
        item.id === productId ? { ...item, quantity: Math.min(99, quantity) } : item
      ))
    })
  }

  function handlePreviewInteraction(event) {
    if (!(event.target instanceof Element)) return

    if (event.target.closest('a, button')) {
      event.preventDefault()
      event.stopPropagation()
    }

    if (event.type === 'click') {
      const section = event.target.closest('[data-site-section]')?.dataset.siteSection
      if (section) window.parent.postMessage({ type: 'site-preview:section', section }, window.location.origin)
    }
  }

  const storefrontView = (
    <>
      {isPreviewRoute && <meta name="robots" content="noindex, nofollow" />}
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <Header brand={content.brand} basePath={basePath} itemCount={itemCount} onOpenBag={() => setBagOpen(true)} />
      <main id="conteudo" tabIndex={-1}>
        <Outlet
          context={{
            catalog,
            retry,
            onAdd: addToBag,
            content,
            basePath,
            storeSlug: resolvedSlug,
            store: storefront.store,
            items,
            checkout,
            onOrderPaid,
            bagKey,
            bagSnapshot: JSON.stringify(bag),
          }}
        />
      </main>
      <Footer
        isDemo={catalog.isDemo}
        content={content}
        basePath={basePath}
        whatsappNumber={whatsappNumber}
        isPreview={isPreview}
      />
      {!isPreview && (
        <BagDrawer
          open={bagOpen}
          items={items}
          onClose={() => setBagOpen(false)}
          onQuantityChange={changeQuantity}
          brandName={content.brand.name}
          whatsappNumber={whatsappNumber}
          checkoutUrl={checkout?.available && !catalog.isDemo ? storeHref(basePath, '/checkout') : null}
        />
      )}
    </>
  )

  if (!isPreview) return storefrontView

  return (
    <div
      onClickCapture={handlePreviewInteraction}
      onAuxClickCapture={handlePreviewInteraction}
      onContextMenuCapture={handlePreviewInteraction}
      onDragStartCapture={handlePreviewInteraction}
    >
      {storefrontView}
    </div>
  )
}

export default function ShopLayout() {
  const { slug } = useParams()
  return <ShopLayoutContent key={slug ?? '__host__'} slug={slug} />
}
