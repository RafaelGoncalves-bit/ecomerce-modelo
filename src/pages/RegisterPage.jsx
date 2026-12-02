import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { plans } from '../../shared/plans.js'
import { normalizeSlug, validateSlug } from '../../shared/storeDomain.js'
import showroomImage from '../assets/sala-alba.webp'
import lampImage from '../assets/luminaria.webp'
import vaseImage from '../assets/vaso.webp'
import { requestAdmin } from '../data/adminApi.js'
import { formatPrice } from '../data/store.js'

const fieldClass = 'min-h-12 w-full min-w-0 rounded-xl border border-saas-line bg-white px-3.5 text-base text-saas-ink placeholder:text-saas-muted/75 focus-visible:border-saas-brand focus-visible:outline-saas-brand'
const labelClass = 'grid min-w-0 gap-1.5 text-sm font-extrabold'
const secondaryButtonClass = 'inline-flex min-h-12 items-center justify-center rounded-full border border-saas-line px-5 text-sm font-extrabold text-saas-ink hover:border-saas-brand hover:text-saas-brand focus-visible:outline-saas-brand'
const steps = ['Sua loja', 'Sua conta']

function PlanOptions({ planId, onSelect }) {
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-2 text-sm font-extrabold">Escolha seu plano</legend>
      <div className="grid gap-2 min-[460px]:grid-cols-3">
        {plans.map((plan) => (
          <label
            key={plan.id}
            className="grid min-h-15 min-w-0 cursor-pointer grid-cols-[1fr_auto] items-center gap-2 rounded-xl border border-saas-line bg-white px-3 py-2.5 hover:border-saas-brand/60 has-checked:border-saas-brand has-checked:bg-saas-surface/60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-saas-brand min-[460px]:grid-cols-1"
          >
            <input
              type="radio"
              className="sr-only"
              name="planId"
              value={plan.id}
              checked={planId === plan.id}
              onChange={() => onSelect(plan.id)}
            />
            <span className="text-sm font-extrabold">{plan.name}</span>
            <span className="text-xs font-bold text-saas-muted">
              {plan.monthlyPriceInCents === 0 ? 'Gratuito' : <>{formatPrice(plan.monthlyPriceInCents / 100)}<span> / mês</span></>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function StorePreview({ storeName, slug }) {
  const name = storeName.trim() || 'Casa Âmbar'

  return (
    <aside className="relative hidden min-h-175 overflow-hidden bg-saas-dark px-12 py-12 text-saas-on-dark lg:flex lg:flex-col lg:justify-center xl:px-17 2xl:px-22" aria-label="Exemplo de loja">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_88%_15%,rgba(77,125,252,.38),transparent_50%),radial-gradient(ellipse_at_15%_100%,rgba(0,168,120,.15),transparent_62%)]" />
      <div className="relative mx-auto w-full max-w-144">
        <p className="max-w-112 text-[clamp(2.55rem,4.3vw,4.65rem)] leading-[1.01] font-extrabold tracking-[-0.065em]">
          Da sua ideia à sua <span className="text-blue-200">primeira venda.</span>
        </p>
        <figure className="mt-10">
          <div className="overflow-hidden rounded-2xl bg-white text-saas-ink shadow-[0_28px_100px_-28px_rgba(0,0,0,.66)] ring-1 ring-white/20">
            <div className="flex h-9 items-center gap-3 border-b border-saas-line px-3">
              <div aria-hidden="true" className="flex gap-1">
                <span className="size-1.5 rounded-full bg-saas-line" />
                <span className="size-1.5 rounded-full bg-saas-line" />
                <span className="size-1.5 rounded-full bg-saas-line" />
              </div>
              <span className="min-w-0 flex-1 truncate rounded-md bg-saas-bg px-2 py-0.5 text-[0.68rem] font-bold text-saas-muted">/loja/{slug || 'casa-ambar'}</span>
            </div>
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <strong className="truncate font-serif text-base font-normal">{name}</strong>
              <span className="shrink-0 text-[0.63rem] font-extrabold tracking-wider text-saas-muted uppercase">Coleção</span>
            </div>
            <div className="grid grid-cols-[4fr_5fr] bg-[#e1d6c7]">
              <div className="flex min-w-0 items-center p-4 text-[#342b22]">
                <p className="font-serif text-[clamp(1rem,2.05vw,2rem)] leading-tight">Peças para viver bem.</p>
              </div>
              <img className="aspect-[1.42] size-full object-cover" src={showroomImage} alt="" />
            </div>
            <div className="grid grid-cols-[1.1fr_1fr_1fr] gap-2 p-3" aria-hidden="true">
              <span className="self-center font-serif text-sm">Em destaque</span>
              <img className="aspect-[2] w-full rounded-md object-cover" src={lampImage} alt="" />
              <img className="aspect-[2] w-full rounded-md object-cover" src={vaseImage} alt="" />
            </div>
          </div>
          <figcaption className="mt-4 text-xs font-semibold text-saas-on-dark-muted">Exemplo ilustrativo de vitrine</figcaption>
        </figure>
      </div>
    </aside>
  )
}

export default function RegisterPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [planId, setPlanId] = useState(() => plans.find(({ id }) => id === searchParams.get('plano'))?.id ?? 'inicio')
  const [step, setStep] = useState(0)
  const [storeName, setStoreName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [account, setAccount] = useState({ username: '', email: '', password: '' })
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const heading = useRef(null)
  const previousStep = useRef(step)
  const suggestedSlug = slugTouched ? slug : normalizeSlug(storeName)
  const selectedPlan = plans.find(({ id }) => id === planId)

  useEffect(() => {
    if (previousStep.current !== step) heading.current?.focus()
    previousStep.current = step
  }, [step])

  useEffect(() => {
    const controller = new AbortController()
    requestAdmin('/api/admin/session', { signal: controller.signal })
      .then((session) => {
        if (session?.activeStore && !controller.signal.aborted) {
          navigate('/admin?secao=visao-geral', { replace: true })
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [navigate])

  function changeStep(nextStep) {
    setError('')
    setStep(nextStep)
  }

  function updateAccount(event) {
    const { name, value } = event.currentTarget
    setAccount((current) => ({ ...current, [name]: value }))
    setError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    const normalizedStoreName = storeName.trim()
    const validatedSlug = validateSlug(suggestedSlug)
    const storeError = normalizedStoreName.length < 2 ? 'Informe um nome de loja com pelo menos 2 caracteres.' : validatedSlug.error

    if (storeError) {
      setStep(0)
      setError(storeError)
      return
    }

    if (step === 0) {
      changeStep(1)
      return
    }

    setPending(true)
    setError('')
    try {
      await requestAdmin('/api/admin/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeName: normalizedStoreName,
          slug: validatedSlug.slug,
          username: account.username.trim(),
          email: account.email.trim(),
          password: account.password,
          planId,
        }),
      })
      navigate('/admin?secao=visao-geral', { replace: true })
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="min-h-dvh bg-saas-bg text-saas-ink lg:grid lg:grid-cols-[minmax(0,1.04fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col">
        <header className="flex min-h-19 flex-wrap items-center justify-between gap-x-4 px-5 py-2 sm:px-9 xl:px-12">
          <Link to="/" className="rounded-md text-3xl font-extrabold tracking-tighter focus-visible:outline-saas-brand" aria-label="Vitrine, início da plataforma">vitrine<span className="text-saas-brand">.</span></Link>
          <Link to="/admin" className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-extrabold text-saas-brand hover:underline focus-visible:outline-saas-brand">Já tenho conta</Link>
        </header>
        <section className="mx-auto flex w-full max-w-145 flex-1 flex-col justify-center px-5 pt-4 pb-10 sm:px-8 sm:pb-16" aria-labelledby="register-heading">
          <ol aria-label="Etapas do cadastro" className="mb-6 grid grid-cols-2 gap-2">
            {steps.map((label, index) => (
              <li
                key={label}
                aria-current={step === index ? 'step' : undefined}
                className={'grid gap-2 text-sm font-extrabold ' + (index <= step ? 'text-saas-brand' : 'text-saas-muted')}
              >
                <span aria-hidden="true" className={'h-1 w-full rounded-full ' + (index <= step ? 'bg-saas-brand' : 'bg-saas-line')} />
                {label}
              </li>
            ))}
          </ol>
          <h1 id="register-heading" ref={heading} tabIndex={-1} className="text-[clamp(2.1rem,5vw,3.4rem)] leading-[1.02] font-extrabold tracking-[-0.065em] outline-none">
            {step === 0 ? 'Crie sua loja online' : 'Crie sua conta'}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-saas-muted">
            {step === 0 ? 'Defina o nome, o endereço e o plano da sua loja.' : 'Use estes dados para entrar no painel da sua loja.'}
          </p>
          <form onSubmit={submit} aria-busy={pending} className="mt-6 grid gap-4">
            <fieldset disabled={pending} className="grid min-w-0 gap-4 disabled:opacity-70">
              {step === 0 ? (
                <>
                  <label className={labelClass}>
                    Nome da loja
                    <input
                      className={fieldClass}
                      name="storeName"
                      value={storeName}
                      onChange={(event) => {
                        setStoreName(event.currentTarget.value)
                        setError('')
                      }}
                      placeholder="Ex.: Ateliê Sol"
                      autoComplete="organization"
                      minLength={2}
                      maxLength={60}
                      required
                    />
                  </label>
                  <label className={labelClass}>
                    Endereço da loja
                    <span className="flex min-w-0 items-center rounded-xl border border-saas-line bg-white focus-within:border-saas-brand focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-saas-brand">
                      <span className="shrink-0 border-e border-saas-line px-3 text-sm text-saas-muted" aria-hidden="true">/loja/</span>
                      <input
                        className="min-h-12 min-w-0 flex-1 rounded-e-xl px-3 text-base font-medium outline-none placeholder:text-saas-muted/75 focus-visible:outline-none"
                        name="slug"
                        value={suggestedSlug}
                        onChange={(event) => {
                          setSlugTouched(true)
                          setSlug(event.currentTarget.value.toLowerCase())
                          setError('')
                        }}
                        placeholder="atelie-sol"
                        autoCapitalize="none"
                        autoComplete="off"
                        spellCheck={false}
                        minLength={2}
                        maxLength={48}
                        required
                      />
                    </span>
                  </label>
                  <PlanOptions planId={planId} onSelect={setPlanId} />
                </>
              ) : (
                <>
                  <label className={labelClass}>
                    Seu e-mail
                    <input className={fieldClass} type="email" name="email" value={account.email} onChange={updateAccount} autoComplete="email" maxLength={254} required />
                  </label>
                  <label className={labelClass}>
                    Nome de usuário
                    <input
                      className={fieldClass}
                      name="username"
                      value={account.username}
                      onChange={updateAccount}
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      minLength={3}
                      maxLength={64}
                      pattern="[A-Za-z0-9._\-]{3,64}"
                      aria-describedby="register-username-help"
                      required
                    />
                    <span id="register-username-help" className="text-xs font-semibold text-saas-muted">Use letras sem acento, números, ponto, hífen ou sublinhado.</span>
                  </label>
                  <div className="grid gap-1.5">
                    <label htmlFor="register-password" className="text-sm font-extrabold">Senha</label>
                    <div className="relative">
                      <input
                        id="register-password"
                        className={fieldClass + ' pe-20'}
                        name="password"
                        type={passwordVisible ? 'text' : 'password'}
                        value={account.password}
                        onChange={updateAccount}
                        autoComplete="new-password"
                        minLength={10}
                        maxLength={256}
                        aria-describedby="register-password-help"
                        required
                      />
                      <button type="button" onClick={() => setPasswordVisible(!passwordVisible)} className="absolute inset-y-0 end-1 my-1 rounded-lg px-2 text-sm font-extrabold text-saas-brand hover:bg-saas-surface focus-visible:outline-saas-brand" aria-controls="register-password">
                        {passwordVisible ? 'Ocultar' : 'Mostrar'}
                      </button>
                    </div>
                    <p id="register-password-help" className="text-xs font-semibold text-saas-muted">Use pelo menos 10 caracteres.</p>
                  </div>
                  <p className="min-w-0 rounded-xl border border-saas-line bg-white px-3.5 py-3 text-sm font-semibold wrap-anywhere"><strong>{storeName.trim()}</strong><span className="mx-2 text-saas-muted">·</span>{selectedPlan.name}</p>
                </>
              )}
            </fieldset>
            {selectedPlan.monthlyPriceInCents > 0 && (
              <p className="rounded-xl bg-saas-surface px-3.5 py-3 text-sm leading-relaxed font-semibold text-saas-ink">
                Sua loja começa no plano gratuito. A ativação do plano {selectedPlan.name} será solicitada à plataforma, sem cobrança no cadastro.
              </p>
            )}
            {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-50 px-3.5 py-3 text-sm font-bold text-red-800">{error}</p>}
            <div className="grid grid-cols-1 gap-2 min-[400px]:flex">
              {step === 1 && <button type="button" className={secondaryButtonClass} onClick={() => changeStep(0)} disabled={pending}>Voltar</button>}
              <button type="submit" disabled={pending} className="saas-button-primary flex-1 focus-visible:outline-saas-brand disabled:opacity-65">
                {step === 0 ? 'Continuar' : pending ? 'Criando sua loja…' : 'Criar minha loja'}
              </button>
            </div>
          </form>
        </section>
      </div>
      <StorePreview storeName={storeName} slug={suggestedSlug} />
    </main>
  )
}
