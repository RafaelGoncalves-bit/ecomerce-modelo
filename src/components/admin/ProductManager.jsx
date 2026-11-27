import { useEffect, useRef, useState } from 'react'
import { requestAdmin } from '../../data/adminApi.js'
import { formatPrice } from '../../data/store.js'
import AdminDialog from './AdminDialog.jsx'
import ProductEditor from './ProductEditor.jsx'

const productGrid = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 md:grid-cols-[minmax(0,1.65fr)_minmax(4rem,0.65fr)_minmax(5.5rem,0.6fr)_9rem] sm:px-6'

function Stat({ label, value }) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-paper p-4 sm:px-6 sm:py-5">
      <dt className="text-xs font-bold text-subtitle-primary sm:text-sm">{label}</dt>
      <dd className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">{value}</dd>
    </div>
  )
}

function ProductRow({ product, onEdit, onDelete }) {
  return (
    <li className={`${productGrid} py-4`}>
      <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
        <img src={product.image} alt="" loading="lazy" className="size-13 shrink-0 rounded-xl bg-surface object-cover" />
        <div className="min-w-0">
          <p className="font-extrabold wrap-anywhere">{product.name}</p>
          <p className="line-clamp-2 text-sm wrap-anywhere text-subtitle-primary">{product.description}</p>
        </div>
      </div>
      <span className="w-fit max-w-full rounded-full bg-surface px-2.5 py-1 text-xs font-bold wrap-anywhere text-subtitle-primary">{product.category}</span>
      <span className="text-sm font-extrabold whitespace-nowrap tabular-nums">{formatPrice(product.price)}</span>
      <div className="col-span-2 flex justify-end gap-1 md:col-span-1">
        <button type="button" onClick={() => onEdit(product)} className="min-h-10 rounded-full px-3 text-sm font-extrabold hover:bg-surface" aria-label={`Editar ${product.name}`}>
          Editar
        </button>
        <button type="button" onClick={() => onDelete(product)} className="min-h-10 rounded-full px-3 text-sm font-extrabold text-primary hover:bg-primary/10" aria-label={`Excluir ${product.name}`}>
          Excluir
        </button>
      </div>
    </li>
  )
}

function normalizeSearch(value) {
  return value.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '')
}

export default function ProductManager({ onSessionExpired }) {
  const [products, setProducts] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [reload, setReload] = useState(0)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState(null)
  const [deletion, setDeletion] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const newProduct = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    requestAdmin('/api/admin/products', { signal: controller.signal }).then(({ products }) => {
      if (!controller.signal.aborted) setProducts(products)
    }).catch((error) => {
      if (controller.signal.aborted) return
      if (error.status === 401) onSessionExpired()
      else setLoadError(error.message)
    })
    return () => controller.abort()
  }, [onSessionExpired, reload])

  const term = normalizeSearch(search)
  const visibleProducts = products?.filter((product) => normalizeSearch(`${product.name} ${product.category}`).includes(term))
  const categoryCount = new Set(products?.map((product) => product.category)).size

  function reloadProducts() {
    setLoadError('')
    setProducts(null)
    setReload((attempt) => attempt + 1)
  }

  function showEditor(product) {
    setNotice('')
    setEditor({ product })
  }

  function saveProduct(product, wasEditing) {
    setProducts((current) => (wasEditing
      ? current.map((item) => item.id === product.id ? product : item)
      : [product, ...current]))
    if (!wasEditing) setSearch('')
    setEditor(null)
    setNotice(wasEditing ? `${product.name} atualizado.` : `${product.name} publicado no catálogo.`)
  }

  function confirmDeletion(product) {
    setNotice('')
    setDeleteError('')
    setDeletion(product)
  }

  function dismissDeletion() {
    if (!deleting) setDeletion(null)
  }

  async function deleteProduct() {
    setDeleteError('')
    setDeleting(true)
    try {
      await requestAdmin(`/api/admin/products/${encodeURIComponent(deletion.id)}`, { method: 'DELETE' })
      setProducts((current) => current.filter((item) => item.id !== deletion.id))
      setDeletion(null)
      setNotice(`${deletion.name} excluído.`)
      requestAnimationFrame(() => newProduct.current?.focus())
    } catch (error) {
      if (error.status === 401) onSessionExpired()
      else setDeleteError(error.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section aria-labelledby="products-admin-title">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="products-admin-title" className="text-4xl font-extrabold tracking-tighter sm:text-5xl">Produtos</h1>
          <p className="mt-2 text-sm leading-relaxed text-subtitle-primary sm:text-base">Cadastre e gerencie os produtos que aparecem na loja.</p>
        </div>
        <button
          ref={newProduct}
          type="button"
          className="button-primary gap-2 disabled:opacity-60"
          disabled={!products}
          onClick={() => showEditor(null)}
        >
          <span aria-hidden="true" className="text-lg leading-none">+</span> Novo produto
        </button>
      </header>

      <dl className="mt-6 grid grid-cols-2 gap-3 lg:max-w-lg sm:mt-8 sm:gap-4">
        <Stat label="Produtos publicados" value={products?.length ?? '—'} />
        <Stat label="Categorias" value={products ? categoryCount : '—'} />
      </dl>

      <p role="status" className={notice ? 'mt-4 rounded-xl border border-primary/20 bg-paper px-4 py-3 text-sm font-extrabold text-primary' : 'sr-only'}>{notice}</p>

      <section aria-labelledby="catalog-admin-title" className="mt-5 overflow-hidden rounded-3xl border border-line bg-paper sm:mt-6">
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
          <h2 id="catalog-admin-title" className="text-xl font-extrabold tracking-tight">Catálogo</h2>
          {products?.length > 0 && (
            <label className="relative w-full max-w-sm sm:w-64">
              <span className="sr-only">Buscar produtos</span>
              <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-lg text-subtitle-primary">⌕</span>
              <input
                type="search"
                className="min-h-11 w-full min-w-0 rounded-full border border-line bg-paper pe-3 ps-9 text-sm placeholder:text-subtitle-primary"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar produtos…"
              />
            </label>
          )}
        </header>
        {loadError ? (
          <div className="border-t border-line p-5 sm:p-6">
            <p role="alert" className="text-sm font-semibold text-primary">{loadError}</p>
            <button type="button" className="mt-3 min-h-11 rounded-full border border-line px-4 text-sm font-extrabold hover:bg-surface" onClick={reloadProducts}>Tentar novamente</button>
          </div>
        ) : !products ? (
          <p role="status" className="border-t border-line p-5 text-sm text-subtitle-primary sm:p-6">Carregando produtos…</p>
        ) : visibleProducts.length ? (
          <>
            <div aria-hidden="true" className={`${productGrid} hidden border-y border-line bg-surface/50 py-2.5 text-xs font-extrabold tracking-wider text-subtitle-primary uppercase md:grid`}>
              <span>Produto</span><span>Categoria</span><span>Preço</span><span className="text-right">Ações</span>
            </div>
            <ul className="divide-y divide-line border-t border-line md:border-t-0" role="list">
              {visibleProducts.map((product) => (
                <ProductRow key={product.id} product={product} onEdit={showEditor} onDelete={confirmDeletion} />
              ))}
            </ul>
          </>
        ) : (
          <div className="border-t border-line p-5 sm:p-6">
            <p className="font-extrabold">{products.length ? 'Nenhum produto encontrado' : 'O catálogo está vazio'}</p>
            <p className="mt-1 text-sm text-subtitle-primary">{products.length ? 'Tente buscar por outro nome ou categoria.' : 'Use Novo produto para publicar o primeiro item.'}</p>
          </div>
        )}
      </section>

      <ProductEditor
        editor={editor}
        onDismiss={() => setEditor(null)}
        onSave={saveProduct}
        onSessionExpired={onSessionExpired}
      />
      <AdminDialog open={Boolean(deletion)} title="Excluir produto" onDismiss={dismissDeletion}>
        {deletion && (
          <>
            <p className="wrap-anywhere text-subtitle-primary"><strong className="font-extrabold text-title-primary">{deletion.name}</strong> será removido do catálogo público.</p>
            {deleteError && <p role="alert" className="mt-4 text-sm font-semibold text-primary">{deleteError}</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                data-initial-focus
                className="min-h-11 rounded-full border border-line px-4 text-sm font-bold hover:border-primary hover:text-primary"
                onClick={dismissDeletion}
                disabled={deleting}
              >Cancelar</button>
              <button type="button" className="button-primary disabled:opacity-60" onClick={deleteProduct} disabled={deleting}>
                {deleting ? 'Excluindo…' : 'Confirmar exclusão'}
              </button>
            </div>
          </>
        )}
      </AdminDialog>
    </section>
  )
}
