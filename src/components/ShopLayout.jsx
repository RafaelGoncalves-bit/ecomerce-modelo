import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useProductCatalog } from '../data/catalog.js'
import BagDrawer from './BagDrawer.jsx'
import Footer from './Footer.jsx'
import Header from './Header.jsx'

export default function ShopLayout() {
  const { hash, key } = useLocation()
  const { catalog, retry } = useProductCatalog()
  const [bagOpen, setBagOpen] = useState(false)
  const [items, setItems] = useState([])
  const itemCount = items.reduce((total, item) => total + item.quantity, 0)

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (hash) {
        document.getElementById(hash.slice(1))?.scrollIntoView()
      } else {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
    })

    return () => cancelAnimationFrame(frame)
  }, [hash, key])

  function addToBag(product) {
    setItems((currentItems) => {
      const existingItem = currentItems.find((item) => item.product.id === product.id)

      if (!existingItem) {
        return [...currentItems, { product, quantity: 1 }]
      }

      return currentItems.map((item) => (
        item === existingItem ? { ...item, quantity: item.quantity + 1 } : item
      ))
    })
    setBagOpen(true)
  }

  function changeQuantity(productId, quantity) {
    setItems((currentItems) => {
      if (quantity <= 0) {
        return currentItems.filter((item) => item.product.id !== productId)
      }

      return currentItems.map((item) => (
        item.product.id === productId ? { ...item, quantity } : item
      ))
    })
  }

  return (
    <>
      <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
      <Header itemCount={itemCount} onOpenBag={() => setBagOpen(true)} />
      <main id="conteudo" tabIndex={-1}>
        <Outlet context={{ catalog, retry, onAdd: addToBag }} />
      </main>
      <Footer isDemo={catalog.isDemo} />
      <BagDrawer
        open={bagOpen}
        items={items}
        onClose={() => setBagOpen(false)}
        onQuantityChange={changeQuantity}
      />
    </>
  )
}
