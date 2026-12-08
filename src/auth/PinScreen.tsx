import { useState } from 'react'
import { api } from '@/api/client'
import { errorMessage } from '@/hooks/useApp'
import type { Role } from './AuthContext'
import { PinPad } from './PinPad'

/** Pantalla de ingreso: el PIN de mostrador abre la app; el de administración, además, Administración. */
export function PinScreen({ onUnlocked }: { onUnlocked: (role: Role) => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ role: Role }>('POST', '/auth/login', { pin })
      onUnlocked(res.role)
    } catch (e) {
      setError(errorMessage(e))
      setPin('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-noche px-6 py-10 text-white">
      <div className="flex w-full max-w-[320px] flex-col items-center">
        <img src="/marca/logo-alma-sana-dorado.png" alt="Alma Sana Holística" width={640} height={741} className="mb-6 h-auto w-44" />
        <h1 className="text-[15px] font-medium text-crema">Gestión del local</h1>
        <p className="mt-1 mb-6 text-center text-[13px] text-lavanda-claro">Ingresá el PIN del local para continuar.</p>
        <PinPad
          value={pin}
          onChange={(v) => {
            setPin(v)
            if (error) setError(null)
          }}
          onSubmit={submit}
          disabled={busy}
          error={error}
          label="PIN de acceso"
        />
      </div>
    </main>
  )
}
