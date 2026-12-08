import { ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, Card, EmptyState } from '@/components/ui/primitives'
import { useAuth } from './AuthContext'

/** Protege las páginas de Administración en la interfaz. El servidor vuelve a controlar cada cambio. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin, requestAdmin } = useAuth()
  if (isAdmin) return <>{children}</>
  return (
    <Card>
      <EmptyState
        icon={<ShieldCheck />}
        title="Sección de administración"
        description="Acá se cambian porcentajes, proveedores y la configuración. Ingresá el PIN de administración para continuar."
        action={
          <Button variant="primary" onClick={() => void requestAdmin()}>
            Ingresar PIN de administración
          </Button>
        }
      />
    </Card>
  )
}
