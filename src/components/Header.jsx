import { Link } from 'react-router'
import { getStoreNavigation, storeHref } from '../data/store.js'

export default function Header({ brand, basePath = '', itemCount, onOpenBag }) {
  const itemLabel = itemCount === 1 ? 'item' : 'itens'
  const navigation = getStoreNavigation(basePath)

  return (
    <header id="inicio" data-site-section="brand" className="border-b border-line bg-paper">
      <div className="site-container grid min-h-[4.25rem] grid-cols-[auto_1fr_auto] items-center gap-2 md:min-h-[4.75rem] md:grid-cols-[1fr_auto_1fr] md:gap-8">
        <Link
          className="min-w-0 justify-self-start text-2xl leading-none font-extrabold tracking-[-0.075em] wrap-anywhere text-title-primary sm:text-3xl"
          to={storeHref(basePath, '/')}
          aria-label={`${brand.name} — início`}
        >
          {brand.wordmark}
        </Link>
        <nav className="flex items-center justify-self-center gap-3 sm:gap-8" aria-label="Principal">
          {navigation.map(({ href, label }) => (
            <Link
              className="inline-flex min-h-11 items-center text-[0.8125rem] font-semibold underline-offset-4 hover:text-primary hover:underline sm:text-sm"
              to={href}
              key={href}
            >
              {label}
            </Link>
          ))}
        </nav>
        <button
          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-end gap-2 justify-self-end pl-1 text-sm font-semibold hover:text-primary sm:gap-2.5"
          type="button"
          onClick={onOpenBag}
          aria-haspopup="dialog"
          aria-label={`Abrir sacola, ${itemCount} ${itemLabel}`}
        >
          <span
            className="relative mt-1 h-3.5 w-[1.05rem] rounded-xs border-[1.5px] border-current before:absolute before:inset-x-[0.2rem] before:-top-[0.4rem] before:h-[0.45rem] before:rounded-t-full before:border-[1.5px] before:border-b-0 before:border-current"
            aria-hidden="true"
          />
          <span className="hidden sm:inline" aria-hidden="true">Sacola</span>
          <span
            className="min-w-6 rounded-full bg-surface px-1.5 py-0.5 text-center text-xs tabular-nums text-title-primary"
            aria-hidden="true"
          >
            {itemCount}
          </span>
        </button>
      </div>
    </header>
  )
}
