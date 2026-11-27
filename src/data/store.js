import chairImage from '../assets/poltrona.webp'
import lampImage from '../assets/luminaria.webp'
import vaseImage from '../assets/vaso.webp'
import tableImage from '../assets/mesa.webp'

export const store = {
  name: 'Morada',
  wordmark: 'morada.',
  label: 'CASA & DESIGN',
  locale: 'pt-BR',
  currency: 'BRL',
}

export const navigation = [
  { label: 'Produtos', href: '/produtos' },
  { label: 'Sobre', href: '/#sobre' },
]

export const socialLinks = [
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/' },
  { id: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/' },
  { id: 'pinterest', label: 'Pinterest', url: 'https://www.pinterest.com/' },
]

const whatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER?.trim() ?? ''
export const whatsappHasDestination = /^[1-9][0-9]{7,14}$/.test(whatsappNumber)

export const demoProducts = [
  {
    id: 'poltrona-alba',
    name: 'Poltrona Alba',
    category: 'Móveis',
    description: 'Estofado terracota',
    price: 1590,
    image: chairImage,
    alt: 'Poltrona baixa e arredondada com estofado terracota',
  },
  {
    id: 'luminaria-lua',
    name: 'Luminária Lua',
    category: 'Iluminação',
    description: 'Vidro opalino',
    price: 389,
    image: lampImage,
    alt: 'Luminária com globo branco opalino e base marrom',
  },
  {
    id: 'vaso-calma',
    name: 'Vaso Calma',
    category: 'Decoração',
    description: 'Cerâmica fosca',
    price: 189,
    image: vaseImage,
    alt: 'Vaso claro de cerâmica com formato de anel',
  },
  {
    id: 'mesa-ninho',
    name: 'Mesa Ninho',
    category: 'Móveis',
    description: 'Madeira de nogueira',
    price: 649,
    image: tableImage,
    alt: 'Mesa lateral baixa de madeira escura com formas curvas',
  },
]

const currencyFormatter = new Intl.NumberFormat(store.locale, {
  style: 'currency',
  currency: store.currency,
})

export function formatPrice(value) {
  return currencyFormatter.format(value)
}

export function getBagSubtotal(items) {
  return items.reduce((sum, { product, quantity }) => sum + product.price * quantity, 0)
}

export function getWhatsAppOrderUrl(items) {
  if (items.length === 0) return null

  const lines = items.map(({ product, quantity }) => (
    `${quantity} × ${product.name} — ${formatPrice(product.price * quantity)}`
  ))
  const message = [
    `Olá! Gostaria de fazer um pedido na ${store.name}.`,
    '',
    ...lines,
    '',
    `Subtotal: ${formatPrice(getBagSubtotal(items))}`,
    '',
    'Podem confirmar a disponibilidade e as opções de entrega?',
  ].join('\n')
  const destination = whatsappHasDestination ? whatsappNumber : ''

  return `https://wa.me/${destination}?text=${encodeURIComponent(message)}`
}
