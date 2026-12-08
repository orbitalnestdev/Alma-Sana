import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { Leaf } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppLayout } from './components/layout/AppLayout'
import { ConfirmProvider } from './components/ui/dialog'
import { AppProvider } from './hooks/useApp'
import { CalculatorPage } from './pages/CalculatorPage'
import { createBrowserServices, type Services } from './services'

const services: Services = createBrowserServices()

export function App() {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    services
      .load()
      .then(() => setStatus('ready'))
      .catch((error: unknown) => {
        console.error(error)
        setStatus('error')
      })
  }, [])

  if (status !== 'ready') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-muted">
        <span className="flex size-10 items-center justify-center rounded-lg bg-brand text-white">
          <Leaf className="size-5" />
        </span>
        <p className="text-[13.5px]">
          {status === 'loading' ? 'Cargando HerboGestión…' : 'No se pudieron leer los datos guardados en este navegador.'}
        </p>
      </div>
    )
  }

  return (
    <AppProvider services={services}>
      <TooltipPrimitive.Provider delayDuration={250}>
        <ConfirmProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppLayout />}>
                <Route index element={<Navigate to="/calculadora" replace />} />
                <Route path="calculadora" element={<CalculatorPage />} />
                <Route path="*" element={<Navigate to="/calculadora" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
          <Toaster position="bottom-right" richColors closeButton toastOptions={{ className: 'font-sans' }} />
        </ConfirmProvider>
      </TooltipPrimitive.Provider>
    </AppProvider>
  )
}
