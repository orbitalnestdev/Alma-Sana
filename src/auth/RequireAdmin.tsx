import { ShieldCheck } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Button, Card, EmptyState } from '@/components/ui/primitives'
import { useAuth } from './AuthContext'

/** Protege las páginas de Administración en la interfaz. El servidor vuelve a controlar cada cambio. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin, requestAdmin } = useAuth()
  const asked = useRef(false)
  // Al entrar a una sección de administración se pide el PIN una vez; si se cancela, queda el aviso.
  useEffect(() => {
    if (!isAdmin && !asked.current) {
      asked.current = true
      void requestAdmin()
    }
  }, [isAdmin, requestAdmin])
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
