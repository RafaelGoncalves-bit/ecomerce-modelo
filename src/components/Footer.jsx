import { Link } from 'react-router'
import { defaultSiteContent, normalizeSiteEmail, normalizeSiteLink } from '../../shared/siteContent.js'
import { getStoreNavigation, getWhatsAppContactUrl, storeHref } from '../data/store.js'

const socialNetworks = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'pinterest', label: 'Pinterest' },
]

const footerLinkClass = 'inline-flex min-h-9 items-center text-sm font-semibold text-subtitle-secondary underline-offset-4 hover:text-on-secondary hover:underline focus-visible:outline-on-secondary'

function SocialIcon({ network }) {
  if (network === 'instagram') {
    return (
      <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.8" r="1.15" fill="currentColor" stroke="none" />
      </svg>
    )
  }

  return (
    <svg aria-hidden="true" className="size-5" viewBox="0 0 24 24" fill="currentColor">
      {network === 'facebook' ? (
        <path d="M14 22v-9h3l.55-3.6H14V7.07c0-1.02.44-1.69 1.8-1.69h1.85V2.16A24 24 0 0 0 15 2c-2.83 0-4.75 1.71-4.75 4.85V9.4H7.1V13h3.15v9z" />
      ) : (
        <path d="M12 2a10 10 0 0 0-3.65 19.31c-.03-.72 0-1.57.18-2.33l1.28-5.45s-.32-.64-.32-1.28c0-1.2.69-2.09 1.55-2.09.74 0 1.09.55 1.09 1.2 0 .74-.47 1.84-.72 2.87-.2.86.43 1.55 1.28 1.55 1.53 0 2.7-1.61 2.7-3.93 0-2.06-1.48-3.5-3.59-3.5-2.45 0-3.89 1.84-3.89 3.74 0 .74.29 1.54.64 1.97a.26.26 0 0 1 .06.25l-.24.98c-.04.16-.12.19-.29.11-1.08-.5-1.75-2.08-1.75-3.34 0-2.72 1.97-5.22 5.7-5.22 2.99 0 5.32 2.14 5.32 4.99 0 2.98-1.88 5.38-4.48 5.38-.87 0-1.7-.45-1.98-.99l-.54 2.05c-.2.75-.72 1.69-1.08 2.25A10 10 0 1 0 12 2Z" />
      )}
    </svg>
  )
}

export default function Footer({ isDemo, content = defaultSiteContent, basePath = '', whatsappNumber, isPreview }) {
  const { brand, footer } = content
  const navigation = getStoreNavigation(basePath)
  const socialLinks = socialNetworks
    .map((network) => ({ ...network, url: normalizeSiteLink(footer[network.id]) }))
    .filter(({ url }) => url)
  const email = normalizeSiteEmail(footer.email)
  const whatsapp = getWhatsAppContactUrl(whatsappNumber)
  const hasContact = Boolean(email || whatsapp)

  return (
    <footer className="bg-secondary text-on-secondary" data-site-section="footer">
      <div className="site-container">
        <div className={`grid gap-x-8 gap-y-8 pt-12 pb-10 sm:grid-cols-2 lg:pt-16 lg:pb-14 ${hasContact ? 'lg:grid-cols-[1.35fr_.65fr_1fr_1fr]' : 'lg:grid-cols-[1.45fr_.75fr_1fr]'}`}>
          <div className="sm:col-span-2 lg:col-span-1">
            <Link
              to={storeHref(basePath, '/')}
              aria-label={`${brand.name} — início`}
              className="inline-flex min-h-11 items-center text-4xl leading-none font-extrabold tracking-[-0.075em] wrap-anywhere focus-visible:outline-on-secondary"
            >
              {brand.wordmark}
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed whitespace-pre-line wrap-anywhere text-subtitle-secondary">{footer.tagline}</p>
          </div>

          <nav aria-label="Rodapé">
            <h2 className="mb-2 text-sm font-extrabold tracking-wide">Loja</h2>
            <ul className="grid justify-items-start">
              {navigation.map(({ href, label }) => (
                <li key={href}><Link className={footerLinkClass} to={href}>{label}</Link></li>
              ))}
            </ul>
          </nav>

          {hasContact && (
            <div>
              <h2 className="mb-2 text-sm font-extrabold tracking-wide">Atendimento</h2>
              <ul className="grid justify-items-start">
                {whatsapp && (
                  <li><a className={footerLinkClass} href={whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>
                )}
                {email && <li><a className={footerLinkClass} href={`mailto:${email}`}>Enviar e-mail</a></li>}
              </ul>
            </div>
          )}

          {socialLinks.length > 0 && (
            <nav aria-label="Redes sociais">
              <h2 className="mb-3 text-sm font-extrabold tracking-wide">Redes sociais</h2>
              <ul className="flex flex-wrap gap-2.5">
                {socialLinks.map(({ id, label, url }) => (
                  <li key={id}>
                    <a
                      className="grid size-11 place-items-center rounded-full border border-on-secondary/25 text-on-secondary hover:border-on-secondary hover:bg-on-secondary hover:text-secondary focus-visible:outline-on-secondary motion-safe:transition-colors"
                      href={url}
                      aria-label={label}
                      title={label}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <SocialIcon network={id} />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-on-secondary/15 py-4 text-sm text-subtitle-secondary">
          <p className="wrap-anywhere">
            © {new Date().getFullYear()} {brand.name}
            {isDemo && <span className="ms-2">· Loja demonstrativa</span>}
          </p>
          <div className="flex flex-wrap items-center gap-5">
            {!isPreview && (
              <Link className={footerLinkClass} to="/criar-loja">Crie sua loja</Link>
            )}
            <a className={footerLinkClass} href="#inicio">Voltar ao topo</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
