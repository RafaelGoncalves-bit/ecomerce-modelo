export default function BrandStory({ brand, about, photo }) {
  return (
    <section className="bg-surface py-[clamp(3rem,7vw,6.5rem)]" id="sobre" aria-labelledby="story-title" data-site-section="about">
      <div className="site-container grid items-center gap-[clamp(2.25rem,7vw,7rem)] md:grid-cols-[1.12fr_1fr]">
        <div className="aspect-3/2 w-full bg-surface md:aspect-4/3">
          {photo && (
            <img className="size-full object-cover" src={photo.image} alt={photo.alt} loading="lazy" />
          )}
        </div>
        <div>
          <p className="eyebrow wrap-anywhere">Sobre a {brand.name}</p>
          <h2
            id="story-title"
            className="mt-2.5 mb-5 text-[clamp(2.25rem,4.25vw,4.25rem)] leading-[1.05] font-bold tracking-[-0.06em] wrap-anywhere text-title-primary"
          >
            {about.title}{' '}
            {about.highlight && <span className="block text-title-secondary">{about.highlight}</span>}
          </h2>
          <p className="max-w-[26rem] leading-relaxed whitespace-pre-line wrap-anywhere text-subtitle-primary">
            {about.description}
          </p>
          <a
            className="mt-3 inline-flex min-h-11 max-w-full items-center text-sm font-bold wrap-anywhere text-primary underline underline-offset-4 hover:text-primary-hover hover:decoration-2"
            href="#colecao"
          >
            {about.buttonLabel}
          </a>
        </div>
      </div>
    </section>
  )
}
