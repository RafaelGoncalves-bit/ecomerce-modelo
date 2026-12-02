import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router'
import { formatPrice, getBagSubtotal, getWhatsAppOrderUrl } from '../data/store.js'

const quantityButtonClass = 'grid size-11 cursor-pointer place-items-center leading-none hover:bg-surface hover:text-primary'

export default function BagDrawer({ open, onClose, items, onQuantityChange, brandName, whatsappNumber, checkoutUrl }) {
  const dialogRef = useRef(null)
  const closeButtonRef = useRef(null)
  const titleId = useId()
  const orderNoteId = useId()
  const subtotal = getBagSubtotal(items)
  const hasDestination = Boolean(whatsappNumber)
  const orderUrl = getWhatsAppOrderUrl(items, brandName, whatsappNumber)

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) {
      dialog.showModal()
    }

    if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  function handleCancel(event) {
    event.preventDefault()
    onClose()
  }

  function handleBackdropClick(event) {
    if (event.target === event.currentTarget) {
      onClose()
    }
  }

  function decreaseQuantity(productId, quantity) {
    if (quantity === 1) {
      closeButtonRef.current.focus()
    }

    onQuantityChange(productId, quantity - 1)
  }

  return (
    <dialog
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-[29rem] overflow-y-auto overscroll-contain border-0 bg-paper p-0 text-title-primary backdrop:bg-secondary/55"
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
    >
      <div className="flex min-h-full flex-col px-4 sm:px-8">
        <header className="flex items-center justify-between gap-4 border-b border-line py-5 sm:py-6">
          <h2 id={titleId} className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl">Sua sacola</h2>
          <button
            type="button"
            className="grid size-11 cursor-pointer place-items-center rounded-full border border-line text-2xl leading-none hover:bg-surface hover:text-primary"
            ref={closeButtonRef}
            aria-label="Fechar sacola"
            onClick={onClose}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        {items.length ? (
          <>
            <ul className="divide-y divide-line" role="list">
              {items.map(({ product, quantity }) => (
                <li
                  key={product.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 py-5 min-[385px]:grid-cols-[auto_minmax(0,1fr)_auto]"
                >
                  <img
                    className="aspect-19/22 w-[clamp(2.75rem,15vw,4.75rem)] bg-surface object-cover"
                    src={product.image}
                    width="76"
                    height="88"
                    alt=""
                  />
                  <div>
                    <h3 className="leading-tight font-bold wrap-anywhere">{product.name}</h3>
                    <p className="mt-1 text-sm leading-snug text-subtitle-primary">{product.description}</p>
                    <div className="mt-2.5 inline-grid grid-cols-[auto_minmax(1.5rem,auto)_auto] items-center rounded-full border border-line text-center">
                      <button
                        className={`${quantityButtonClass} rounded-l-full`}
                        type="button"
                        aria-label={quantity === 1 ? `Remover ${product.name}` : `Diminuir quantidade de ${product.name}`}
                        onClick={() => decreaseQuantity(product.id, quantity)}
                      >
                        <span aria-hidden="true">−</span>
                      </button>
                      <output className="px-0.5 text-sm tabular-nums" aria-label={`Quantidade de ${product.name}`}>
                        {quantity}
                      </output>
                      <button
                        className={`${quantityButtonClass} rounded-r-full`}
                        type="button"
                        aria-label={`Aumentar quantidade de ${product.name}`}
                        disabled={quantity >= 99}
                        onClick={() => onQuantityChange(product.id, quantity + 1)}
                      >
                        <span aria-hidden="true">+</span>
                      </button>
                    </div>
                  </div>
                  <span className="col-start-2 text-sm font-bold whitespace-nowrap tabular-nums min-[385px]:col-start-3">
                    {formatPrice(product.price * quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <footer className="mt-auto border-t border-line pt-5 pb-7">
              <p className="flex flex-wrap justify-between gap-x-4 gap-y-2 text-lg">
                <span>Subtotal</span>
                <strong className="tabular-nums">{formatPrice(subtotal)}</strong>
              </p>
              {checkoutUrl && (
                <Link className="button-primary mt-4 w-full" to={checkoutUrl} onClick={onClose}>Finalizar compra</Link>
              )}
              {orderUrl && <a
                className={checkoutUrl
                  ? 'mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-line text-sm font-bold hover:border-primary hover:text-primary'
                  : 'button-primary mt-4 w-full'}
                href={orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-describedby={orderNoteId}
              >
                Enviar pedido pelo WhatsApp
              </a>}
              <p id={orderNoteId} className={checkoutUrl ? 'sr-only' : 'mt-2 text-sm text-subtitle-primary'}>
                {hasDestination
                  ? 'Confira o resumo e confirme o envio no WhatsApp.'
                  : 'Escolha um contato no WhatsApp e confirme o envio.'}
              </p>
            </footer>
          </>
        ) : (
          <div className="grid justify-items-start gap-3.5 py-8">
            <p>Sua sacola está vazia.</p>
            <a className="button-primary" href="#colecao" onClick={onClose}>Explorar coleção</a>
          </div>
        )}
      </div>
    </dialog>
  )
}
