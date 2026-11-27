import { store } from '../data/store.js'

export default function BrandStory({ photo }) {
  return (
    <section className="bg-surface py-[clamp(3rem,7vw,6.5rem)]" id="sobre" aria-labelledby="story-title">
      <div className="site-container grid items-center gap-[clamp(2.25rem,7vw,7rem)] md:grid-cols-[1.12fr_1fr]">
        <div className="aspect-3/2 w-full bg-surface md:aspect-4/3">
          {photo && (
            <img className="size-full object-cover" src={photo.image} alt={photo.alt} loading="lazy" />
          )}
        </div>
        <div>
          <p className="eyebrow">Sobre a {store.name}</p>
          <h2
            id="story-title"
            className="mt-2.5 mb-5 text-[clamp(2.25rem,4.25vw,4.25rem)] leading-[1.05] font-bold tracking-[-0.06em] text-title-primary"
          >
            A beleza de <span className="block text-title-secondary">se sentir em casa.</span>
          </h2>
          <p className="max-w-[26rem] leading-relaxed text-subtitle-primary">
            Madeira à vista, cerâmica fosca e luz suave. A {store.name} reúne peças que
            convivem bem entre si e com os objetos que já fazem parte da sua história.
          </p>
          <a
            className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-primary underline underline-offset-4 hover:text-primary-hover hover:decoration-2"
            href="#colecao"
          >
            Ver as peças da coleção
          </a>
        </div>
      </div>
    </section>
  )
}
