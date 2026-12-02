import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { requestAdmin } from '../../data/adminApi.js'
import { formatPrice } from '../../data/store.js'
import AdminDialog from './AdminDialog.jsx'

const integrationsUrl = '/api/admin/integrations'
const secondaryButtonClass = 'inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-paper px-4 py-2 text-center text-sm font-extrabold hover:border-primary hover:text-primary disabled:opacity-55'
const fieldClass = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 py-2 text-base font-medium text-title-primary disabled:opacity-65'
const servicesLimit = 5
const jsonHeaders = { 'Content-Type': 'application/json' }

function FormField({ label, ...inputProps }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-bold">
      <span>{label}</span>
      <input {...inputProps} className={fieldClass} required />
    </label>
  )
}

function IntegrationBadge({ enabled, children }) {
  return (
    <span className={enabled
      ? 'rounded-full bg-secondary px-3 py-1 text-sm font-bold text-on-secondary'
      : 'rounded-full bg-surface px-3 py-1 text-sm font-bold text-subtitle-primary'}>
      {children}
    </span>
  )
}

function getOAuthFeedback(outcome) {
  if (outcome === 'connected') {
    return { message: 'Conta do Mercado Pago conectada.', requiresConnection: true }
  }
  if (outcome === 'error') {
    return { error: true, message: 'A autorização do Mercado Pago não foi concluída. Tente conectar novamente.' }
  }
  return null
}

function MercadoPagoCard({ data, pending, onConnect, onDisconnect }) {
  const hasAuthorization = data.connected || Boolean(data.userId)
  const status = data.connected ? 'Conectado' : hasAuthorization ? 'Autorização expirada' : 'Desconectado'

  return (
    <article className="grid content-start gap-4 rounded-3xl border border-line bg-paper p-5 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-subtitle-primary">Pagamentos</p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight">Mercado Pago</h2>
        </div>
        <IntegrationBadge enabled={data.connected}>{status}</IntegrationBadge>
      </header>
      <p className="text-sm leading-relaxed text-subtitle-primary">
        Autorize a conta que vai receber os pagamentos da loja. Use a página do Mercado Pago para entrar e informar CPF ou CNPJ, se solicitado.
      </p>
      {data.userId && (
        <p className="rounded-xl bg-surface/65 px-3 py-2 text-sm font-bold break-words">
          Conta vinculada {data.userId}
        </p>
      )}
      {!data.available && (
        <p className="rounded-xl bg-surface/65 px-3 py-2 text-sm text-subtitle-primary">
          A conexão fica disponível após a configuração do Mercado Pago na plataforma.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {data.available && (
          <button type="button" className="button-primary disabled:opacity-60" disabled={Boolean(pending)} onClick={onConnect}>
            {pending === 'connect' ? 'Abrindo Mercado Pago…' : hasAuthorization ? 'Reconectar conta' : 'Conectar Mercado Pago'}
          </button>
        )}
        {hasAuthorization && (
          <button type="button" className={secondaryButtonClass} disabled={Boolean(pending)} onClick={onDisconnect}>
            Desconectar
          </button>
        )}
      </div>
    </article>
  )
}

function CorreiosForm({ data, pending, onSave, onCancel }) {
  const saving = pending === 'save-correios'
  const disabled = Boolean(pending)
  const [services, setServices] = useState(() => data.servicos.length
    ? data.servicos.map((service) => ({ ...service, id: service.code }))
    : [{ id: 'initial', code: '', label: '' }])

  function addService() {
    const id = crypto.randomUUID()
    setServices((current) => [...current, { id, code: '', label: '' }])
  }

  function updateService(id, field, value) {
    setServices((current) => current.map((service) => (
      service.id === id ? { ...service, [field]: value } : service
    )))
  }

  function handleSubmit(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    onSave({
      accessKey: fields.get('accessKey').trim(),
      cepOrigem: fields.get('cepOrigem').replace(/\D/g, ''),
      servicos: services.map(({ code, label }) => ({ code, label: label.trim() })),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 border-t border-line pt-4" aria-busy={saving}>
      <fieldset className="grid min-w-0 gap-4" disabled={disabled}>
        <FormField
          label="Chave de subdelegação CWS"
          name="accessKey"
          type="password"
          autoComplete="new-password"
          spellCheck={false}
          minLength={20}
          maxLength={512}
        />
        <FormField
          label="CEP de origem"
          name="cepOrigem"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={data.cepOrigem}
          pattern={'[0-9]{5}-?[0-9]{3}'}
          maxLength={9}
          placeholder="00000-000"
        />
        <fieldset className="grid min-w-0 gap-2 rounded-2xl border border-line p-3">
          <legend className="px-1 text-sm font-bold">Serviços do contrato</legend>
          {services.map(({ id, code, label }, index) => (
            <div key={id} className="grid gap-2 sm:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)]">
              <FormField
                label={'Código ' + (index + 1)}
                value={code}
                inputMode="numeric"
                pattern="[0-9]{5}"
                maxLength={5}
                onChange={(event) => updateService(id, 'code', event.target.value)}
              />
              <FormField
                label={'Nome ' + (index + 1)}
                value={label}
                minLength={2}
                maxLength={40}
                placeholder="Ex.: SEDEX"
                onChange={(event) => updateService(id, 'label', event.target.value)}
              />
              {services.length > 1 && (
                <button
                  className="min-h-10 justify-self-start text-sm font-bold text-primary underline-offset-4 hover:underline sm:col-span-2"
                  type="button"
                  onClick={() => setServices((current) => current.filter((service) => service.id !== id))}
                >
                  Remover serviço {index + 1}
                </button>
              )}
            </div>
          ))}
          {services.length < servicesLimit && (
            <button type="button" className={'mt-1 justify-self-start ' + secondaryButtonClass} onClick={addService}>
              Adicionar serviço
            </button>
          )}
        </fieldset>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="button-primary disabled:opacity-60" disabled={disabled}>
          {saving ? 'Salvando…' : 'Salvar Correios'}
        </button>
        <button type="button" className={secondaryButtonClass} onClick={onCancel} disabled={disabled}>Cancelar</button>
      </div>
    </form>
  )
}

function CorreiosQuote({ onUnauthorized }) {
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  async function getQuote(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    setResult(null)
    try {
      const response = await requestAdmin(integrationsUrl + '/correios/quote', {
        method: 'POST',
        headers: jsonHeaders,
        body: JSON.stringify({
          cepDestino: fields.get('cepDestino').replace(/\D/g, ''),
          pesoGramas: Number(fields.get('pesoGramas')),
          comprimentoCm: Number(fields.get('comprimentoCm')),
          larguraCm: Number(fields.get('larguraCm')),
          alturaCm: Number(fields.get('alturaCm')),
        }),
      })
      setResult(response)
    } catch (failure) {
      if (failure.status === 401) onUnauthorized?.()
      else setError(failure.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <details className="rounded-2xl border border-line px-4 py-3">
      <summary className="cursor-pointer font-extrabold">Testar cotação de frete</summary>
      <form className="mt-3 grid gap-3" onSubmit={getQuote} aria-busy={pending}>
        <fieldset className="grid min-w-0 grid-cols-2 gap-3" disabled={pending}>
          <FormField label="CEP de destino" name="cepDestino" inputMode="numeric" pattern={'[0-9]{5}-?[0-9]{3}'} maxLength={9} placeholder="00000-000" />
          <FormField label="Peso (g)" name="pesoGramas" type="number" min={1} max={30000} step={1} />
          <FormField label="Comprimento (cm)" name="comprimentoCm" type="number" min={11} max={100} step={1} />
          <FormField label="Largura (cm)" name="larguraCm" type="number" min={6} max={100} step={1} />
          <FormField label="Altura (cm)" name="alturaCm" type="number" min={1} max={100} step={1} />
        </fieldset>
        <button type="submit" className={secondaryButtonClass + ' justify-self-start'} disabled={pending}>
          {pending ? 'Consultando…' : 'Consultar frete'}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm font-bold text-primary">{error}</p>}
      <div aria-live="polite">
        {result && (
          <ul className="mt-3 grid gap-2 text-sm">
            {result.quotes.map(({ code, label, priceInCents, deliveryDays }) => (
              <li key={code} className="flex flex-wrap justify-between gap-1 rounded-xl bg-surface/65 px-3 py-2">
                <strong>{label}</strong>
                <span>{formatPrice(priceInCents / 100)} · {deliveryDays} {deliveryDays === 1 ? 'dia útil' : 'dias úteis'}</span>
              </li>
            ))}
            {result.unavailable.map(({ code, label }) => (
              <li key={code} className="rounded-xl bg-surface/65 px-3 py-2 text-subtitle-primary">{label} indisponível para esta cotação.</li>
            ))}
            {result.quotes.length === 0 && result.unavailable.length === 0 && (
              <li className="text-subtitle-primary">Nenhum serviço retornou uma cotação.</li>
            )}
          </ul>
        )}
      </div>
    </details>
  )
}

function CorreiosCard({ data, pending, onSave, onRemove, onUnauthorized }) {
  const [editing, setEditing] = useState(false)

  return (
    <article className="grid content-start gap-4 rounded-3xl border border-line bg-paper p-5 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-subtitle-primary">Frete</p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight">Correios</h2>
        </div>
        <IntegrationBadge enabled={data.configured}>{data.configured ? 'Configurado' : 'Não configurado'}</IntegrationBadge>
      </header>
      <p className="text-sm leading-relaxed text-subtitle-primary">
        Use a chave de subdelegação do Correios Web Services e os códigos dos serviços de Preço e Prazo habilitados no seu contrato.
      </p>
      {data.configured && !editing && (
        <dl className="grid gap-2 rounded-xl bg-surface/65 px-3 py-2 text-sm">
          <div><dt className="inline font-bold">CEP de origem </dt><dd className="inline">{data.cepOrigem}</dd></div>
          <div><dt className="inline font-bold">Serviços </dt><dd className="inline break-words">{data.servicos.map(({ label }) => label).join(', ')}</dd></div>
        </dl>
      )}
      {!data.available && (
        <p className="rounded-xl bg-surface/65 px-3 py-2 text-sm text-subtitle-primary">
          A configuração de frete fica disponível após a ativação das integrações na plataforma.
        </p>
      )}
      {editing ? (
        <CorreiosForm data={data} pending={pending} onSave={onSave} onCancel={() => setEditing(false)} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {data.available && (
            <button type="button" className="button-primary disabled:opacity-60" disabled={Boolean(pending)} onClick={() => setEditing(true)}>
              {data.configured ? 'Editar Correios' : 'Configurar Correios'}
            </button>
          )}
          {data.configured && (
            <button type="button" className={secondaryButtonClass} disabled={Boolean(pending)} onClick={onRemove}>
              Remover configuração
            </button>
          )}
        </div>
      )}
      {data.available && data.configured && !editing && <CorreiosQuote onUnauthorized={onUnauthorized} />}
    </article>
  )
}

export default function StoreIntegrationsManager({ onUnauthorized }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const outcome = searchParams.get('mp')
  const [feedback, setFeedback] = useState(() => getOAuthFeedback(outcome))
  const [load, setLoad] = useState({ loading: true, data: null, error: '' })
  const [loadVersion, setLoadVersion] = useState(0)
  const [pending, setPending] = useState('')
  const [confirmation, setConfirmation] = useState('')

  useEffect(() => {
    if (!outcome) return
    const cleaned = new URLSearchParams(searchParams)
    cleaned.delete('mp')
    setSearchParams(cleaned, { replace: true, preventScrollReset: true })
  }, [outcome, searchParams, setSearchParams])

  useEffect(() => {
    const controller = new AbortController()
    requestAdmin(integrationsUrl, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setLoad({ loading: false, data, error: '' })
    }).catch((error) => {
      if (controller.signal.aborted) return
      if (error.status === 401) onUnauthorized?.()
      else setLoad({ loading: false, data: null, error: error.message })
    })
    return () => controller.abort()
  }, [loadVersion, onUnauthorized])

  function refresh() {
    setLoad({ loading: true, data: null, error: '' })
    setLoadVersion((version) => version + 1)
  }

  async function runAction(action, run) {
    setFeedback(null)
    setPending(action)
    try {
      await run()
    } catch (error) {
      if (error.status === 401) onUnauthorized?.()
      else setFeedback({ error: true, message: error.message })
    } finally {
      setPending('')
    }
  }

  function connectMercadoPago() {
    return runAction('connect', async () => {
      const { authorizationUrl } = await requestAdmin(integrationsUrl + '/mercado-pago/connect', { method: 'POST' })
      if (!URL.canParse(authorizationUrl) || new URL(authorizationUrl).origin !== 'https://auth.mercadopago.com') {
        throw new Error('O endereço de autorização do Mercado Pago é inválido.')
      }
      window.location.assign(authorizationUrl)
    })
  }

  function saveCorreios(values) {
    return runAction('save-correios', async () => {
      await requestAdmin(integrationsUrl + '/correios', {
        method: 'PUT',
        headers: jsonHeaders,
        body: JSON.stringify(values),
      })
      setFeedback({ message: 'Configuração dos Correios salva.' })
      refresh()
    })
  }

  function removeIntegration() {
    const provider = confirmation
    const message = provider === 'mercado-pago' ? 'Conta do Mercado Pago desconectada.' : 'Configuração dos Correios removida.'
    setConfirmation('')
    return runAction('remove', async () => {
      await requestAdmin(integrationsUrl + '/' + provider, { method: 'DELETE' })
      setFeedback({ message })
      refresh()
    })
  }

  const removingMercadoPago = confirmation === 'mercado-pago'
  const displayedFeedback = feedback?.requiresConnection && !load.data?.mercadoPago.connected ? null : feedback

  return (
    <section aria-labelledby="integrations-title" className="grid gap-6">
      <header>
        <h1 id="integrations-title" className="text-4xl font-extrabold tracking-tighter sm:text-5xl">Integrações</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-subtitle-primary sm:text-base">
          Gerencie as contas de pagamento e frete desta loja.
        </p>
      </header>

      <div aria-live="polite" className={displayedFeedback && !displayedFeedback.error ? 'rounded-xl border border-line bg-paper px-4 py-3 text-sm font-bold text-title-primary' : 'sr-only'}>
        {displayedFeedback && !displayedFeedback.error ? displayedFeedback.message : ''}
      </div>
      {displayedFeedback?.error && <p role="alert" className="rounded-xl border border-primary/20 bg-paper px-4 py-3 text-sm font-bold text-primary">{displayedFeedback.message}</p>}
      {load.loading && <p role="status" className="text-sm text-subtitle-primary">Carregando integrações…</p>}
      {load.error && (
        <div className="grid justify-items-start gap-3">
          <p role="alert" className="text-sm font-bold text-primary">{load.error}</p>
          <button type="button" className={secondaryButtonClass} onClick={refresh}>Tentar novamente</button>
        </div>
      )}
      {load.data && (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <MercadoPagoCard
            data={load.data.mercadoPago}
            pending={pending}
            onConnect={connectMercadoPago}
            onDisconnect={() => setConfirmation('mercado-pago')}
          />
          <CorreiosCard
            data={load.data.correios}
            pending={pending}
            onSave={saveCorreios}
            onRemove={() => setConfirmation('correios')}
            onUnauthorized={onUnauthorized}
          />
        </div>
      )}
      <AdminDialog
        title={removingMercadoPago ? 'Desconectar Mercado Pago?' : 'Remover configuração dos Correios?'}
        open={Boolean(confirmation)}
        onDismiss={() => setConfirmation('')}
      >
        <p className="text-sm leading-relaxed text-subtitle-primary">
          {removingMercadoPago
            ? 'A loja precisará de uma nova autorização para voltar a usar essa conta do Mercado Pago.'
            : 'A loja precisará de uma nova configuração para voltar a consultar as tarifas do seu contrato.'}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={secondaryButtonClass} data-initial-focus onClick={() => setConfirmation('')}>Cancelar</button>
          <button type="button" className="button-primary" onClick={removeIntegration}>
            {removingMercadoPago ? 'Desconectar conta' : 'Remover Correios'}
          </button>
        </div>
      </AdminDialog>
    </section>
  )
}
