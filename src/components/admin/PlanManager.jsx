import { useState } from 'react'
import { plans, findPlan } from '../../../shared/plans.js'
import { requestAdmin } from '../../data/adminApi.js'
import { formatPrice } from '../../data/store.js'

export default function PlanManager({ store, role, onStoreUpdated, onSessionExpired }) {
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function changePlan(planId, operation) {
    setPending(true)
    setMessage('')
    setError('')
    try {
      const result = await requestAdmin('/api/admin/store/plan', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planId, operation }),
      })
      onStoreUpdated(result.store)
      setMessage(operation === 'activate' ? 'Acesso da loja atualizado.' : planId ? 'Solicitação enviada à administração da plataforma.' : 'Solicitação removida.')
    } catch (failure) {
      if (failure.status === 401) onSessionExpired()
      else setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return <section className="grid gap-6">
    <div>
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Plano da loja</h1>
      <p className="mt-3 text-subtitle-primary">Plano atual <strong className="text-title-primary">{findPlan(store.planId)?.name}</strong>. Os planos pagos são ativados pela administração.</p>
    </div>
    {store.requestedPlanId && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paper p-4">
      <p className="text-sm font-bold">Solicitação de {findPlan(store.requestedPlanId)?.name} em aberto</p>
      <button type="button" disabled={pending} onClick={() => changePlan(null, 'request')} className="min-h-10 rounded-full border border-line px-4 text-sm font-bold hover:border-primary hover:text-primary">Cancelar solicitação</button>
    </div>}
    {message && <p role="status" className="rounded-xl border border-line bg-paper px-4 py-3 text-sm font-bold">{message}</p>}
    {error && <p role="alert" className="rounded-xl border border-primary/25 bg-paper px-4 py-3 text-sm font-bold text-primary">{error}</p>}
    <div className="grid gap-4 md:grid-cols-3">
      {plans.map((plan) => {
        const active = store.planId === plan.id
        const requested = store.requestedPlanId === plan.id
        const canRequest = plan.id !== 'inicio' && !requested
        const isAdmin = role === 'platform_admin'
        return <article key={plan.id} className={`flex flex-col rounded-2xl border bg-paper p-5 ${active ? 'border-primary' : 'border-line'}`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold">{plan.name}</h2>
            {active && <span className="rounded-full bg-surface px-2 py-1 text-xs font-bold">Ativo</span>}
            {requested && <span className="rounded-full bg-surface px-2 py-1 text-xs font-bold">Solicitado</span>}
          </div>
          <p className="mt-3 text-3xl font-extrabold">{formatPrice(plan.monthlyPriceInCents / 100)}<span className="text-sm font-bold"> / mês</span></p>
          <ul className="mt-4 grid gap-2 pb-5 text-sm leading-relaxed text-subtitle-primary">
            {plan.features.map((feature) => <li key={feature} className="border-s-2 border-line ps-2">{feature}</li>)}
          </ul>
          {!active && (isAdmin || canRequest) && <button type="button" disabled={pending} className="button-primary mt-auto disabled:opacity-55"
            onClick={() => changePlan(plan.id, isAdmin ? 'activate' : 'request')}>
            {isAdmin ? 'Ativar neste plano' : 'Solicitar plano'}
          </button>}
        </article>
      })}
    </div>
  </section>
}
