import { useEffect, useId, useRef } from 'react'

export default function AdminDialog({ title, open, onDismiss, children }) {
  const dialogRef = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) {
      dialog.showModal()
      dialog.querySelector('[data-initial-focus]')?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  function handleCancel(event) {
    event.preventDefault()
    onDismiss()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl rounded-3xl border border-line bg-paper text-title-primary shadow-xl backdrop:bg-secondary/60"
      onCancel={handleCancel}
    >
      <div className="p-5 sm:p-7">
        <header className="mb-5 flex items-start justify-between gap-4 border-b border-line pb-4">
          <h2 id={titleId} className="text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h2>
          <button
            type="button"
            onClick={onDismiss}
            className="-my-1 grid size-10 shrink-0 place-items-center rounded-full text-xl leading-none hover:bg-surface"
            aria-label="Fechar janela"
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
