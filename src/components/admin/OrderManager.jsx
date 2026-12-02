import { useEffect, useId, useRef, useState } from 'react'
import { requestAdmin } from '../../data/adminApi.js'
import { formatPrice } from '../../data/store.js'
import AdminDialog from './AdminDialog.jsx'

const statuses = {
  pending: 'Pendente',
  confirmed: 'Confirmado',
  completed: 'Concluído',
  cancelled: 'Cancelado',
}
const paymentStatuses = { pending: 'Pendente', paid: 'Pago' }
const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const fieldClass = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 py-2 text-base text-title-primary'
const actionClass = 'inline-flex min-h-11 items-center justify-center rounded-full border border-line px-4 text-sm font-bold hover:bg-surface disabled:opacity-50'
const maxItems = 20

function orderReference(id) {
  return `#${id.slice(0, 8).toUpperCase()}`
}

function jsonRequest(method, payload) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }
}

function Options({ values }) {
  return Object.entries(values).map(([value, label]) => <option key={value} value={value}>{label}</option>)
}

function CreateOrderForm({ onClose, onSaved, onBusyChange, onSessionExpired }) {
  const [catalog, setCatalog] = useState(null)
  const [catalogError, setCatalogError] = useState('')
  const [reload, setReload] = useState(0)
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const lastAttempt = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    requestAdmin('/api/admin/products', { signal: controller.signal })
      .then(({ products }) => {
        if (!controller.signal.aborted) setCatalog(products)
      })
      .catch((failure) => {
        if (controller.signal.aborted) return
        if (failure.status === 401) onSessionExpired()
        else setCatalogError(failure.message)
      })
    return () => controller.abort()
  }, [onSessionExpired, reload])

  const availableProducts = catalog?.filter(product => !items.some(item => item.product.id === product.id)) ?? []
  const estimateInCents = items.reduce((total, item) => total + Math.round(item.product.price * 100) * Number(item.quantity), 0)
  let productPrompt = 'Selecione um produto'
  if (catalogError) productPrompt = 'Catálogo indisponível'
  else if (!catalog) productPrompt = 'Carregando catálogo…'
  else if (!catalog.length) productPrompt = 'Cadastre um produto primeiro'
  else if (items.length >= maxItems) productPrompt = 'Limite de 20 produtos atingido'
  else if (!availableProducts.length) productPrompt = 'Todos os produtos foram adicionados'

  function refreshCatalog() {
    setCatalogError('')
    setCatalog(null)
    setReload(value => value + 1)
  }

  function addProduct(event) {
    const product = availableProducts.find(item => item.id === event.target.value)
    if (!product) return
    setItems(current => [...current, { product, quantity: '1' }])
  }

  function changeQuantity(productId, quantity) {
    setItems(current => current.map(item => item.product.id === productId ? { ...item, quantity } : item))
  }

  async function submit(event) {
    event.preventDefault()
    if (pending || !items.length) return
    const form = new FormData(event.currentTarget)
    const payload = {
      customerName: form.get('customerName').trim(),
      customerPhone: form.get('customerPhone').trim(),
      notes: form.get('notes').trim(),
      items: items.map(({ product, quantity }) => ({ productId: product.id, quantity: Number(quantity) })),
    }
    const payloadKey = JSON.stringify(payload)
    if (lastAttempt.current?.key !== payloadKey) {
      lastAttempt.current = { key: payloadKey, id: crypto.randomUUID() }
    }
    setError('')
    setPending(true)
    onBusyChange(true)
    try {
      const { order } = await requestAdmin('/api/admin/orders', jsonRequest('POST', { ...payload, id: lastAttempt.current.id }))
      onSaved(order)
    } catch (failure) {
      if (failure.status === 401) onSessionExpired()
      else setError(failure.message)
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-bold">
          Nome do cliente
          <input className={fieldClass} name="customerName" minLength={2} maxLength={100} required data-initial-focus />
        </label>
        <label className="grid gap-1.5 text-sm font-bold">
          Telefone (opcional)
          <input className={fieldClass} name="customerPhone" type="tel" maxLength={30} />
        </label>
      </div>
      <div className="grid gap-3">
        <label className="grid gap-1.5 text-sm font-bold">
          Adicionar produto
          <select className={fieldClass} value="" onChange={addProduct} disabled={pending || !availableProducts.length || items.length >= maxItems}>
            <option value="">{productPrompt}</option>
            {availableProducts.map(product => <option key={product.id} value={product.id}>{product.name} · {formatPrice(product.price)}</option>)}
          </select>
        </label>
        {catalogError && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-primary">{catalogError}</p>
            <button className={actionClass} type="button" onClick={refreshCatalog}>Tentar novamente</button>
          </div>
        )}
        {items.length > 0 && (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {items.map(({ product, quantity }) => (
              <li key={product.id} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-3 p-3 sm:grid-cols-[minmax(0,1fr)_5.5rem_auto]">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold wrap-anywhere">{product.name}</p>
                  <p className="text-sm text-subtitle-primary">{formatPrice(product.price)} por unidade</p>
                </div>
                <label className="grid gap-1 text-xs font-bold text-subtitle-primary">
                  <span>Qtd.<span className="sr-only"> de {product.name}</span></span>
                  <input
                    className={fieldClass}
                    type="number"
                    min={1}
                    max={99}
                    step={1}
                    required
                    value={quantity}
                    disabled={pending}
                    onChange={(event) => changeQuantity(product.id, event.target.value)}
                  />
                </label>
                <button className={`${actionClass} col-span-2 justify-self-start sm:col-span-1`} type="button" disabled={pending} onClick={() => setItems(current => current.filter(item => item.product.id !== product.id))}>
                  Remover<span className="sr-only"> {product.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <label className="grid gap-1.5 text-sm font-bold">
        Observações (opcional)
        <textarea className={fieldClass} name="notes" rows={3} maxLength={500} />
      </label>
      {error && <p role="alert" className="text-sm font-semibold text-primary">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-sm text-subtitle-primary">Total estimado <strong className="ms-1 text-base text-title-primary">{formatPrice(estimateInCents / 100)}</strong></p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={actionClass} onClick={onClose} disabled={pending}>Cancelar</button>
          <button type="submit" className="button-primary disabled:opacity-50" disabled={pending || !items.length}>
            {pending ? 'Salvando…' : 'Registrar pedido'}
          </button>
        </div>
      </div>
    </form>
  )
}

function OrderDetail({ initialOrder, onBusyChange, onUpdated, onStale, onSessionExpired }) {
  const [order, setOrder] = useState(initialOrder)
  const [status, setStatus] = useState(initialOrder.status)
  const [paymentStatus, setPaymentStatus] = useState(initialOrder.paymentStatus)
  const [hasMercadoPago, setHasMercadoPago] = useState(false)
  const [checkoutLink, setCheckoutLink] = useState(null)
  const [pending, setPending] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    requestAdmin('/api/admin/integrations', { signal: controller.signal })
      .then(({ mercadoPago }) => {
        if (!controller.signal.aborted) setHasMercadoPago(Boolean(mercadoPago?.available && mercadoPago.connected))
      })
      .catch((failure) => {
        if (!controller.signal.aborted && failure.status === 401) onSessionExpired()
      })
    return () => controller.abort()
  }, [onSessionExpired])

  async function runAction(action, task) {
    if (pending) return
    setError('')
    setNotice('')
    setPending(action)
    onBusyChange(true)
    try {
      await task()
    } catch (failure) {
      if (failure.status === 401) onSessionExpired()
      else setError(failure.message)
    } finally {
      setPending('')
      onBusyChange(false)
    }
  }

  async function saveDetails(event) {
    event.preventDefault()
    await runAction('save', async () => {
      try {
        const payload = { status, paymentStatus, version: order.version }
        const { order: updated } = await requestAdmin(`/api/admin/orders/${order.id}`, jsonRequest('PATCH', payload))
        setOrder(updated)
        setNotice('Pedido atualizado.')
        onUpdated()
      } catch (failure) {
        if (failure.status === 409) {
          onStale()
          throw new Error('O pedido foi atualizado em outra sessão. Feche e reabra os detalhes para continuar.', { cause: failure })
        }
        throw failure
      }
    })
  }

  function generateCheckout() {
    return runAction('checkout', async () => {
      const result = await requestAdmin('/api/admin/integrations/mercado-pago/checkout', jsonRequest('POST', { orderId: order.id }))
      if (typeof result.checkoutUrl !== 'string' || !result.checkoutUrl.startsWith('https://')) {
        throw new Error('O link de pagamento retornado é inválido.')
      }
      setCheckoutLink({ url: result.checkoutUrl, testMode: result.testMode })
      setNotice(result.testMode ? 'Link de teste pronto para simular um pagamento.' : 'Link de pagamento pronto para compartilhar.')
    })
  }

  function checkPayment() {
    return runAction('check', async () => {
      const result = await requestAdmin('/api/admin/integrations/mercado-pago/payment-status', jsonRequest('POST', { orderId: order.id }))
      if (result.order) {
        setOrder(result.order)
        setStatus(result.order.status)
        setPaymentStatus(result.order.paymentStatus)
      }
      if (result.paid && !result.testMode) onUpdated()
      if (result.testMode) {
        setNotice(result.paid ? 'Pagamento de teste aprovado. O pedido continua aguardando pagamento real.' : 'Pagamento de teste ainda não aprovado.')
      } else {
        setNotice(result.paid ? 'Pagamento confirmado pelo Mercado Pago.' : 'Pagamento ainda não aprovado pelo Mercado Pago.')
      }
    })
  }

  async function copyCheckout() {
    try {
      await navigator.clipboard.writeText(checkoutLink.url)
      setNotice('Link copiado.')
    } catch {
      setNotice('Selecione o endereço no campo abaixo e copie o link.')
    }
  }

  return (
    <div className="grid gap-5">
      <div>
        <p className="text-lg font-extrabold wrap-anywhere">{order.customerName}</p>
        <p className="text-sm text-subtitle-primary">
          {dateFormat.format(order.createdAt)}{order.customerPhone ? ` · ${order.customerPhone}` : ''}
        </p>
        {order.customerEmail && <p className="mt-1 text-sm wrap-anywhere text-subtitle-primary">{order.customerEmail}</p>}
        {order.channel === 'online' && <p className="mt-2 text-sm font-bold">Compra pela vitrine · {order.shippingLabel}</p>}
        {order.delivery && <address className="mt-2 text-sm wrap-anywhere text-subtitle-primary not-italic">
          {order.delivery.street}, {order.delivery.number}{order.delivery.complement ? ` · ${order.delivery.complement}` : ''}
          <br />{order.delivery.district} · {order.delivery.city}/{order.delivery.state} · CEP {order.delivery.postalCode}
        </address>}
        {order.notes && <p className="mt-2 text-sm whitespace-pre-wrap wrap-anywhere text-subtitle-primary">{order.notes}</p>}
      </div>
      <div className="rounded-xl border border-line">
        <ul className="divide-y divide-line">
          {order.items.map(item => (
            <li key={item.productId} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <span className="text-sm wrap-anywhere">{item.quantity} × {item.name}</span>
              <strong className="text-sm">{formatPrice(item.unitPriceInCents * item.quantity / 100)}</strong>
            </li>
          ))}
        </ul>
        {order.channel === 'online' && <p className="flex justify-between gap-2 border-t border-line p-3 text-sm">
          <span>{order.shippingLabel || 'Entrega'}</span><strong>{formatPrice(order.shippingInCents / 100)}</strong>
        </p>}
        <p className="flex items-center justify-between gap-2 border-t border-line p-3 text-sm font-extrabold">
          <span>Total do pedido</span><span>{formatPrice(order.totalInCents / 100)}</span>
        </p>
      </div>
      <form onSubmit={saveDetails} className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-bold">
          Situação do pedido
          <select className={fieldClass} value={status} onChange={(event) => setStatus(event.target.value)} disabled={Boolean(pending)} data-initial-focus>
            <Options values={statuses} />
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-bold">
          Situação do pagamento
          <select className={fieldClass} value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)} disabled={Boolean(pending) || order.channel === 'online'}>
            <Options values={paymentStatuses} />
          </select>
        </label>
        <button className="button-primary justify-self-start disabled:opacity-50 sm:col-span-2" type="submit" disabled={Boolean(pending) || (status === order.status && paymentStatus === order.paymentStatus)}>
          {pending === 'save' ? 'Salvando…' : 'Salvar alterações'}
        </button>
      </form>
      {hasMercadoPago && order.status !== 'cancelled' && order.paymentStatus !== 'paid' && (
        <section className="grid gap-3 rounded-xl border border-line p-3" aria-label="Pagamento pelo Mercado Pago">
          <h3 className="font-extrabold">Mercado Pago</h3>
          <div className="flex flex-wrap gap-2">
            <button className={actionClass} type="button" onClick={generateCheckout} disabled={Boolean(pending)}>
              {pending === 'checkout' ? 'Gerando…' : 'Gerar link de pagamento'}
            </button>
            <button className={actionClass} type="button" onClick={checkPayment} disabled={Boolean(pending)}>
              {pending === 'check' ? 'Consultando…' : 'Consultar pagamento'}
            </button>
          </div>
          {checkoutLink && (
            <div className="grid gap-2">
              <label className="grid gap-1 text-sm font-bold">
                {checkoutLink.testMode ? 'Link de teste' : 'Link para o cliente'}
                <input className={fieldClass} value={checkoutLink.url} readOnly />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={actionClass} onClick={copyCheckout}>Copiar link</button>
                <a className={actionClass} href={checkoutLink.url} target="_blank" rel="noreferrer">Abrir link</a>
              </div>
            </div>
          )}
        </section>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-primary">{error}</p>}
      <p role="status" className={notice ? 'text-sm font-semibold text-title-primary' : 'sr-only'}>{notice}</p>
    </div>
  )
}

export default function OrderManager({ onSessionExpired }) {
  const [result, setResult] = useState(null)
  const [status, setStatus] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const [dialog, setDialog] = useState(null)
  const [dialogBusy, setDialogBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const searchForm = useRef(null)
  const statusFilterId = useId()
  const queryParams = new URLSearchParams({ page: String(page) })
  if (status) queryParams.set('status', status)
  if (query) queryParams.set('q', query)
  const requestKey = `/api/admin/orders?${queryParams.toString()}`

  useEffect(() => {
    const controller = new AbortController()
    requestAdmin(requestKey, { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setResult({ requestKey, refresh, data })
      })
      .catch((failure) => {
        if (controller.signal.aborted) return
        if (failure.status === 401) onSessionExpired()
        else setResult({ requestKey, refresh, error: failure.message })
      })
    return () => controller.abort()
  }, [onSessionExpired, refresh, requestKey])

  const current = result?.requestKey === requestKey && result.refresh === refresh ? result : null
  const data = current?.data

  function reloadOrders() {
    setRefresh(value => value + 1)
  }

  function searchOrders(event) {
    event.preventDefault()
    setPage(1)
    setQuery(new FormData(event.currentTarget).get('q').trim())
  }

  function filterStatus(event) {
    setPage(1)
    setStatus(event.target.value)
  }

  function closeDialog() {
    if (!dialogBusy) setDialog(null)
  }

  function finishCreation(order) {
    setDialog(null)
    setPage(1)
    setStatus('')
    setQuery('')
    searchForm.current?.reset()
    setNotice(`Pedido ${orderReference(order.id)} registrado.`)
    reloadOrders()
  }

  return (
    <section aria-labelledby="orders-admin-title" className="grid gap-5 sm:gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="orders-admin-title" className="text-4xl font-extrabold tracking-tighter sm:text-5xl">Pedidos</h1>
          <p className="mt-2 text-sm leading-relaxed text-subtitle-primary sm:text-base">Registre vendas e acompanhe cada pedido da loja.</p>
        </div>
        <button type="button" className="button-primary" onClick={() => { setNotice(''); setDialog({ type: 'create' }) }}>Novo pedido</button>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(statuses).map(([value, label]) => (
          <div key={value} className="min-w-0 rounded-2xl border border-line bg-paper px-4 py-3 sm:px-5">
            <dt className="text-sm font-bold text-subtitle-primary">{label}</dt>
            <dd className="text-2xl font-extrabold tabular-nums">{data?.summary[value] ?? '—'}</dd>
          </div>
        ))}
      </dl>
      <p role="status" className={notice ? 'text-sm font-semibold text-primary' : 'sr-only'}>{notice}</p>
      <div className="overflow-hidden rounded-3xl border border-line bg-paper">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line p-4 sm:p-5">
          <form ref={searchForm} className="flex min-w-0 flex-1 flex-wrap items-end gap-2" onSubmit={searchOrders}>
            <label className="grid min-w-45 flex-1 gap-1 text-sm font-bold sm:max-w-80">
              Buscar pedidos
              <input className={fieldClass} type="search" name="q" maxLength={100} placeholder="Nome, telefone ou referência" />
            </label>
            <button type="submit" className={actionClass}>Buscar</button>
          </form>
          <div className="grid w-full gap-1 text-sm font-bold sm:w-42">
            <label htmlFor={statusFilterId}>Situação</label>
            <select id={statusFilterId} className={fieldClass} value={status} onChange={filterStatus}>
              <option value="">Todas</option>
              <Options values={statuses} />
            </select>
          </div>
        </div>
        {!current && <p role="status" className="p-5 text-sm text-subtitle-primary">Carregando pedidos…</p>}
        {current?.error && (
          <div className="grid justify-items-start gap-3 p-5">
            <p role="alert" className="text-sm font-semibold text-primary">{current.error}</p>
            <button type="button" className={actionClass} onClick={reloadOrders}>Tentar novamente</button>
          </div>
        )}
        {data && !data.orders.length && (
          <p className="p-5 text-sm text-subtitle-primary">{status || query ? 'Nenhum pedido corresponde à busca.' : 'Nenhum pedido registrado. Use Novo pedido para começar.'}</p>
        )}
        {data?.orders.length > 0 && (
          <ul className="divide-y divide-line">
            {data.orders.map(order => (
              <li key={order.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.55fr)_auto_auto] sm:px-5">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold wrap-anywhere">{order.customerName}</p>
                  <p className="text-xs text-subtitle-primary">{orderReference(order.id)} · {dateFormat.format(order.createdAt)} · {order.channel === 'online' ? 'Vitrine' : 'Manual'}</p>
                </div>
                <div className="order-3 text-sm sm:order-none">
                  <p className="font-bold">{statuses[order.status]}</p>
                  <p className="text-xs text-subtitle-primary">Pagamento {paymentStatuses[order.paymentStatus].toLowerCase()}</p>
                </div>
                <p className="text-right text-sm font-extrabold whitespace-nowrap tabular-nums">{formatPrice(order.totalInCents / 100)}</p>
                <button className={`${actionClass} order-4 justify-self-end sm:order-none`} type="button" onClick={() => setDialog({ type: 'detail', order })}>
                  Detalhes<span className="sr-only"> do pedido {orderReference(order.id)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {data?.totalPages > 1 && (
          <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4" aria-label="Páginas dos pedidos">
            <button type="button" className={actionClass} disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>Anterior</button>
            <span className="text-sm text-subtitle-primary">Página {data.page} de {data.totalPages}</span>
            <button type="button" className={actionClass} disabled={data.page >= data.totalPages} onClick={() => setPage(data.page + 1)}>Próxima</button>
          </nav>
        )}
      </div>
      <AdminDialog open={Boolean(dialog)} title={dialog?.type === 'detail' ? `Pedido ${orderReference(dialog.order.id)}` : 'Novo pedido'} onDismiss={closeDialog}>
        {dialog?.type === 'create' && (
          <CreateOrderForm onClose={closeDialog} onSaved={finishCreation} onBusyChange={setDialogBusy} onSessionExpired={onSessionExpired} />
        )}
        {dialog?.type === 'detail' && (
          <OrderDetail
            key={dialog.order.id}
            initialOrder={dialog.order}
            onBusyChange={setDialogBusy}
            onUpdated={reloadOrders}
            onStale={reloadOrders}
            onSessionExpired={onSessionExpired}
          />
        )}
      </AdminDialog>
    </section>
  )
}
