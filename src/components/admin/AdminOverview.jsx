import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { findPlan, planAllows } from '../../../shared/plans.js'
import { requestAdmin } from '../../data/adminApi.js'
import { formatPrice } from '../../data/store.js'

const smallLinkClass = 'inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-extrabold hover:border-primary hover:text-primary'
const surface = 'min-w-0 rounded-2xl border border-line bg-paper p-5'
const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' })
const stages = { pending: 'Aguardando', confirmed: 'Confirmado', completed: 'Concluído', cancelled: 'Cancelado' }

export default function AdminOverview({ store, onSessionExpired }) {
  const [period, setPeriod] = useState(30)
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState(null)
  const supportsLong = planAllows(store.planId, 'longReport')

  useEffect(() => {
    const controller = new AbortController()
    requestAdmin(`/api/admin/dashboard?dias=${period}`, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setResult({ period, data, error: '' })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.status === 401) onSessionExpired()
        else setResult({ period, data: null, error: error.message })
      })
    return () => controller.abort()
  }, [onSessionExpired, period, revision])

  const data = result?.period === period ? result.data : null
  const error = result?.period === period ? result.error : ''
  const cards = [
    ['Valor dos pedidos pagos', data ? formatPrice(data.received / 100) : '—'],
    ['Pedidos recebidos', data?.total ?? '—'],
    ['Pedidos em aberto', data?.open ?? '—'],
    ['Produtos no catálogo', data?.productCount ?? '—'],
  ]
  const tasks = [
    ['Cadastrar produtos', 'produtos', Boolean(data?.productCount)],
    ['Conectar Mercado Pago', 'integracoes', data?.mercadoPagoConnected],
    ['Configurar checkout', 'checkout', data?.checkoutEnabled],
  ]

  return <section className="grid gap-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow mb-2">{findPlan(store.planId)?.name || 'Início'}</p>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Visão geral</h1>
        <p className="mt-2 text-sm leading-relaxed text-subtitle-primary sm:text-base">Acompanhe os pedidos e a configuração da sua loja.</p>
      </div>
      <label className="grid gap-1.5 text-sm font-bold">Período de pedidos
        <select className="min-h-11 rounded-xl border border-line bg-paper px-3" value={period} onChange={(event) => setPeriod(Number(event.target.value))}>
          <option value="7">Últimos 7 dias</option>
          <option value="30">Últimos 30 dias</option>
          {supportsLong && <option value="90">Últimos 90 dias</option>}
        </select>
      </label>
    </div>
    {error && <div className={`${surface} flex flex-wrap items-center gap-3`}>
      <p role="alert" className="text-sm font-bold text-primary">{error}</p>
      <button type="button" className={smallLinkClass} onClick={() => setRevision((value) => value + 1)}>Tentar novamente</button>
    </div>}
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {cards.map(([label, value]) => <div key={label} className={surface}>
        <dt className="text-sm font-bold text-subtitle-primary">{label}</dt>
        <dd className="mt-2 text-xl font-extrabold wrap-anywhere tabular-nums sm:text-3xl">{value}</dd>
      </div>)}
    </dl>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <section className={surface} aria-labelledby="overview-orders">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="overview-orders" className="text-xl font-extrabold">Pedidos recentes</h2>
          <Link className={smallLinkClass} to="/admin?secao=pedidos">Ver pedidos</Link>
        </div>
        {data?.recent.length ? <ul className="mt-3 divide-y divide-line">
          {data.recent.map((order) => <li key={order.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
            <div className="min-w-0">
              <p className="font-extrabold wrap-anywhere">{order.customerName}</p>
              <p className="mt-1 text-sm text-subtitle-primary">#{order.id.slice(0, 8).toUpperCase()} · {day.format(order.createdAt)} · {stages[order.status]}</p>
            </div>
            <div className="text-end">
              <p className="text-sm font-extrabold tabular-nums">{formatPrice(order.totalInCents / 100)}</p>
              <p className="mt-1 text-sm text-subtitle-primary">{order.paymentStatus === 'paid' ? 'Pago' : 'Pagamento pendente'}</p>
            </div>
          </li>)}
        </ul> : <p role="status" className="mt-4 text-sm text-subtitle-primary">
          {data ? 'Nenhum pedido no período selecionado.' : error ? 'Dados temporariamente indisponíveis.' : 'Carregando pedidos…'}
        </p>}
      </section>
      <section className={surface} aria-labelledby="overview-checklist">
        <h2 id="overview-checklist" className="text-xl font-extrabold">Configuração da loja</h2>
        <ul className="mt-4 grid gap-3">
          {tasks.map(([label, section, done]) => <li key={section} className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
            <Link to={`/admin?secao=${section}`} className="text-sm font-extrabold hover:text-primary hover:underline">{label}</Link>
            {data && <span className="shrink-0 rounded-full bg-surface px-2 py-1 text-xs font-bold">{done ? 'Concluído' : 'Pendente'}</span>}
          </li>)}
        </ul>
        {store.planId === 'pro' && <a className={`${smallLinkClass} mt-4`} href="/api/admin/orders/export" download>Exportar pedidos em CSV</a>}
      </section>
    </div>
  </section>
}
