import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router'
import { checkoutIntentKey, requestCheckout, validatePaymentLink } from '../data/checkout.js'
import { formatPrice, getBagSubtotal, storeHref } from '../data/store.js'

const inputClass = 'min-h-12 w-full min-w-0 rounded-xl border border-line bg-paper px-3.5 focus-visible:border-primary'
const card = 'min-w-0 rounded-3xl border border-line bg-paper p-5 sm:p-7'
const secondaryButton = 'inline-flex min-h-11 items-center justify-center rounded-full border border-line px-5 text-sm font-bold hover:border-primary hover:text-primary disabled:opacity-50'
const initialDelivery = { postalCode: '', street: '', number: '', complement: '', district: '', city: '', state: '' }
const addressFields = [
  ['street', 'Rua ou avenida', 'address-line1', 120],
  ['number', 'Número', undefined, 20],
  ['complement', 'Complemento (opcional)', 'address-line2', 80],
  ['district', 'Bairro', 'address-level3', 100],
  ['city', 'Cidade', 'address-level2', 100],
  ['state', 'UF', 'address-level1', 2],
]

function Field({ label, className = '', ...props }) {
  return <label className={`grid min-w-0 gap-1.5 text-sm font-bold ${className}`}>
    {label}<input className={inputClass} {...props} />
  </label>
}

function OrderReceipt({ orderId, paymentId, storeSlug, back, onOrderPaid }) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const path = `/api/checkout/status?pedido=${encodeURIComponent(orderId)}`

  useEffect(() => {
    const controller = new AbortController()
    async function loadOrder() {
      if (paymentId) {
        try {
          await requestCheckout(path, storeSlug, { body: { paymentId }, signal: controller.signal })
        } catch {
          if (controller.signal.aborted) return
        }
      }
      try {
        const status = await requestCheckout(path, storeSlug, { signal: controller.signal })
        if (controller.signal.aborted) return
        setResult(status)
        setError('')
        if (status.paymentStatus === 'paid') onOrderPaid(orderId)
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message)
      }
    }
    loadOrder()
    return () => controller.abort()
  }, [attempt, onOrderPaid, orderId, path, paymentId, storeSlug])

  const paid = result?.paymentStatus === 'paid'
  const test = result?.testApproved
  const cancelled = result?.status === 'cancelled'
  const title = paid ? 'Pagamento confirmado' : test ? 'Pagamento de teste aprovado' : cancelled ? 'Pedido cancelado' : 'Acompanhe seu pedido'
  return <div className="site-container grid max-w-2xl justify-items-start py-12 sm:py-20">
    <section className={`${card} w-full`}>
      <p className="eyebrow mb-3">Pedido {result?.reference ? `#${result.reference}` : ''}</p>
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      {error && <p role="alert" className="mt-4 text-sm font-bold text-primary">{error}</p>}
      {!error && <p role="status" className="mt-4 leading-relaxed text-subtitle-primary">
        {paid ? 'Seu pedido já está na loja com o pagamento confirmado.' : test
          ? 'A simulação foi concluída. Nenhum pagamento real foi registrado.' : cancelled
            ? 'Entre em contato com a loja para informações sobre o cancelamento.' : result
              ? 'O pagamento ainda aguarda confirmação. Atualize o status em instantes.' : 'Consultando o status do pedido…'}
      </p>}
      <div className="mt-6 flex flex-wrap gap-3">
        {(!paid && !test && !cancelled) && <button type="button" className="button-primary" onClick={() => setAttempt((value) => value + 1)}>Atualizar status</button>}
        <Link to={back} className={secondaryButton}>Voltar à loja</Link>
      </div>
    </section>
  </div>
}

function OrderForm({ items, storeSlug, config, bagKey, bagSnapshot }) {
  const [delivery, setDelivery] = useState(initialDelivery)
  const [quote, setQuote] = useState(null)
  const [shippingId, setShippingId] = useState('')
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const request = useRef(null)
  const isDelivery = config.mode !== 'pickup'
  const lines = items.map(({ product, quantity }) => ({ productId: product.id, quantity }))
  const postalCode = isDelivery ? delivery.postalCode.replace(/\D/g, '') : ''
  const signature = JSON.stringify([postalCode, lines])
  const currentQuote = quote?.signature === signature ? quote : null
  const shipping = currentQuote?.options.find((option) => option.id === shippingId)
  const subtotal = currentQuote ? currentQuote.subtotalInCents / 100 : getBagSubtotal(items)

  function updateAddress(event) {
    const { name, value } = event.target
    setDelivery({ ...delivery, [name]: name === 'state' ? value.toUpperCase() : value })
  }

  async function calculate() {
    if (isDelivery && !/^\d{8}$/.test(postalCode)) {
      setError('Informe um CEP com oito dígitos.')
      return
    }
    setError('')
    setQuote(null)
    setPending('quote')
    try {
      const result = await requestCheckout('/api/checkout/quote', storeSlug, { body: { postalCode, items: lines } })
      if (!result.options.length) throw new Error('Nenhuma opção de entrega está disponível para este CEP.')
      setQuote({ ...result, signature })
      setShippingId(result.options[0].id)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending('')
    }
  }

  async function pay(event) {
    event.preventDefault()
    if (!shipping || pending) return
    const { customerName, customerEmail, customerPhone } = Object.fromEntries(new FormData(event.currentTarget))
    const body = {
      items: lines, customerName, customerEmail, customerPhone,
      delivery: isDelivery ? { ...delivery, postalCode } : null,
      shippingId: shipping.id, shippingInCents: shipping.priceInCents, subtotalInCents: currentQuote.subtotalInCents,
    }
    const input = JSON.stringify(body)
    if (request.current?.input !== input) request.current = { input, id: crypto.randomUUID() }
    setError('')
    setPending('pay')
    try {
      const result = await requestCheckout('/api/checkout', storeSlug, { body: { ...body, id: request.current.id } })
      const url = validatePaymentLink(result.checkoutUrl)
      try {
        sessionStorage.setItem(checkoutIntentKey, JSON.stringify([storeSlug, result.orderId || request.current.id, bagKey, bagSnapshot]))
      } catch {
        // Checkout can proceed when browser storage is disabled.
      }
      window.location.assign(url)
    } catch (failure) {
      if (failure.status === 409) setQuote(null)
      if (failure.status === 410) request.current = null
      setError(failure.message)
      setPending('')
    }
  }

  return <form onSubmit={pay} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,24rem)]" aria-busy={Boolean(pending)}>
    <div className="grid gap-5">
      <section className={card} aria-labelledby="checkout-contact">
        <h2 id="checkout-contact" className="text-xl font-extrabold">Seu contato</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Nome completo" name="customerName" autoComplete="name" minLength={2} maxLength={100} required className="sm:col-span-2" disabled={pending === 'pay'} />
          <Field label="E-mail" name="customerEmail" autoComplete="email" type="email" maxLength={254} required disabled={pending === 'pay'} />
          <Field label="Telefone" name="customerPhone" autoComplete="tel" type="tel" maxLength={25} required disabled={pending === 'pay'} />
        </div>
      </section>
      <section className={card} aria-labelledby="checkout-delivery">
        <h2 id="checkout-delivery" className="text-xl font-extrabold">{isDelivery ? 'Endereço de entrega' : 'Retirada'}</h2>
        {isDelivery ? <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="CEP" name="postalCode" autoComplete="postal-code" inputMode="numeric" maxLength={9} value={delivery.postalCode} onChange={updateAddress} required className="sm:col-span-2" disabled={pending === 'pay'} />
          {addressFields.map(([name, label, autoComplete, maxLength]) => <Field key={name} name={name} label={label}
            autoComplete={autoComplete} maxLength={maxLength} value={delivery[name]} onChange={updateAddress}
            required={name !== 'complement'} disabled={pending === 'pay'} />)}
        </div> : <p className="mt-3 leading-relaxed whitespace-pre-line text-subtitle-primary">{config.pickupInstructions || 'Retire o pedido conforme orientação da loja.'}</p>}
        <button type="button" className={`${secondaryButton} mt-5`} onClick={calculate} disabled={Boolean(pending)}>
          {pending === 'quote' ? 'Consultando…' : isDelivery ? 'Consultar entrega' : 'Calcular total'}
        </button>
        {error && !shipping && <p role="alert" className="mt-3 rounded-xl border border-primary/20 bg-primary/8 px-3 py-2 text-sm font-bold text-primary">{error}</p>}
        {currentQuote && <fieldset className="mt-5 grid gap-2">
          <legend className="mb-2 text-sm font-extrabold">Opções disponíveis</legend>
          {currentQuote.options.map((option) => <label key={option.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-sm has-checked:border-primary">
            <input type="radio" className="accent-primary" name="shippingId" value={option.id} checked={shippingId === option.id}
              onChange={() => setShippingId(option.id)} disabled={pending === 'pay'} />
            <span className="min-w-0 grow font-bold">{option.label}
              {option.deliveryDays !== null && option.deliveryDays !== undefined && <span className="block font-medium text-subtitle-primary">{option.deliveryDays} dia(s) após a postagem</span>}
            </span>
            <span className="shrink-0 font-extrabold">{option.priceInCents ? formatPrice(option.priceInCents / 100) : 'Grátis'}</span>
          </label>)}
        </fieldset>}
      </section>
    </div>
    <aside className={`${card} lg:sticky lg:top-24`} aria-label="Resumo da compra">
      <h2 className="text-xl font-extrabold">Seu pedido</h2>
      <ul className="mt-4 divide-y divide-line">
        {items.map(({ product, quantity }) => <li key={product.id} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-2 py-3 text-sm">
          <img src={product.image} alt="" width="48" height="48" className="size-12 rounded-lg bg-surface object-cover" />
          <p className="font-bold wrap-anywhere">{product.name}<span className="block font-medium text-subtitle-primary">Qtd. {quantity}</span></p>
          <strong className="text-end tabular-nums">{formatPrice(product.price * quantity)}</strong>
        </li>)}
      </ul>
      <dl className="grid gap-2.5 border-t border-line pt-4 text-sm">
        <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd className="font-bold">{formatPrice(subtotal)}</dd></div>
        <div className="flex justify-between gap-3"><dt>{isDelivery ? 'Frete' : 'Retirada'}</dt><dd className="font-bold">{shipping ? formatPrice(shipping.priceInCents / 100) : 'A calcular'}</dd></div>
        <div className="flex justify-between gap-3 border-t border-line pt-3 text-xl font-extrabold"><dt>Total</dt><dd>{shipping ? formatPrice(subtotal + shipping.priceInCents / 100) : '—'}</dd></div>
      </dl>
      <p className="mt-4 text-sm leading-relaxed text-subtitle-primary">Conclua o pagamento no ambiente do Mercado Pago.</p>
      {config.testMode && <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-sm font-bold">Ambiente de teste do Mercado Pago</p>}
      <button type="submit" className="button-primary mt-4 w-full disabled:opacity-55" disabled={!shipping || Boolean(pending)}>
        {pending === 'pay' ? 'Abrindo pagamento…' : 'Pagar com Mercado Pago'}
      </button>
      {error && shipping && <p role="alert" className="mt-4 rounded-xl border border-primary/20 bg-primary/8 px-3 py-2 text-sm font-bold text-primary">{error}</p>}
    </aside>
  </form>
}

export default function CheckoutPage() {
  const { checkout, items, catalog, storeSlug, basePath, onOrderPaid, bagKey, bagSnapshot } = useOutletContext()
  const [params] = useSearchParams()
  const orderId = params.get('pedido')
  const paymentId = params.get('payment_id') || params.get('collection_id')
  const collection = storeHref(basePath, '/produtos')
  if (orderId) {
    return <>
      <meta name="robots" content="noindex, nofollow" />
      <OrderReceipt key={orderId} orderId={orderId} paymentId={paymentId} storeSlug={storeSlug}
        back={collection} onOrderPaid={onOrderPaid} />
    </>
  }
  const loading = checkout === null || catalog.status === 'loading'
  return <div className="site-container py-9 sm:py-14">
    <Link to={collection} className="text-sm font-bold text-primary underline-offset-4 hover:underline">Continuar comprando</Link>
    <h1 className="mt-5 mb-7 text-4xl font-extrabold tracking-tight sm:text-5xl">Finalizar compra</h1>
    {loading ? <p role="status">Carregando checkout…</p>
      : (!catalog.isDemo && checkout.available && items.length > 0) ? <OrderForm items={items} config={checkout} storeSlug={storeSlug}
          bagKey={bagKey} bagSnapshot={bagSnapshot} />
        : <div className={card}><p>{checkout.available ? 'Sua sacola está vazia.' : 'O pagamento online está indisponível nesta loja.'}</p>
          <Link to={collection} className="button-primary mt-4">Ver produtos</Link></div>}
  </div>
}
