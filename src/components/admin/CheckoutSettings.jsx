import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { requestAdmin } from '../../data/adminApi.js'

const endpoint = '/api/admin/store/checkout'
const input = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 text-base'
const limits = [
  ['weightGrams', 'Peso total (g)', 1, 30000],
  ['lengthCm', 'Comprimento (cm)', 11, 100],
  ['widthCm', 'Largura (cm)', 6, 100],
  ['heightCm', 'Altura (cm)', 1, 100],
  ['maxUnits', 'Máximo de unidades', 1, 99],
]
const deliveryOptions = [
  ['pickup', 'Retirada', 'O cliente paga online e retira conforme suas instruções.'],
  ['fixed', 'Frete fixo', 'O mesmo valor é somado ao pedido para todos os CEPs.'],
  ['correios', 'Correios', 'O cliente escolhe entre os serviços retornados para o CEP.'],
]

export default function CheckoutSettings({ onSessionExpired }) {
  const [config, setConfig] = useState(null)
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    requestAdmin(endpoint, { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) {
        setConfig(result)
        setError('')
      }
    }).catch((failure) => {
      if (controller.signal.aborted) return
      if (failure.status === 401) onSessionExpired()
      else setError(failure.message)
    })
    return () => controller.abort()
  }, [attempt, onSessionExpired])

  function update(field, value) {
    setConfig((current) => ({ ...current, settings: { ...current.settings, [field]: value } }))
  }

  async function save(event) {
    event.preventDefault()
    setPending(true)
    setStatus('')
    setError('')
    try {
      const result = await requestAdmin(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(config.settings) })
      setConfig(result)
      setStatus('Configuração do checkout salva.')
    } catch (failure) {
      if (failure.status === 401) onSessionExpired()
      else setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  const settings = config?.settings
  return <section className="grid gap-6">
    <div>
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Checkout</h1>
      <p className="mt-2 max-w-xl text-subtitle-primary">Defina como o cliente paga e recebe o pedido quando compra pela vitrine.</p>
    </div>
    {error && <p role="alert" className="rounded-xl border border-primary/25 bg-paper px-4 py-3 text-sm font-bold text-primary">{error}</p>}
    {status && <p role="status" className="rounded-xl border border-line bg-paper px-4 py-3 text-sm font-bold">{status}</p>}
    {!settings && (error ? <button type="button" className="button-primary justify-self-start" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button>
      : <p role="status">Carregando configuração…</p>)}
    {settings && <form className="grid max-w-4xl gap-5 rounded-2xl border border-line bg-paper p-5 sm:p-7" onSubmit={save}>
      <fieldset disabled={pending} className="grid min-w-0 gap-6">
        <label className="flex items-start gap-3 rounded-xl border border-line bg-surface/55 px-4 py-3">
          <input type="checkbox" className="mt-1 size-4 accent-primary" checked={settings.enabled}
            disabled={!config.paymentConnected && !settings.enabled} onChange={(event) => update('enabled', event.target.checked)} />
          <span className="font-extrabold">Aceitar compras online
            <span className="mt-1 block text-sm font-medium text-subtitle-primary">Exibe o botão de checkout na sacola quando o Mercado Pago está conectado.</span>
          </span>
        </label>
        {!config.paymentConnected && <p className="text-sm text-subtitle-primary">Conecte o Mercado Pago em <Link to="/admin?secao=integracoes" className="font-extrabold text-primary underline">Integrações</Link> para ativar.</p>}
        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="mb-3 text-lg font-extrabold">Modo de entrega</legend>
          {deliveryOptions.map(([mode, label, details]) => <label key={mode} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line p-3 has-checked:border-primary has-disabled:cursor-default has-disabled:opacity-65">
            <input type="radio" className="mt-1 accent-primary" name="delivery-mode" checked={settings.mode === mode}
              disabled={mode === 'correios' && !config.correiosAllowed} onChange={() => update('mode', mode)} />
            <span className="text-sm font-extrabold">{label}
              <span className="mt-1 block font-medium leading-relaxed text-subtitle-primary">{mode === 'correios' && !config.correiosAllowed ? 'Disponível nos planos Crescer e Pro.' : details}</span>
            </span>
          </label>)}
        </fieldset>
        {settings.mode === 'pickup' && <label className="grid gap-1.5 text-sm font-extrabold">Instruções para retirada
          <textarea className={`${input} min-h-22 py-2`} maxLength={240} value={settings.pickupInstructions}
            onChange={(event) => update('pickupInstructions', event.target.value)} placeholder="Endereço e horário de retirada" />
        </label>}
        {settings.mode === 'fixed' && <label className="grid max-w-xs gap-1.5 text-sm font-extrabold">Valor do frete em R$
          <input type="number" className={input} min="0" max="10000" step="0.01" required value={settings.fixedPriceInCents === '' ? '' : settings.fixedPriceInCents / 100}
            onChange={(event) => update('fixedPriceInCents', event.target.value === '' ? '' : Math.round(Number(event.target.value) * 100))} />
        </label>}
        {settings.mode === 'correios' && <div className="grid gap-3">
          {!config.correiosConnected && <p className="text-sm leading-relaxed text-subtitle-primary">Configure o contrato dos Correios em <Link to="/admin?secao=integracoes" className="font-extrabold text-primary underline">Integrações</Link>.</p>}
          <p className="text-sm leading-relaxed text-subtitle-primary">Use peso e medidas da embalagem pronta. O checkout aceita pedidos que caibam em uma embalagem até o máximo de unidades informado.</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {limits.map(([field, label, min, max]) => <label key={field} className="grid gap-1.5 text-sm font-extrabold">{label}
              <input type="number" className={input} min={min} max={max} required value={settings[field]}
                onChange={(event) => update(field, event.target.value === '' ? '' : Number(event.target.value))} />
            </label>)}
          </div>
        </div>}
      </fieldset>
      <button type="submit" className="button-primary justify-self-start disabled:opacity-50" disabled={pending}>{pending ? 'Salvando…' : 'Salvar checkout'}</button>
    </form>}
  </section>
}
