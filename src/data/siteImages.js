import { useEffect, useState } from 'react'
import heroImage from '../assets/sala-alba.webp'
import storyImage from '../assets/materiais.webp'
import { withStoreParam } from './storefront.js'

export const siteImageSlots = {
  hero: {
    title: 'Foto principal',
    description: 'A imagem de abertura da loja, ao lado do título principal.',
    maxDimension: 1600,
    defaults: {
      image: heroImage,
      alt: 'Poltrona terracota ao lado de uma mesa de madeira, em uma sala iluminada pelo sol',
    },
  },
  story: {
    title: 'Foto da seção Sobre',
    description: 'A imagem que acompanha a apresentação da sua marca.',
    maxDimension: 1200,
    defaults: {
      image: storyImage,
      alt: 'Peças de cerâmica clara, linho e madeira em um arranjo com luz natural',
    },
  },
}

export function useSiteImages(storeSlug) {
  const [images, setImages] = useState(import.meta.env.DEV ? {} : null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadImages() {
      try {
        const response = await fetch(withStoreParam('/api/site-images', storeSlug), { signal: controller.signal })
        const isJson = response.headers.get('content-type')?.includes('application/json')
        const data = response.ok && isJson ? await response.json() : null
        if (!controller.signal.aborted) setImages(data?.images ?? {})
      } catch {
        if (!controller.signal.aborted) setImages({})
      }
    }

    loadImages()
    return () => controller.abort()
  }, [storeSlug])

  return images
}
