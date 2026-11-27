import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import ShopLayout from './components/ShopLayout.jsx'
import HomePage from './pages/HomePage.jsx'
import ProductsPage from './pages/ProductsPage.jsx'

const AdminPage = lazy(() => import('./pages/AdminPage.jsx'))

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<ShopLayout />}>
          <Route index element={<HomePage />} />
          <Route path="produtos" element={<ProductsPage />} />
          <Route path="preview/loja" element={<HomePage />} />
        </Route>
        <Route path="admin" element={(
          <Suspense fallback={<p className="site-container py-12" role="status">Carregando painel…</p>}>
            <AdminPage />
          </Suspense>
        )} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
