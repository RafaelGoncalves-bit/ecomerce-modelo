export const plans = [
  {
    id: 'inicio',
    name: 'Início',
    monthlyPriceInCents: 0,
    description: 'Para colocar a primeira loja no ar.',
    features: ['Vitrine e editor da loja', 'Checkout com Mercado Pago', 'Entrega com frete fixo ou retirada', 'Catálogo e gestão de pedidos'],
  },
  {
    id: 'crescer',
    name: 'Crescer',
    monthlyPriceInCents: 4900,
    description: 'Para profissionalizar a operação.',
    features: ['Tudo do Início', 'Domínio próprio', 'Cotação dos Correios no checkout'],
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyPriceInCents: 11900,
    description: 'Para acompanhar e organizar mais vendas.',
    features: ['Tudo do Crescer', 'Histórico de 90 dias no painel', 'Exportação de pedidos em CSV'],
  },
]

export function findPlan(id) {
  return plans.find((plan) => plan.id === id)
}

export function planAllows(id, feature) {
  if (feature === 'customDomain' || feature === 'correiosCheckout') return id === 'crescer' || id === 'pro'
  if (feature === 'longReport' || feature === 'orderExport') return id === 'pro'
  return false
}
