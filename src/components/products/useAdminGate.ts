import { useCallback } from 'react'
import { useAuth } from '@/auth/AuthContext'

/** Pide administración (PIN) si hace falta y después ejecuta `then`. Devuelve true si quedó en modo admin. */
export function useAdminGate() {
  const { isAdmin, requestAdmin } = useAuth()
  return useCallback(
    async (then?: () => void | Promise<void>): Promise<boolean> => {
      const ok = isAdmin || (await requestAdmin())
      if (ok) await then?.()
      return ok
    },
    [isAdmin, requestAdmin],
  )
}
