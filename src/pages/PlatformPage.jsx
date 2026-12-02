import { useEffect } from 'react'
import { Link } from 'react-router'
import { plans } from '../../shared/plans.js'
import homeImage from '../assets/sala-alba.webp'
import fashionImage from '../assets/platform-moda.webp'
import beautyImage from '../assets/platform-beleza.webp'
import { usePlatformStores } from '../data/storefront.js'

const sectionLinks = [
  { href: '#recursos', label: 'Recursos' },
  { href: '#lojas', label: 'Exemplos' },
  { href: '#planos', label: 'Planos' },
]

const examples = [
  { id: 'morada', name: 'Morada', category: 'Casa e decoração', address: 'morada.exemplo', image: homeImage },
  { id: 'linha', name: 'Linha', category: 'Moda e acessórios', address: 'linha.exemplo', image: fashionImage },
  { id: 'bruma', name: 'Bruma', category: 'Beleza e autocuidado', address: 'bruma.exemplo', image: beautyImage },
]

const capabilities = [
  { title: 'Dê vida ao catálogo', description: 'Cadastre produtos e personalize cores, fotos e textos no editor visual. Confira a prévia antes de publicar.', markerClass: 'bg-saas-brand' },
  { title: 'Venda pela própria loja', description: 'Seu cliente monta a sacola, escolhe a entrega e conclui o pagamento no Mercado Pago.', markerClass: 'bg-saas-accent' },
  { title: 'Acompanhe cada pedido', description: 'Veja o que chegou pela loja ou pelo WhatsApp e acompanhe a situação dos pedidos no mesmo painel.', markerClass: 'bg-indigo-700' },
]

const priceFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

const quietLink = 'inline-flex min-h-11 items-center rounded-sm text-sm font-bold underline-offset-4 hover:underline'
const lightOutline = 'inline-flex min-h-12 items-center justify-center rounded-full border border-saas-line px-5 py-2.5 text-center text-sm font-extrabold text-saas-ink hover:border-saas-brand hover:text-saas-brand'
const darkOutline = 'inline-flex min-h-12 items-center justify-center rounded-full border border-white/35 px-5 py-2.5 text-center text-sm font-extrabold text-saas-on-dark hover:bg-white/10 focus-visible:outline-saas-on-dark'

function Wordmark({ dark = false }) {
  return (
    <Link
      to="/"
      aria-label="Vitrine — início da plataforma"
      className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-sm ${dark ? 'text-saas-on-dark focus-visible:outline-saas-on-dark' : 'text-saas-ink'}`}
    >
      <span aria-hidden="true" className="grid size-8 place-items-center rounded-[0.65rem] bg-saas-brand">
        <span className="size-3 -translate-y-0.5 rotate-45 rounded-[0.12rem] border-e-[0.19rem] border-b-[0.19rem] border-white" />
      </span>
      <span className="text-[1.6rem] leading-none font-extrabold tracking-[-0.08em]">vitrine<span className="text-saas-brand">.</span></span>
    </Link>
  )
}

function BrowserChrome({ address }) {
  return (
    <div className="flex h-8 items-center gap-2 border-b border-saas-line/80 bg-saas-card px-2.5 sm:h-9 sm:px-3">
      <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
        <span className="size-1.5 rounded-full bg-rose-300" />
        <span className="size-1.5 rounded-full bg-amber-300" />
        <span className="size-1.5 rounded-full bg-emerald-300" />
      </span>
      <span className="min-w-0 grow truncate rounded-md bg-saas-bg px-2 py-[0.18rem] text-center text-[0.625rem] font-bold text-saas-muted">{address}</span>
      <span className="w-6 shrink-0" />
    </div>
  )
}

function HeroStorePreview() {
  return (
    <figure className="relative mx-auto w-full min-w-0 max-w-[44rem] sm:pr-8 sm:pb-8 lg:pr-12 lg:pb-10">
      <div aria-hidden="true" className="relative overflow-hidden rounded-2xl border border-white/40 bg-saas-card shadow-[0_28px_80px_-20px_rgba(1,8,27,0.78)] sm:rounded-[1.4rem]">
        <BrowserChrome address="morada.exemplo" />
        <div className="flex h-10 items-center justify-between bg-[#fcf7ee] px-4 sm:h-12 sm:px-6">
          <span className="font-serif text-xl font-bold tracking-tight text-[#3c2c23] sm:text-2xl">morada.</span>
          <span className="flex gap-3 text-[0.55rem] font-bold text-[#4b382e] sm:gap-5 sm:text-[0.65rem]">
            <span>Coleções</span><span>Sobre</span><span>Sacola (0)</span>
          </span>
        </div>
        <div className="relative isolate flex aspect-[1.56] items-end overflow-hidden px-4 py-5 sm:px-7 sm:py-7">
          <img
            src={homeImage}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 -z-10 size-full object-cover object-[center_57%]"
          />
          <div className="absolute inset-0 -z-10 bg-linear-to-tr from-[#1d160f]/90 via-[#211910]/27 to-transparent" />
          <div className="max-w-[10rem] text-white sm:max-w-[14rem]">
            <p className="font-serif text-[clamp(1.35rem,3.4vw,2.9rem)] leading-[0.95] tracking-tight">Uma casa com a sua história.</p>
            <span className="mt-3 inline-flex rounded-full bg-[#fff4e4] px-2.5 py-1.5 text-[0.625rem] font-extrabold text-[#3d2c22] sm:mt-4 sm:px-3">Ver coleção</span>
          </div>
        </div>
        <div className="flex h-9 items-center justify-between bg-[#fcf7ee] px-4 text-[0.55rem] font-bold tracking-[0.12em] text-[#5b4537] uppercase sm:px-6">
          <span>Casa e decoração</span><span>Design brasileiro</span>
        </div>
      </div>
      <div aria-hidden="true" className="absolute end-0 bottom-4 hidden h-[62%] w-[28%] min-w-[6rem] max-w-[10rem] overflow-hidden rounded-[1.35rem] border-[0.3rem] border-[#1c2948] bg-[#fcf7ee] shadow-[0_16px_38px_-10px_rgba(2,7,21,0.8)] sm:block sm:rounded-[1.65rem]">
        <div className="mx-auto mt-1.5 h-1.5 w-7 rounded-full bg-[#1c2948]" />
        <div className="flex h-9 items-center justify-between px-2.5 text-[#3d2c22]">
          <span className="font-serif text-[0.8rem] font-bold">morada.</span>
          <span className="size-2 rounded-xs border border-current" />
        </div>
        <div className="relative isolate flex h-[62%] items-end px-2.5 pb-2.5">
          <img src={homeImage} alt="" className="absolute inset-0 -z-10 size-full object-cover object-[52%_65%]" />
          <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#211910]/85 to-transparent" />
          <span className="max-w-16 font-serif text-xs leading-tight font-bold text-white">Sua casa, sua história.</span>
        </div>
        <div className="px-2.5 pt-2 text-[0.55rem] font-extrabold text-[#3d2c22]">Ver coleção</div>
      </div>
      <figcaption className="mt-4 text-sm font-semibold text-saas-on-dark-muted sm:absolute sm:bottom-0 sm:mt-0">
        Prévia ilustrativa em desktop e celular
      </figcaption>
    </figure>
  )
}

function ExampleArt({ example }) {
  const photo = <img src={example.image} loading="lazy" decoding="async" alt="" className="size-full object-cover" />

  if (example.id === 'morada') {
    return (
      <div className="grid size-full grid-cols-[0.95fr_1.05fr] bg-[#f5ecdf] text-[#4b362b]">
        <div className="flex min-w-0 flex-col justify-between px-[12%] py-[10%]">
          <span className="font-serif text-lg font-bold tracking-tight">morada.</span>
          <div>
            <p className="font-serif text-[clamp(1.1rem,2.2vw,1.75rem)] leading-none tracking-tight">Espaços para viver.</p>
            <p className="mt-2 text-[0.58rem] font-extrabold tracking-wide uppercase">Conheça a coleção</p>
          </div>
        </div>
        <div className="min-h-0 overflow-hidden">{photo}</div>
      </div>
    )
  }
  if (example.id === 'linha') {
    return (
      <div className="relative isolate flex size-full flex-col justify-between overflow-hidden bg-[#e2d9f4] p-3.5 text-[#2b1b46] xl:p-4">
        <div className="absolute inset-y-0 end-0 -z-10 w-[65%] overflow-hidden rounded-bl-[34%]">{photo}</div>
        <span className="font-mono text-base leading-none font-extrabold tracking-[-0.08em]">LINHA</span>
        <div className="w-[43%] rounded-xl bg-[#e2d9f4] px-2.5 py-2.5">
          <p className="text-base leading-[0.94] font-extrabold tracking-tighter xl:text-xl">Vista o seu ritmo.</p>
          <p className="mt-1 text-[0.59rem] font-bold">Alfaiataria leve</p>
        </div>
      </div>
    )
  }
  return (
    <div className="relative isolate size-full overflow-hidden bg-[#84371c] text-[#fff2db]">
      <div className="absolute inset-0 -z-10">{photo}</div>
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-[#3d180d]/85 via-transparent to-[#3d180d]/85" />
      <div className="flex size-full flex-col items-center justify-between px-3 py-3 text-center">
        <span className="font-serif text-xl leading-none tracking-widest">bruma</span>
        <span className="rounded-full bg-[#ffebd0] px-3 py-1 text-[0.58rem] font-extrabold text-[#66260f]">Rituais de cuidado</span>
      </div>
    </div>
  )
}

function ExampleGallery() {
  return (
    <section id="lojas" className="scroll-mt-4 bg-saas-bg py-16 sm:py-[5.25rem]" aria-labelledby="example-title">
      <div className="site-container">
        <div className="max-w-2xl">
          <h2 id="example-title" className="text-[clamp(2.05rem,4.5vw,3.65rem)] leading-[1.02] font-extrabold tracking-[-0.065em] text-saas-ink">Uma vitrine para cada marca.</h2>
          <p className="mt-4 text-base leading-relaxed text-saas-muted">Explore exemplos ilustrativos de como fotos, cores e composições podem mudar a experiência da loja.</p>
        </div>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {examples.map((example) => (
            <li key={example.id} className="min-w-0">
              <figure className="h-full overflow-hidden rounded-2xl border border-saas-line bg-saas-card shadow-[0_18px_42px_-35px_rgba(15,23,42,0.65)]">
                <div aria-hidden="true">
                  <BrowserChrome address={example.address} />
                  <div className="aspect-[1.68] overflow-hidden"><ExampleArt example={example} /></div>
                </div>
                <figcaption className="grid gap-0.5 px-5 py-4">
                  <strong className="text-lg font-extrabold tracking-tight text-saas-ink">{example.name}</strong>
                  <span className="text-sm font-semibold text-saas-muted">{example.category}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Pricing() {
  return (
    <section id="planos" className="scroll-mt-4 bg-saas-bg py-16 sm:py-[5.25rem]" aria-labelledby="plans-title">
      <div className="site-container">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="plans-title" className="text-[clamp(2.05rem,4.5vw,3.65rem)] leading-[1.02] font-extrabold tracking-[-0.065em] text-saas-ink">Planos da Vitrine</h2>
          <p className="mt-4 text-base leading-relaxed text-saas-muted">Compare os recursos e escolha como começar a vender.</p>
        </div>
        <ul className="mt-8 grid items-stretch gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const featured = plan.id === 'crescer'
            const free = plan.monthlyPriceInCents === 0
            return (
              <li key={plan.id} className={`flex min-w-0 flex-col rounded-3xl border px-6 py-6 sm:px-7 ${featured ? 'border-saas-dark bg-saas-dark text-saas-on-dark shadow-[0_22px_42px_-24px_rgba(11,22,48,0.6)]' : 'border-saas-line bg-saas-card text-saas-ink'}`}>
                <h3 className="text-xl font-extrabold tracking-tight">{plan.name}</h3>
                <p className="mt-4 flex flex-wrap items-end gap-x-2">
                  <span className="text-[clamp(2.4rem,5vw,3.4rem)] leading-none font-extrabold tracking-[-0.065em]">{priceFormatter.format(plan.monthlyPriceInCents / 100)}</span>
                  <span className={`text-sm font-semibold ${featured ? 'text-saas-on-dark-muted' : 'text-saas-muted'}`}>por mês</span>
                </p>
                <p className={`mt-3 text-sm leading-relaxed ${featured ? 'text-saas-on-dark-muted' : 'text-saas-muted'}`}>{plan.description}</p>
                <ul className={`mt-5 mb-6 grid grow content-start gap-3 border-t pt-5 text-sm ${featured ? 'border-white/20' : 'border-saas-line'}`}>
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <span aria-hidden="true" className={`font-extrabold ${featured ? 'text-emerald-300' : 'text-emerald-800'}`}>✓</span>{feature}
                    </li>
                  ))}
                </ul>
                <Link className={featured ? darkOutline : lightOutline} to={`/criar-loja?plano=${plan.id}`}>
                  {free ? 'Começar grátis' : `Solicitar plano ${plan.name}`}
                </Link>
              </li>
            )
          })}
        </ul>
        <p className="mt-5 text-center text-sm leading-relaxed text-saas-muted">
          Valores do modelo. A abertura da conta é gratuita e os planos pagos são ativados manualmente.
        </p>
      </div>
    </section>
  )
}

function StoreDirectory({ stores, status }) {
  return (
    <section id="lojas-publicadas" className="scroll-mt-4 bg-saas-card py-14 sm:py-16" aria-labelledby="directory-title">
      <div className="site-container">
        <h2 id="directory-title" className="text-3xl font-extrabold tracking-[-0.055em] text-saas-ink sm:text-4xl">Lojas na plataforma</h2>
        {status === 'loading' && <p role="status" className="mt-4 text-saas-muted">Carregando lojas…</p>}
        {status === 'error' && <p role="status" className="mt-4 text-saas-muted">A lista de lojas está indisponível agora.</p>}
        {status === 'ready' && stores.length === 0 && <p className="mt-4 text-saas-muted">Ainda não há lojas publicadas.</p>}
        {stores.length > 0 && (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stores.map((item) => (
              <li key={item.id} className="grid min-w-0 content-between gap-4 rounded-2xl border border-saas-line bg-saas-bg p-5">
                <div>
                  <h3 className="text-xl font-extrabold tracking-tight wrap-anywhere text-saas-ink">{item.name}</h3>
                  <p className="mt-1 text-sm wrap-anywhere text-saas-muted">
                    {item.isDefault ? 'Loja de demonstração' : item.customDomain || `/loja/${item.slug}`}
                  </p>
                </div>
                <Link to={`/loja/${item.slug}`} className={`${quietLink} justify-self-start text-saas-brand`} aria-label={`Visitar ${item.name}`}>Visitar loja</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

export default function PlatformPage() {
  const { stores, status } = usePlatformStores()

  useEffect(() => {
    document.title = 'Vitrine — Crie sua loja online'
  }, [])

  return (
    <div className="bg-saas-card text-saas-ink">
      <a className="skip-link" href="#conteudo-plataforma">Pular para o conteúdo</a>
      <header id="inicio" className="border-b border-saas-line bg-saas-card">
        <div className="site-container flex min-h-[4.35rem] flex-wrap items-center justify-between gap-x-4 py-2 sm:gap-x-6">
          <Wordmark />
          <nav aria-label="Navegação da plataforma" className="order-3 flex w-full items-center gap-5 md:order-0 md:w-auto md:gap-7">
            {sectionLinks.map(({ href, label }) => <a key={href} className={quietLink} href={href}>{label}</a>)}
          </nav>
          <div className="flex items-center gap-3 sm:gap-5">
            <Link to="/admin" className={quietLink}>Entrar</Link>
            <Link to="/criar-loja?plano=inicio" className="saas-button-primary min-h-11 px-4 py-2">Criar loja</Link>
          </div>
        </div>
      </header>

      <main id="conteudo-plataforma" tabIndex={-1}>
        <section className="relative isolate overflow-hidden bg-saas-dark text-saas-on-dark" aria-labelledby="hero-title">
          <img src={homeImage} alt="" className="absolute inset-0 -z-10 size-full object-cover object-center opacity-[0.12]" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-br from-saas-dark via-saas-dark/85 to-saas-brand/37" />
          <div aria-hidden="true" className="pointer-events-none absolute -top-44 -end-40 -z-10 size-[37rem] rounded-full border border-white/10 ring-[4rem] ring-white/4" />
          <div className="site-container grid min-h-[35rem] items-center gap-9 py-12 md:grid-cols-[0.87fr_1.13fr] md:gap-7 lg:min-h-[39rem] lg:gap-14 lg:py-[4.5rem]">
            <div className="min-w-0 max-w-[35rem]">
              <h1 id="hero-title" className="text-[clamp(2.55rem,6vw,5.55rem)] leading-[0.96] font-extrabold tracking-[-0.07em]">
                Sua marca.<br />Sua loja.<br /><span className="text-[#a7eacb]">Suas vendas.</span>
              </h1>
              <p className="mt-5 max-w-[29rem] text-[clamp(1rem,1.65vw,1.2rem)] leading-relaxed text-saas-on-dark-muted">
                Crie uma loja online com a cara do seu negócio e reúna catálogo, pagamentos e pedidos no mesmo painel.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link className="inline-flex min-h-12 items-center justify-center rounded-full bg-white px-6 py-3 text-center text-sm font-extrabold text-saas-brand hover:bg-saas-surface hover:text-saas-brand-hover focus-visible:outline-saas-on-dark" to="/criar-loja?plano=inicio">Criar minha loja</Link>
                <a className={darkOutline} href="#lojas">Ver exemplos</a>
              </div>
            </div>
            <HeroStorePreview />
          </div>
        </section>

        <ExampleGallery />

        <section id="recursos" className="scroll-mt-4 bg-saas-card py-16 sm:py-[5rem]" aria-labelledby="resources-title">
          <div className="site-container">
            <h2 id="resources-title" className="max-w-2xl text-[clamp(2.05rem,4.5vw,3.65rem)] leading-[1.02] font-extrabold tracking-[-0.065em] text-saas-ink">Da vitrine ao pedido.</h2>
            <ol className="mt-8 grid gap-4 lg:grid-cols-3">
              {capabilities.map((item) => (
                <li key={item.title} className="rounded-2xl border border-saas-line bg-saas-card p-5 sm:p-6">
                  <span aria-hidden="true" className={`block h-1 w-10 rounded-full ${item.markerClass}`} />
                  <h3 className="mt-4 text-xl font-extrabold tracking-tight text-saas-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-saas-muted">{item.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Pricing />
        <StoreDirectory stores={stores} status={status} />
      </main>

      <footer className="bg-saas-dark text-saas-on-dark">
        <div className="site-container flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-7 sm:py-9">
          <Wordmark dark />
          <nav aria-label="Navegação do rodapé" className="flex flex-wrap items-center gap-x-6 gap-y-0 text-saas-on-dark-muted">
            {sectionLinks.map(({ href, label }) => <a key={href} className={`${quietLink} focus-visible:outline-saas-on-dark`} href={href}>{label}</a>)}
            <Link className={`${quietLink} focus-visible:outline-saas-on-dark`} to="/admin">Painel</Link>
          </nav>
          <small className="text-sm text-saas-on-dark-muted">© {new Date().getFullYear()} Vitrine</small>
        </div>
      </footer>
    </div>
  )
}
