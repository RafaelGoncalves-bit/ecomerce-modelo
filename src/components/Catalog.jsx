import { useState } from 'react'
import { formatPrice } from '../data/store.js'

function ProductCard({ product, onAdd }) {
  return (
    <li>
      <div className="aspect-10/11 overflow-hidden bg-surface">
        <img
          className="size-full object-cover"
          src={product.image}
          alt={product.alt}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1.5 pt-4 sm:gap-x-2">
        <h3 className="col-span-full text-base leading-tight font-bold tracking-tight text-title-primary wrap-anywhere sm:text-xl">
          {product.name}
        </h3>
        <p className="col-span-full text-sm leading-snug wrap-anywhere text-subtitle-primary">{product.description}</p>
        <p className="text-xs leading-tight font-bold tabular-nums text-title-primary min-[360px]:text-sm">{formatPrice(product.price)}</p>
        <button
          className="grid size-11 cursor-pointer place-items-center rounded-full border border-line text-title-primary motion-safe:transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
          type="button"
          aria-haspopup="dialog"
          aria-label={`Adicionar ${product.name} à sacola`}
          onClick={() => onAdd(product)}
        >
          <span className="text-xl leading-none font-normal" aria-hidden="true">+</span>
        </button>
      </div>
    </li>
  )
}

export default function Catalog({ products, status, onRetry, onAdd, heading, children }) {
  const [selectedCategory, setSelectedCategory] = useState(null)
  const categories = [...new Set(products.map(({ category }) => category))]
  const activeCategory = categories.includes(selectedCategory) ? selectedCategory : null
  const visibleProducts = activeCategory
    ? products.filter(({ category }) => category === activeCategory)
    : products
  const resultCount = visibleProducts.length
  const hasProducts = status === 'ready' && resultCount > 0

  return (
    <section className="site-container py-16 lg:py-24" id="colecao" aria-labelledby="catalog-title" data-site-section="catalog">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 md:mb-10">
        {heading}
        {hasProducts && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por categoria">
            {[null, ...categories].map((category) => (
              <button
                className="min-h-11 min-w-0 max-w-full cursor-pointer rounded-full border border-line px-2.5 text-sm font-semibold wrap-anywhere text-title-primary motion-safe:transition-colors hover:border-secondary aria-pressed:border-secondary aria-pressed:bg-secondary aria-pressed:text-on-secondary sm:px-3.5"
                key={category === null ? 'all' : `category-${category}`}
                type="button"
                aria-pressed={activeCategory === category}
                onClick={() => setSelectedCategory(category)}
              >
                {category ?? 'Todos'}
              </button>
            ))}
          </div>
        )}
      </div>
      {status === 'loading' && <p role="status" className="text-subtitle-primary">Carregando produtos…</p>}
      {status === 'error' && (
        <div className="rounded-2xl border border-line bg-surface px-5 py-6">
          <p role="alert" className="text-subtitle-primary">Não foi possível carregar o catálogo.</p>
          <button className="button-primary mt-3" type="button" onClick={onRetry}>Tentar novamente</button>
        </div>
      )}
      {status === 'ready' && !hasProducts && (
        <p className="rounded-2xl border border-line bg-surface px-5 py-6 text-subtitle-primary">
          Ainda não há produtos cadastrados.
        </p>
      )}
      {hasProducts && (
        <>
          <p className="sr-only" role="status">
            {resultCount === 1 ? '1 peça exibida' : `${resultCount} peças exibidas`}
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 lg:gap-x-8" role="list">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} onAdd={onAdd} />
            ))}
          </ul>
          {children}
        </>
      )}
    </section>
  )
}
