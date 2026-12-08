import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { toast } from 'sonner'
import { formatMoney, formatNumber } from '@/domain/pricing/money'
import { ServiceError, type Services } from '@/services'
import type { AppData } from '@/types'
import type Decimal from 'decimal.js'

const ServicesContext = createContext<Services | null>(null)

export function AppProvider({ services, children }: { services: Services; children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>
}

export function useServices(): Services {
  const ctx = useContext(ServicesContext)
  if (!ctx) throw new Error('useServices debe usarse dentro de AppProvider')
  return ctx
}

/** Datos vivos de la aplicación; cualquier cambio de administración se refleja al instante. */
export function useAppData(): AppData {
  const { store } = useServices()
  const data = useSyncExternalStore(store.subscribe, store.getSnapshot)
  if (!data) throw new Error('Los datos todavía no se cargaron.')
  return data
}

/** Formateadores según la configuración general (moneda y decimales). */
export function useFormat() {
  const { settings } = useAppData()
  return useMemo(
    () => ({
      money: (v: Decimal.Value) => formatMoney(v, settings.decimals, settings.currency),
      number: (v: Decimal.Value, decimals = settings.decimals) => formatNumber(v, decimals),
      currency: settings.currency,
      decimals: settings.decimals,
    }),
    [settings.decimals, settings.currency],
  )
}

export function errorMessage(error: unknown): string {
  if (error instanceof ServiceError) return error.message
  if (error instanceof Error && error.name === 'StorageQuotaError') return error.message
  console.error(error)
  return 'Ocurrió un error inesperado. Intentá de nuevo.'
}

/** Ejecuta una acción de servicio mostrando un toast de éxito o de error. Devuelve true si salió bien. */
export function useAction() {
  return useCallback(async (fn: () => Promise<unknown>, success?: string): Promise<boolean> => {
    try {
      await fn()
      if (success) toast.success(success)
      return true
    } catch (error) {
      toast.error(errorMessage(error))
      return false
    }
  }, [])
}
