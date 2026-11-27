import { Link } from 'react-router'
import { navigation, socialLinks, store } from '../data/store.js'

export default function Footer({ isDemo }) {
  return (
    <footer className="bg-secondary pt-8 pb-4 text-on-secondary">
      <div className="site-container">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pb-5">
          <Link
            className="text-3xl leading-none font-extrabold tracking-[-0.075em] focus-visible:outline-on-secondary"
            to="/"
            aria-label={`${store.name} — início`}
          >
            {store.wordmark}
          </Link>
          <nav className="flex items-center gap-4 sm:gap-7" aria-label="Rodapé">
            {navigation.map(({ href, label }) => (
              <Link
                className="inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-on-secondary"
                to={href}
                key={href}
              >
                {label}
              </Link>
            ))}
          </nav>
          {socialLinks.length > 0 && (
            <nav className="flex w-full flex-wrap gap-2 sm:w-auto" aria-label="Redes sociais">
              {socialLinks.map(({ id, label, url }) => (
                <a
                  className="inline-flex min-h-11 items-center rounded-full border border-on-secondary/30 px-3 text-sm font-semibold hover:border-on-secondary/70 hover:bg-on-secondary/10 focus-visible:outline-on-secondary"
                  href={url}
                  key={id}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {label}
                </a>
              ))}
            </nav>
          )}
        </div>
        {isDemo && (
          <p className="border-t border-on-secondary/20 pt-4 text-sm text-subtitle-secondary">
            Loja demonstrativa. Produtos e preços ilustrativos.
          </p>
        )}
      </div>
    </footer>
  )
}
