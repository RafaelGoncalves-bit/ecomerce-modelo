import { store } from '../data/store.js'

export default function Hero({ photo, showDefaultCaption }) {
  return (
    <section className="overflow-hidden bg-surface" aria-labelledby="hero-title">
      <div className="site-container grid md:grid-cols-[42%_58%]">
        <div className="self-center py-[clamp(2.75rem,8vw,4rem)] md:py-[clamp(3.75rem,7vw,7rem)] md:pe-[clamp(1.75rem,3vw,3.5rem)]">
          <p className="eyebrow mb-4 flex items-center gap-3 before:h-px before:w-7 before:bg-current">
            {store.label}
          </p>
          <h1
            id="hero-title"
            className="text-[clamp(2.65rem,9vw,5.5rem)] leading-[1.02] font-bold tracking-[-0.065em] text-title-primary md:text-[clamp(3rem,5.5vw,6rem)]"
          >
            Crie o seu <span className="block text-title-secondary">lugar no mundo.</span>
          </h1>
          <p className="mt-6 mb-7 max-w-sm text-[clamp(1rem,1.45vw,1.1875rem)] leading-relaxed text-subtitle-primary">
            Móveis, luminárias e objetos para fazer de cada canto um lugar seu.
          </p>
          <a className="button-primary" href="#colecao">Explorar coleção</a>
        </div>
        <figure className="relative -mx-gutter aspect-5/4 overflow-hidden bg-surface md:ms-0 md:aspect-auto md:min-h-[clamp(29rem,43vw,40rem)] md:[margin-inline-end:min(calc(-1_*_var(--spacing-gutter)),calc((var(--container-site)_-_100vw)_/_2))]">
          {photo && (
            <img
              className="absolute inset-0 h-full w-full object-cover object-[center_55%]"
              src={photo.image}
              alt={photo.alt}
              fetchPriority="high"
            />
          )}
          {photo && showDefaultCaption && (
            <figcaption className="absolute start-4 bottom-4 flex items-center gap-2 bg-paper px-3 py-1.5 text-xs font-semibold text-title-primary md:start-6">
              Poltrona Alba <span aria-hidden="true">·</span> Coleção {store.name}
            </figcaption>
          )}
        </figure>
      </div>
    </section>
  )
}
