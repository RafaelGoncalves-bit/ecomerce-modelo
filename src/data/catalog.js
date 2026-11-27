import { useEffect, useState } from 'react'
import { demoProducts } from './store.js'

const initialCatalog = { products: [], status: 'loading', isDemo: false }

async function fetchCatalog(signal) {
  const response = await fetch('/api/products', { signal })
  const isJson = response.headers.get('content-type')?.includes('application/json')

  if (import.meta.env.DEV && !isJson && (response.ok || response.status === 404)) {
    return { products: demoProducts, status: 'ready', isDemo: true }
  }

  if (!response.ok || !isJson) {
    throw new Error('Catálogo indisponível')
  }

  const { products } = await response.json()
  if (!Array.isArray(products)) {
    throw new Error('Resposta de catálogo inválida')
  }

  return { products, status: 'ready', isDemo: false }
}

export function useProductCatalog() {
  const [catalog, setCatalog] = useState(initialCatalog)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchCatalog(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setCatalog(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setCatalog({ ...initialCatalog, status: 'error' })
      })

    return () => controller.abort()
  }, [attempt])

  function retry() {
    setCatalog(initialCatalog)
    setAttempt((current) => current + 1)
  }

  return { catalog, retry }
}
