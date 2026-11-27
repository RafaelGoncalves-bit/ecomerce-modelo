import { Link, useOutletContext } from 'react-router'
import BrandStory from '../components/BrandStory.jsx'
import Catalog from '../components/Catalog.jsx'
import Hero from '../components/Hero.jsx'
import { siteImageSlots, useSiteImages } from '../data/siteImages.js'
import { store } from '../data/store.js'

export default function HomePage() {
  const { catalog, retry, onAdd } = useOutletContext()
  const images = useSiteImages()

  return (
    <>
      <Hero photo={images && (images.hero ?? siteImageSlots.hero.defaults)} showDefaultCaption={!images?.hero} />
      <Catalog
        products={catalog.products.slice(0, 4)}
        status={catalog.status}
        onRetry={retry}
        onAdd={onAdd}
        heading={(
          <div>
            <p className="eyebrow mb-3">Coleção {store.name}</p>
            <h2 id="catalog-title" className="text-4xl leading-tight font-bold tracking-tighter text-title-primary lg:text-6xl">
              Peças para ficar.
            </h2>
            <p className="mt-3 text-base text-subtitle-primary">Móveis e objetos escolhidos para o cotidiano.</p>
          </div>
        )}
      >
        <Link className="button-primary mt-9" to="/produtos">Ver todos os produtos</Link>
      </Catalog>
      <BrandStory photo={images && (images.story ?? siteImageSlots.story.defaults)} />
    </>
  )
}
