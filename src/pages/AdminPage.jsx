import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import loginImage from '../assets/materiais.webp'
import ProductManager from '../components/admin/ProductManager.jsx'
import SiteEditor from '../components/admin/SiteEditor.jsx'
import SiteImageManager from '../components/admin/SiteImageManager.jsx'
import { requestAdmin } from '../data/adminApi.js'
import { store } from '../data/store.js'

const sessionUrl = '/api/admin/session'
const inputClass = 'min-h-12 w-full min-w-0 rounded-xl border border-line bg-paper px-3 py-2 font-medium text-title-primary'
const adminSections = [
  { id: 'produtos', to: '/admin', label: 'Produtos' },
  { id: 'loja', to: '/admin?secao=loja', label: 'Editor da loja' },
  { id: 'fotos', to: '/admin?secao=fotos', label: 'Fotos do site' },
]

function Login({ checking, initialMessage, onLogin }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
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
      onLogin(session)
    } catch (error) {
      setError(error.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col px-5 sm:px-10 lg:px-12">
        <header className="flex min-h-19 flex-wrap items-center justify-between gap-2">
          <Link to="/" className="text-3xl font-extrabold tracking-tighter" aria-label={`${store.name} — início`}>{store.wordmark}</Link>
          <Link to="/" className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-sm font-extrabold hover:border-primary hover:text-primary">Ver loja</Link>
        </header>

        <section className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12 sm:py-20" aria-labelledby="admin-login-title">
          <h1 id="admin-login-title" className="text-4xl leading-[1.02] font-extrabold tracking-tighter sm:text-5xl">Painel da loja</h1>
          <p className="mt-4 max-w-sm leading-relaxed text-subtitle-primary">Entre para gerenciar o catálogo, os textos e as fotos da loja.</p>

          {checking ? (
            <p role="status" className="mt-8 text-sm font-bold text-subtitle-primary">Verificando sessão…</p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-8 grid gap-4" aria-busy={pending}>
              <label className="grid gap-1.5 text-sm font-extrabold">
                Usuário
                <input className={inputClass} name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={120} disabled={pending} required />
              </label>
              <label className="grid gap-1.5 text-sm font-extrabold">
                Senha
                <input className={inputClass} name="password" type="password" autoComplete="current-password" maxLength={512} disabled={pending} required />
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

  return (
    <span aria-hidden="true" className="grid size-4.5 shrink-0 grid-cols-2 gap-0.5">
      <span className="rounded-xs border border-current" /><span className="rounded-xs border border-current" />
      <span className="rounded-xs border border-current" /><span className="rounded-xs border border-current" />
    </span>
  )
}

function Sidebar({ activeSection }) {
  const linkClass = 'flex min-h-12 min-w-0 items-center gap-1.5 rounded-xl px-2 py-2 text-sm leading-tight font-extrabold hover:bg-on-secondary/10 focus-visible:outline-on-secondary sm:gap-3 sm:px-3'
  return (
    <aside className="min-w-0 bg-secondary px-4 pt-4 pb-3 text-on-secondary sm:px-6 lg:sticky lg:top-0 lg:h-dvh lg:p-6">
      <Link to="/" className="inline-flex min-h-10 items-center text-3xl font-extrabold tracking-tighter focus-visible:outline-on-secondary" aria-label={`${store.name} — início`}>{store.wordmark}</Link>
      <nav aria-label="Seções do painel" className="mt-3 grid grid-cols-3 gap-1.5 lg:mt-10 lg:grid-cols-1">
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

export default function AdminPage() {
  const [searchParams] = useSearchParams()
  const [auth, setAuth] = useState({ checking: true, session: null, message: '' })
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const main = useRef(null)
  const activeSection = adminSections.find(({ id }) => id === searchParams.get('secao'))?.id ?? 'produtos'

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
    setLogoutError('')
    setAuth({ checking: false, session, message: '' })
  }

  async function logOut() {
    setLogoutError('')
    setLoggingOut(true)
    try {
      await requestAdmin(sessionUrl, { method: 'DELETE' })
      setAuth({ checking: false, session: null, message: '' })
    } catch (error) {
      if (error.status === 401) expireSession()
      else setLogoutError(error.message)
    } finally {
      setLoggingOut(false)
    }
  }

  if (!auth.session) return <Login checking={auth.checking} initialMessage={auth.message} onLogin={logIn} />

  return (
    <div className="min-h-dvh bg-surface/60 lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <a href="#admin-content" className="skip-link">Pular para o conteúdo</a>
      <Sidebar activeSection={activeSection} />
      <div className="min-w-0">
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-line bg-paper px-4 py-2 sm:px-8 lg:px-10">
          <p className="text-sm font-extrabold text-subtitle-primary">Painel da loja</p>
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-4">
            <span className="hidden max-w-44 truncate text-sm font-extrabold sm:inline" title={auth.session.username}>{auth.session.username}</span>
            <Link to="/" className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-extrabold hover:bg-surface">Ver loja</Link>
            <button type="button" className="min-h-10 rounded-full border border-line px-3 text-sm font-extrabold hover:border-primary hover:text-primary disabled:opacity-60" onClick={logOut} disabled={loggingOut}>
              {loggingOut ? 'Saindo…' : 'Sair'}
            </button>
          </div>
        </header>
        <main id="admin-content" ref={main} tabIndex={-1} className={`mx-auto px-4 py-6 outline-none sm:px-6 sm:py-8 ${activeSection === 'loja' ? 'max-w-none' : 'max-w-7xl lg:px-10'}`}>
          {logoutError && <p role="alert" className="mb-4 rounded-xl border border-primary/20 bg-paper px-4 py-3 text-sm font-bold text-primary">{logoutError}</p>}
          {activeSection === 'loja' && <SiteEditor onSessionExpired={expireSession} />}
          {activeSection === 'fotos' && <SiteImageManager onSessionExpired={expireSession} />}
          {activeSection === 'produtos' && <ProductManager onSessionExpired={expireSession} />}
        </main>
      </div>
    </div>
  )
}
