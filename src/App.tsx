import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AuthProvider } from './auth/AuthContext'
import { RequireAdmin } from './auth/RequireAdmin'
import { AppLayout } from './components/layout/AppLayout'
import { ConfirmProvider } from './components/ui/dialog'
import { Button } from './components/ui/primitives'
import { AppProvider } from './hooks/useApp'
import { CalculatorPage } from './pages/CalculatorPage'
import { createBrowserServices, createServerServices, type Services } from './services'

const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })))
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })))
const SuppliersPage = lazy(() => import('./pages/SuppliersPage').then((m) => ({ default: m.SuppliersPage })))
const OptionsPage = lazy(() => import('./pages/admin/OptionsPage').then((m) => ({ default: m.OptionsPage })))
const ProductTypesPage = lazy(() => import('./pages/admin/ProductTypesPage').then((m) => ({ default: m.ProductTypesPage })))
const PresentationsPage = lazy(() => import('./pages/admin/PresentationsPage').then((m) => ({ default: m.PresentationsPage })))
const SettingsPage = lazy(() => import('./pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage })))

/** Modo de desarrollo sin servidor: datos en el navegador y sin PIN (VITE_LOCAL_DATA=1). */
const LOCAL_DATA = import.meta.env.DEV && import.meta.env.VITE_LOCAL_DATA === '1'
const services: Services = LOCAL_DATA ? createBrowserServices() : createServerServices()

/** Carga los datos del servidor y los vuelve a traer al volver a la pestaña (otro dispositivo pudo cambiarlos). */
function DataGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  const load = () => {
    setStatus((s) => (s === 'ready' ? s : 'loading'))
    services
      .load()
      .then(() => setStatus('ready'))
      .catch((error: unknown) => {
        console.error(error)
        setStatus((s) => (s === 'ready' ? s : 'error'))
      })
  }

  useEffect(() => {
    load()
    const onVisible = () => {
      if (document.visibilityState === 'visible') load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  if (status === 'ready') return <AppProvider services={services}>{children}</AppProvider>
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center text-muted">
      <img src="/marca/isotipo.png" alt="" className="size-14 motion-safe:animate-pulse" />
      {status === 'loading' ? (
        <p className="text-[13.5px]">Cargando datos…</p>
      ) : (
        <>
          <p className="text-[13.5px]">No se pudieron cargar los datos. Revisá la conexión a internet.</p>
          <Button variant="primary" onClick={load}>
            Reintentar
          </Button>
        </>
      )}
    </div>
  )
}

const admin = (node: ReactNode) => <RequireAdmin>{node}</RequireAdmin>

export function App() {
  return (
    <TooltipPrimitive.Provider delayDuration={250}>
      <ConfirmProvider>
        <AuthProvider offline={LOCAL_DATA}>
          <DataGate>
            <BrowserRouter>
              <Suspense fallback={null}>
                <Routes>
                  <Route element={<AppLayout />}>
                    <Route index element={<Navigate to="/calculadora" replace />} />
                    <Route path="inicio" element={<HomePage />} />
                    <Route path="calculadora" element={<CalculatorPage />} />
                    <Route path="productos" element={<ProductsPage />} />
                    <Route path="historial" element={<HistoryPage />} />
                    <Route path="admin/proveedores" element={admin(<SuppliersPage />)} />
                    <Route path="admin/tipos" element={admin(<ProductTypesPage />)} />
                    <Route path="admin/ganancias" element={admin(<OptionsPage group="profit" />)} />
                    <Route path="admin/descuentos" element={admin(<OptionsPage group="discount" />)} />
                    <Route path="admin/impuestos" element={admin(<OptionsPage group="tax" />)} />
                    <Route path="admin/fletes" element={admin(<OptionsPage group="freight" />)} />
                    <Route path="admin/presentaciones" element={admin(<PresentationsPage />)} />
                    <Route path="admin/configuracion" element={admin(<SettingsPage />)} />
                    <Route path="*" element={<Navigate to="/calculadora" replace />} />
                  </Route>
                </Routes>
              </Suspense>
            </BrowserRouter>
          </DataGate>
        </AuthProvider>
        <Toaster position="bottom-right" richColors closeButton toastOptions={{ className: 'font-sans' }} />
      </ConfirmProvider>
    </TooltipPrimitive.Provider>
  )
}
