import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { planAllows } from '../../shared/plans.js'
import { normalizeSlug } from '../../shared/storeDomain.js'
import loginImage from '../assets/materiais.webp'
import AdminDialog from '../components/admin/AdminDialog.jsx'
import AdminOverview from '../components/admin/AdminOverview.jsx'
import CheckoutSettings from '../components/admin/CheckoutSettings.jsx'
import OrderManager from '../components/admin/OrderManager.jsx'
import PlanManager from '../components/admin/PlanManager.jsx'
import ProductManager from '../components/admin/ProductManager.jsx'
import SiteEditor from '../components/admin/SiteEditor.jsx'
import SiteImageManager from '../components/admin/SiteImageManager.jsx'
import StoreDomainManager from '../components/admin/StoreDomainManager.jsx'
import StoreIntegrationsManager from '../components/admin/StoreIntegrationsManager.jsx'
import StoreSettingsManager from '../components/admin/StoreSettingsManager.jsx'
import { requestAdmin } from '../data/adminApi.js'

const sessionUrl = '/api/admin/session'
const activeStoreUrl = '/api/admin/active-store'
const storesUrl = '/api/admin/stores'
const inputClass = 'min-h-12 w-full min-w-0 rounded-xl border border-line bg-paper px-3 py-2 font-medium text-title-primary'
const adminSections = [
  { id: 'visao-geral', to: '/admin', label: 'Visão geral' },
  { id: 'pedidos', to: '/admin?secao=pedidos', label: 'Pedidos' },
  { id: 'produtos', to: '/admin?secao=produtos', label: 'Produtos' },
  { id: 'checkout', to: '/admin?secao=checkout', label: 'Checkout' },
  { id: 'loja', to: '/admin?secao=loja', label: 'Editor da loja' },
  { id: 'fotos', to: '/admin?secao=fotos', label: 'Fotos do site' },
  { id: 'aparencia', to: '/admin?secao=aparencia', label: 'Loja e contato' },
  { id: 'dominio', to: '/admin?secao=dominio', label: 'Domínio' },
  { id: 'integracoes', to: '/admin?secao=integracoes', label: 'Integrações' },
  { id: 'plano', to: '/admin?secao=plano', label: 'Plano da loja' },
]

function AuthScreen({ checking, initialMessage, onAuthenticated }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleLoginSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const { username, password } = Object.fromEntries(new FormData(form))
    setPending(true)
    setError('')
    try {
      const session = await requestAdmin(sessionUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      })
      form.reset()
      onAuthenticated(session)
    } catch (err) {
      setError(err.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="grid min-h-dvh bg-paper lg:grid-cols-2">
      <div className="flex min-w-0 flex-col px-5 sm:px-10 lg:px-12">
        <header className="flex min-h-19 flex-wrap items-center justify-between gap-2">
          <Link to="/" className="text-3xl font-extrabold tracking-tighter" aria-label="Vitrine — início da plataforma">vitrine.</Link>
          <Link to="/criar-loja" className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-extrabold hover:border-primary hover:text-primary">Criar loja</Link>
        </header>
        <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10 sm:py-16" aria-labelledby="admin-login-title">
          <h1 id="admin-login-title" className="text-4xl leading-tight font-extrabold tracking-tighter sm:text-5xl">Painel da loja</h1>
          <p className="mt-3 leading-relaxed text-subtitle-primary">Entre para acompanhar vendas, adicionar produtos e configurar sua loja.</p>
          {checking ? (
            <p role="status" className="mt-8 text-sm font-bold text-subtitle-primary">Verificando sessão…</p>
          ) : (
            <form onSubmit={handleLoginSubmit} className="mt-7 grid gap-4" aria-busy={pending}>
              <label className="grid gap-1.5 text-sm font-extrabold">
                Usuário ou e-mail
                <input className={inputClass} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={254} disabled={pending} required />
              </label>
              <label className="grid gap-1.5 text-sm font-extrabold">
                Senha
                <input className={inputClass} name="password" type="password" autoComplete="current-password" maxLength={256} disabled={pending} required />
              </label>
              {(error || initialMessage) && <p role="alert" className="rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm font-bold text-primary">{error || initialMessage}</p>}
              <button className="button-primary mt-1 w-full disabled:opacity-60" type="submit" disabled={pending}>
                {pending ? 'Entrando…' : 'Entrar no painel'}
              </button>
            </form>
          )}
        </section>
      </div>
      <div className="relative hidden bg-secondary lg:block">
        <img src={loginImage} alt="" className="absolute inset-0 size-full object-cover" />
      </div>
    </main>
  )
}

function SectionIcon({ section }) {
  if (section === 'visao-geral' || section === 'checkout' || section === 'plano') {
    const drawing = {
      'visao-geral': 'M3 16h14M5 13V9m5 4V5m5 8V7',
      checkout: 'M3 6h14v9H3zm0 3h14m-11 3h2',
      plano: 'm10 3 6 3v7l-6 4-6-4V6zm-6 3 6 4 6-4m-6 4v7',
    }
    return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4.5 shrink-0">
      <path strokeLinecap="round" strokeLinejoin="round" d={drawing[section]} />
    </svg>
  }

  if (section === 'pedidos') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4.5 shrink-0">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 3h10v14l-3-2-2 2-2-2-3 2V3Zm3 4h4m-4 4h4" />
      </svg>
    )
  }

  if (section === 'integracoes') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4.5 shrink-0">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 3v4m6-4v4M5 7h10v2a5 5 0 0 1-10 0V7Zm5 7v3" />
      </svg>
    )
  }

  if (section === 'fotos') {
    return (
      <span aria-hidden="true" className="relative size-4.5 shrink-0 overflow-hidden rounded-sm border border-current">
        <span className="absolute top-0.5 end-0.5 size-1 rounded-full bg-current" />
        <span className="absolute -bottom-1 start-0.5 size-2 rotate-45 rounded-xs bg-current" />
      </span>
    )
  }

  if (section === 'loja') {
    return (
      <span aria-hidden="true" className="grid size-4.5 shrink-0 grid-cols-[1fr_2fr] overflow-hidden rounded-sm border border-current">
        <span className="border-e border-current" />
        <span className="mt-1 border-t border-current" />
      </span>
    )
  }

  if (section === 'aparencia') {
    return (
      <span aria-hidden="true" className="relative size-4.5 shrink-0 rounded-full border border-current">
        <span className="absolute inset-1 rounded-full bg-current" />
      </span>
    )
  }

  if (section === 'dominio') {
    return (
      <span aria-hidden="true" className="grid size-4.5 shrink-0 place-items-center rounded-full border border-current">
        <span className="h-full w-1.5 rounded-full border-x border-current" />
      </span>
    )
  }

  return (
    <span aria-hidden="true" className="grid size-4.5 shrink-0 grid-cols-2 gap-0.5">
      <span className="rounded-xs border border-current" /><span className="rounded-xs border border-current" />
      <span className="rounded-xs border border-current" /><span className="rounded-xs border border-current" />
    </span>
  )
}

function Sidebar({ activeSection, activeStore, stores, role, switchingStore, onSelectStore, onOpenNewStore }) {
  const linkClass = 'flex min-h-12 min-w-0 items-center gap-1.5 rounded-xl px-2 py-2 text-sm leading-tight font-extrabold hover:bg-on-secondary/10 focus-visible:outline-on-secondary sm:gap-3 sm:px-3'
  const canCreateStore = role === 'platform_admin'
  const canSwitchStore = canCreateStore || stores.length > 1

  return (
    <aside className="min-w-0 bg-secondary px-4 pt-4 pb-3 text-on-secondary sm:px-6 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:p-6">
      <Link to="/" className="inline-flex min-h-10 items-center text-3xl font-extrabold tracking-tighter focus-visible:outline-on-secondary" aria-label="Vitrine — início da plataforma">
        vitrine.
      </Link>

      {canSwitchStore ? (
        <div className="mt-4 grid gap-2 rounded-2xl border border-on-secondary/15 bg-on-secondary/6 p-3">
          <label className="grid gap-1 text-[0.7rem] font-extrabold tracking-wider text-subtitle-secondary uppercase">
            <span>Loja ativa</span>
            <select
              className="min-h-9 w-full rounded-lg border border-on-secondary/20 bg-secondary px-2 text-sm font-extrabold text-on-secondary"
              value={activeStore.id}
              disabled={switchingStore}
              onChange={(event) => onSelectStore(event.target.value)}
            >
              {stores.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.slug}){item.requestedPlanId ? ' · plano solicitado' : ''}
                </option>
              ))}
            </select>
          </label>
          {canCreateStore && (
            <button
              type="button"
              onClick={onOpenNewStore}
              className="min-h-9 rounded-lg border border-on-secondary/25 px-2.5 text-xs font-extrabold text-on-secondary hover:bg-on-secondary/10"
            >
              + Nova loja
            </button>
          )}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border border-on-secondary/15 bg-on-secondary/6 p-3 text-sm font-extrabold">
          {activeStore.name}
        </p>
      )}

      <nav aria-label="Seções do painel" className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:mt-6 lg:grid-cols-1">
        {adminSections.map(({ id, to, label }) => (
          <Link
            key={id}
            to={to}
            className={`${linkClass} ${id === activeSection ? 'bg-on-secondary/12' : 'text-subtitle-secondary'}`}
            aria-current={id === activeSection ? 'page' : undefined}
          >
            <SectionIcon section={id} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </aside>
  )
}

function CreateStoreDialog({ open, onDismiss, onCreated, onSessionExpired }) {
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  const suggestedSlug = slugTouched ? slug : normalizeSlug(name)

  function handleClose() {
    if (pending) return
    setError('')
    onDismiss()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const session = await requestAdmin(storesUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), slug: suggestedSlug }),
      })
      setName('')
      setSlug('')
      setSlugTouched(false)
      onCreated(session)
    } catch (err) {
      if (err.status === 401) onSessionExpired()
      else setError(err.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <AdminDialog open={open} title="Criar nova loja" onDismiss={handleClose}>
      <form onSubmit={handleSubmit} className="grid gap-4" aria-busy={pending}>
        <label className="grid gap-1.5 text-sm font-bold">
          <span>Nome da loja</span>
          <input
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex. Casa Clara"
            minLength={2}
            maxLength={60}
            data-initial-focus
            disabled={pending}
            required
          />
        </label>
        <label className="grid gap-1.5 text-sm font-bold">
          <span>Endereço na plataforma (slug)</span>
          <input
            className={inputClass}
            value={suggestedSlug}
            onChange={(event) => {
              setSlugTouched(true)
              setSlug(event.target.value.toLowerCase())
            }}
            placeholder="casa-clara"
            minLength={2}
            maxLength={48}
            disabled={pending}
            required
          />
          <span className="text-xs font-medium text-subtitle-primary">
            Acesso na plataforma: <strong className="break-all">/loja/{suggestedSlug || 'nova-loja'}</strong>
          </span>
        </label>
        {error && <p role="alert" className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-semibold text-primary">{error}</p>}
        <div className="mt-2 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={handleClose} disabled={pending} className="min-h-11 rounded-full border border-line px-4 text-sm font-bold hover:border-primary hover:text-primary">
            Cancelar
          </button>
          <button type="submit" disabled={pending} className="button-primary disabled:opacity-60">
            {pending ? 'Criando…' : 'Criar loja'}
          </button>
        </div>
      </form>
    </AdminDialog>
  )
}

export default function AdminPage() {
  const [searchParams] = useSearchParams()
  const [auth, setAuth] = useState({ checking: true, session: null, message: '' })
  const [loggingOut, setLoggingOut] = useState(false)
  const [switchingStore, setSwitchingStore] = useState(false)
  const [newStoreOpen, setNewStoreOpen] = useState(false)
  const [actionError, setActionError] = useState('')
  const main = useRef(null)
  const activeSection = adminSections.find(({ id }) => id === searchParams.get('secao'))?.id ?? 'visao-geral'

  useEffect(() => {
    const controller = new AbortController()
    requestAdmin(sessionUrl, { signal: controller.signal }).then((session) => {
      if (!controller.signal.aborted) setAuth({ checking: false, session, message: '' })
    }).catch((error) => {
      if (!controller.signal.aborted) {
        setAuth({ checking: false, session: null, message: error.status === 401 ? '' : error.message })
      }
    })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (auth.session) main.current?.focus()
  }, [auth.session])

  const expireSession = useCallback(() => {
    setAuth({ checking: false, session: null, message: 'Sua sessão expirou. Entre novamente.' })
  }, [])

  function logIn(session) {
    setActionError('')
    setAuth({ checking: false, session, message: '' })
  }

  function updateActiveStore(nextStore) {
    setAuth((current) => {
      if (!current.session) return current
      return {
        ...current,
        session: {
          ...current.session,
          activeStore: nextStore,
          stores: current.session.stores.map((item) => item.id === nextStore.id ? nextStore : item),
        },
      }
    })
  }

  async function selectStore(storeId) {
    if (!auth.session || storeId === auth.session.activeStore.id) return
    setActionError('')
    setSwitchingStore(true)
    try {
      const nextSession = await requestAdmin(activeStoreUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId }),
      })
      setAuth({ checking: false, session: nextSession, message: '' })
    } catch (error) {
      if (error.status === 401) expireSession()
      else setActionError(error.message)
    } finally {
      setSwitchingStore(false)
    }
  }

  function handleStoreCreated(nextSession) {
    setNewStoreOpen(false)
    setActionError('')
    setAuth({ checking: false, session: nextSession, message: '' })
  }

  async function logOut() {
    setActionError('')
    setLoggingOut(true)
    try {
      await requestAdmin(sessionUrl, { method: 'DELETE' })
      setAuth({ checking: false, session: null, message: '' })
    } catch (error) {
      if (error.status === 401) expireSession()
      else setActionError(error.message)
    } finally {
      setLoggingOut(false)
    }
  }

  if (!auth.session) {
    return (
      <AuthScreen
        checking={auth.checking}
        initialMessage={auth.message}
        onAuthenticated={logIn}
      />
    )
  }

  const { activeStore, stores } = auth.session
  const role = auth.session.role
  const storefrontRoute = `/loja/${activeStore.slug}`
  const domainSummary = activeStore.domainMode === 'custom' && activeStore.customDomain
    ? activeStore.customDomain
    : `/loja/${activeStore.slug}`

  return (
    <div className="min-h-dvh bg-surface/60 lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a href="#admin-content" className="skip-link">Pular para o conteúdo</a>
      <Sidebar
        activeSection={activeSection}
        activeStore={activeStore}
        stores={stores}
        role={role}
        switchingStore={switchingStore}
        onSelectStore={selectStore}
        onOpenNewStore={() => setNewStoreOpen(true)}
      />
      <div className="min-w-0">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-line bg-paper px-4 py-2 sm:px-8 lg:px-10">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <p className="text-sm font-extrabold text-title-primary">{activeStore.name}</p>
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold text-subtitle-primary">
              {domainSummary}
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
            <span className="hidden max-w-44 truncate text-sm font-extrabold sm:inline" title={auth.session.username}>{auth.session.username}</span>
            <Link to={storefrontRoute} className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-extrabold hover:bg-surface">Ver loja</Link>
            <button type="button" className="min-h-10 rounded-full border border-line px-3 text-sm font-extrabold hover:border-primary hover:text-primary disabled:opacity-60" onClick={logOut} disabled={loggingOut}>
              {loggingOut ? 'Saindo…' : 'Sair'}
            </button>
          </div>
        </header>
        <main id="admin-content" ref={main} tabIndex={-1} className={`mx-auto px-4 py-6 outline-none sm:px-6 sm:py-8 ${activeSection === 'loja' ? 'max-w-none' : 'max-w-7xl lg:px-10'}`}>
          {actionError && <p role="alert" className="mb-4 rounded-xl border border-primary/20 bg-paper px-4 py-3 text-sm font-bold text-primary">{actionError}</p>}
          {activeSection === 'visao-geral' && <AdminOverview key={`${activeStore.id}:${activeStore.planId}`} store={activeStore} onSessionExpired={expireSession} />}
          {activeSection === 'checkout' && <CheckoutSettings key={activeStore.id} onSessionExpired={expireSession} />}
          {activeSection === 'plano' && <PlanManager key={activeStore.id} store={activeStore} role={role}
            onStoreUpdated={updateActiveStore} onSessionExpired={expireSession} />}
          {activeSection === 'loja' && (
            <SiteEditor
              key={activeStore.id}
              activeStore={activeStore}
              onStoreUpdated={updateActiveStore}
              onSessionExpired={expireSession}
            />
          )}
          {activeSection === 'fotos' && <SiteImageManager key={activeStore.id} onSessionExpired={expireSession} />}
          {activeSection === 'produtos' && <ProductManager key={activeStore.id} onSessionExpired={expireSession} />}
          {activeSection === 'pedidos' && <OrderManager key={activeStore.id} onSessionExpired={expireSession} />}
          {activeSection === 'integracoes' && <StoreIntegrationsManager key={activeStore.id} onUnauthorized={expireSession} />}
          {activeSection === 'aparencia' && (
            <StoreSettingsManager
              key={activeStore.id}
              activeStore={activeStore}
              onStoreUpdated={updateActiveStore}
              onSessionExpired={expireSession}
            />
          )}
          {activeSection === 'dominio' && (planAllows(activeStore.planId, 'customDomain') ? (
            <StoreDomainManager
              key={activeStore.id}
              activeStore={activeStore}
              onStoreUpdated={updateActiveStore}
              onSessionExpired={expireSession}
            />
          ) : (
            <section className="rounded-2xl border border-line bg-paper p-5 sm:p-7">
              <h1 className="text-3xl font-extrabold">Domínio da loja</h1>
              <p className="mt-3 wrap-anywhere text-subtitle-primary">Sua loja está no endereço <strong>{storefrontRoute}</strong>. Domínio próprio está nos planos Crescer e Pro.</p>
              <Link className="button-primary mt-4" to="/admin?secao=plano">Ver planos</Link>
            </section>
          ))}
        </main>
      </div>
      {role === 'platform_admin' && (
        <CreateStoreDialog
          open={newStoreOpen}
          onDismiss={() => setNewStoreOpen(false)}
          onCreated={handleStoreCreated}
          onSessionExpired={expireSession}
        />
      )}
    </div>
  )
}
