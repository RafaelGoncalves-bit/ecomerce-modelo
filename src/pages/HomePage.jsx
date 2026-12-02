import { Link, useOutletContext } from 'react-router'
import { defaultSiteContent } from '../../shared/siteContent.js'
import BrandStory from '../components/BrandStory.jsx'
import Catalog from '../components/Catalog.jsx'
import Hero from '../components/Hero.jsx'
import { siteImageSlots, useSiteImages } from '../data/siteImages.js'
import { storeHref } from '../data/store.js'

export default function HomePage() {
  const { catalog, retry, onAdd, content, basePath = '', storeSlug } = useOutletContext()
  const images = useSiteImages(storeSlug)
  const { brand, hero, about } = content
  const caption = images?.hero && hero.caption === defaultSiteContent.hero.caption ? '' : hero.caption

  return (
    <>
      <Hero brand={brand} hero={hero} photo={images && (images.hero ?? siteImageSlots.hero.defaults)} caption={caption} />
      <Catalog
        products={catalog.products.slice(0, 4)}
        status={catalog.status}
        onRetry={retry}
        onAdd={onAdd}
        heading={(
          <div>
            <p className="eyebrow mb-3 wrap-anywhere">Coleção {brand.name}</p>
            <h2 id="catalog-title" className="text-4xl leading-tight font-bold tracking-tighter wrap-anywhere text-title-primary lg:text-6xl">
              {content.catalog.title}
            </h2>
            <p className="mt-3 text-base whitespace-pre-line wrap-anywhere text-subtitle-primary">{content.catalog.description}</p>
          </div>
        )}
      >
        <Link className="button-primary mt-9" to={storeHref(basePath, '/produtos')}>Ver todos os produtos</Link>
      </Catalog>
      <BrandStory brand={brand} about={about} photo={images && (images.story ?? siteImageSlots.story.defaults)} />
    </>
  )
}
