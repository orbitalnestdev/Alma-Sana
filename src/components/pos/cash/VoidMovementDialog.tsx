import { useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { pos } from '@/api/pos'
import { Dialog } from '@/components/ui/dialog'
import { Button, Field, Input } from '@/components/ui/primitives'
import { errorMessage, useFormat } from '@/hooks/useApp'
import type { CashMovement, CashSession } from '@/types/pos'
import { horaAR } from './cashUtils'

/**
 * Anular un ingreso, retiro o pago de la caja abierta (solo administración). El registro queda, tachado,
 * y deja de sumar al efectivo esperado. Si algo se cargó mal, se anula y se carga de nuevo.
 */
export function VoidMovementDialog({ movement, onClose, onVoided }: { movement: CashMovement | null; onClose: () => void; onVoided: (s: CashSession) => void }) {
  const format = useFormat()
  return (
    <Dialog
      open={movement !== null}
      onOpenChange={(o) => !o && onClose()}
      size="sm"
      title={movement?.kind === 'in' ? 'Anular ingreso de efectivo' : 'Anular retiro o pago'}
      description={movement ? `${movement.reason} · ${format.money(movement.amount)} · ${horaAR(movement.createdAt)}` : undefined}
    >
      {movement && <VoidForm key={movement.id} movement={movement} onClose={onClose} onVoided={onVoided} />}
    </Dialog>
  )
}

function VoidForm({ movement, onClose, onVoided }: { movement: CashMovement; onClose: () => void; onVoided: (s: CashSession) => void }) {
  const reasonId = useId()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) {
      setError('Escribí el motivo de la anulación.')
      return
    }
    setBusy(true)
    try {
      const s = await pos.anularMovimiento(movement.id, reason.trim())
      toast.success(movement.kind === 'in' ? 'Ingreso anulado. Ya no suma al efectivo.' : 'Retiro anulado. Ya no descuenta del efectivo.')
      onVoided(s)
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 rounded-xl bg-red-50/60 p-3.5 ring-1 ring-red-200 ring-inset">
      <p className="text-[13px] text-red-800">
        El movimiento queda en la lista, tachado, y deja de contar en el efectivo esperado y en el cierre. No se puede deshacer: si el monto
        estaba mal, anulalo y cargalo de nuevo.
      </p>
      <Field label="Motivo de la anulación" htmlFor={reasonId} error={error ?? undefined}>
        <Input
          id={reasonId}
          autoFocus
          maxLength={200}
          enterKeyHint="done"
          className="max-sm:min-h-11 max-sm:text-[16px]"
          value={reason}
          aria-invalid={error ? true : undefined}
          placeholder="Por ejemplo: se cargó dos veces"
          onChange={(e) => {
            setReason(e.target.value)
            setError(null)
          }}
        />
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button onClick={onClose} className="max-sm:min-h-11">
          No anular
        </Button>
        <Button type="submit" variant="danger" disabled={busy} className="max-sm:min-h-11">
          {busy ? 'Anulando…' : 'Confirmar anulación'}
        </Button>
      </div>
    </form>
  )
}
