import { Link, useOutletContext } from 'react-router'
import Catalog from '../components/Catalog.jsx'
import { store } from '../data/store.js'

export default function ProductsPage() {
  const { catalog, retry, onAdd } = useOutletContext()

  return (
    <Catalog
      products={catalog.products}
      status={catalog.status}
      onRetry={retry}
      onAdd={onAdd}
      heading={(
        <div>
          <Link className="mb-7 inline-flex min-h-11 items-center text-sm font-bold text-primary underline-offset-4 hover:underline" to="/">
            Início
          </Link>
          <p className="eyebrow mb-3">Coleção {store.name}</p>
          <h1 id="catalog-title" className="text-4xl leading-tight font-bold tracking-tighter text-title-primary lg:text-6xl">
            Todos os produtos
          </h1>
          <p className="mt-3 max-w-xl text-base text-subtitle-primary">Encontre móveis, luminárias e objetos para a sua casa.</p>
        </div>
      )}
    />
  )
}
