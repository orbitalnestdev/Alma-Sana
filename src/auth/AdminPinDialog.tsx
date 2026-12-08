import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { api } from '@/api/client'
import { Dialog } from '@/components/ui/dialog'
import { errorMessage } from '@/hooks/useApp'
import { PinPad } from './PinPad'

/** Pide el PIN de administración para entrar a Administración (dura 30 minutos sin uso). */
export function AdminPinDialog({ open, onCancel, onSuccess }: { open: boolean; onCancel: () => void; onSuccess: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const close = () => {
    setPin('')
    setError(null)
    onCancel()
  }

  const submit = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await api('POST', '/auth/elevate', { pin })
      setPin('')
      onSuccess()
    } catch (e) {
      setError(errorMessage(e))
      setPin('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && close()}
      title="PIN de administración"
      description="Administración cambia porcentajes y precios. Ingresá el PIN de administración."
      size="sm"
    >
      <div className="mx-auto flex max-w-[280px] flex-col items-center py-2">
        <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
          <ShieldCheck className="size-5" />
        </span>
        {open && (
          <PinPad
            tone="light"
            value={pin}
            onChange={(v) => {
              setPin(v)
              if (error) setError(null)
            }}
            onSubmit={submit}
            disabled={busy}
            error={error}
            label="PIN de administración"
          />
        )}
      </div>
    </Dialog>
  )
}
