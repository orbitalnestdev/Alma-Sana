import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { ADMIN_REQUIRED_EVENT, api, AUTH_EXPIRED_EVENT } from '@/api/client'
import { AdminPinDialog } from './AdminPinDialog'
import { PinScreen } from './PinScreen'

export type Role = 'counter' | 'admin'

interface AuthValue {
  role: Role
  isAdmin: boolean
  /** Pide el PIN de administración (si hace falta). Devuelve true si quedó en modo admin. */
  requestAdmin: () => Promise<boolean>
  /** Sale del modo administración y vuelve al de mostrador. */
  dropAdmin: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

type State = { status: 'checking' } | { status: 'locked' } | { status: 'in'; role: Role }

export function AuthProvider({ children, offline = false }: { children: ReactNode; offline?: boolean }) {
  const [state, setState] = useState<State>(offline ? { status: 'in', role: 'admin' } : { status: 'checking' })
  const [askAdmin, setAskAdmin] = useState(false)
  const resolver = useRef<((ok: boolean) => void) | null>(null)

  const refresh = useCallback(async () => {
    try {
      const me = await api<{ role: Role | null }>('GET', '/auth/estado')
      setState(me.role ? { status: 'in', role: me.role } : { status: 'locked' })
    } catch {
      setState({ status: 'locked' })
    }
  }, [])

  useEffect(() => {
    if (!offline) void refresh()
  }, [refresh, offline])

  useEffect(() => {
    const onExpired = () => {
      setState({ status: 'locked' })
      toast.message('La sesión venció. Ingresá el PIN de nuevo.')
    }
    // El servidor pidió administración (por ejemplo, el modo venció o se intentó borrar un producto):
    // se abre el pedido de PIN. El mensaje del error lo muestra quien hizo la acción.
    const onAdminRequired = () => {
      setState((s) => (s.status === 'in' ? { status: 'in', role: 'counter' } : s))
      setAskAdmin(true)
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired)
    window.addEventListener(ADMIN_REQUIRED_EVENT, onAdminRequired)
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired)
      window.removeEventListener(ADMIN_REQUIRED_EVENT, onAdminRequired)
    }
  }, [])

  const finishAdminRequest = useCallback((ok: boolean) => {
    setAskAdmin(false)
    resolver.current?.(ok)
    resolver.current = null
  }, [])

  const requestAdmin = useCallback(async () => {
    try {
      const me = await api<{ role: Role }>('GET', '/auth/me')
      if (me.role === 'admin') {
        setState({ status: 'in', role: 'admin' })
        return true
      }
    } catch {
      return false
    }
    setAskAdmin(true)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const dropAdmin = useCallback(async () => {
    await api('POST', '/auth/drop').catch(() => undefined)
    setState({ status: 'in', role: 'counter' })
  }, [])

  const logout = useCallback(async () => {
    await api('POST', '/auth/logout').catch(() => undefined)
    setState({ status: 'locked' })
  }, [])

  const value = useMemo<AuthValue | null>(
    () =>
      state.status === 'in'
        ? { role: state.role, isAdmin: state.role === 'admin', requestAdmin, dropAdmin, logout }
        : null,
    [state, requestAdmin, dropAdmin, logout],
  )

  if (state.status === 'checking') return <Splash />
  if (state.status === 'locked' || !value) return <PinScreen onUnlocked={(role) => setState({ status: 'in', role })} />

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AdminPinDialog
        open={askAdmin}
        onCancel={() => finishAdminRequest(false)}
        onSuccess={() => {
          setState({ status: 'in', role: 'admin' })
          finishAdminRequest(true)
        }}
      />
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-noche">
      <img src="/marca/isotipo-dorado.png" alt="" className="size-16 animate-pulse opacity-80 motion-reduce:animate-none" />
    </div>
  )
}
