import { Server } from 'lucide-react'
import type { ReactNode } from 'react'
import { EmptyState } from '../ui/primitives'

/** Modo de desarrollo sin servidor (VITE_LOCAL_DATA=1): el punto de venta necesita la base. */
export const LOCAL_DATA = import.meta.env.DEV && import.meta.env.VITE_LOCAL_DATA === '1'

export function ServerOnly({ children }: { children: ReactNode }) {
  if (!LOCAL_DATA) return <>{children}</>
  return (
    <EmptyState
      icon={<Server />}
      title="Esta pantalla necesita el servidor"
      description="Las ventas, la caja y el stock se guardan en la base. Levantá la app con npm run dev:server."
    />
  )
}
