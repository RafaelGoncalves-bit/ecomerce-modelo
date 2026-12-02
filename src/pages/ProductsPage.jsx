import { Link, useOutletContext } from 'react-router'
import Catalog from '../components/Catalog.jsx'
import { storeHref } from '../data/store.js'

export default function ProductsPage() {
  const { catalog, retry, onAdd, content, basePath = '' } = useOutletContext()

  return (
    <Catalog
      products={catalog.products}
      status={catalog.status}
      onRetry={retry}
      onAdd={onAdd}
      heading={(
        <div>
          <Link className="mb-7 inline-flex min-h-11 items-center text-sm font-bold text-primary underline-offset-4 hover:underline" to={storeHref(basePath, '/')}>
            Início
          </Link>
          <p className="eyebrow mb-3 wrap-anywhere">Coleção {content.brand.name}</p>
          <h1 id="catalog-title" className="text-4xl leading-tight font-bold tracking-tighter text-title-primary lg:text-6xl">
            Todos os produtos
          </h1>
          <p className="mt-3 max-w-xl text-base whitespace-pre-line wrap-anywhere text-subtitle-primary">{content.catalog.description}</p>
        </div>
      )}
    />
  )
}
