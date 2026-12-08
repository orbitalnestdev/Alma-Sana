import { useId, useState, type FormEvent } from 'react'
import { pos } from '@/api/pos'
import { Dialog } from '@/components/ui/dialog'
import { Button, Field, Input } from '@/components/ui/primitives'
import { errorMessage } from '@/hooks/useApp'
import type { CashMovementKind, CashSession } from '@/types/pos'
import { toast } from 'sonner'
import { leerImporte } from './cashUtils'

const SUGERENCIAS: Record<CashMovementKind, string[]> = {
  in: ['Cambio para la caja', 'Aporte de la dueña'],
  out: ['Pago a proveedor', 'Retiro de la dueña', 'Gastos del local'],
}

export function MovementDialog({
  kind,
  onClose,
  onSaved,
}: {
  kind: CashMovementKind | null
  onClose: () => void
  onSaved: (s: CashSession) => void
}) {
  return (
    <Dialog
      open={kind !== null}
      onOpenChange={(o) => !o && onClose()}
      size="sm"
      title={kind === 'in' ? 'Ingreso de efectivo' : 'Retiro o pago'}
      description={kind === 'in' ? 'Efectivo que entra a la caja sin ser una venta.' : 'Efectivo que sale de la caja: pagos, retiros o gastos.'}
    >
      {kind && <MovementForm key={kind} kind={kind} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  )
}

function MovementForm({ kind, onClose, onSaved }: { kind: CashMovementKind; onClose: () => void; onSaved: (s: CashSession) => void }) {
  const amountId = useId()
  const reasonId = useId()
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({})
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const a = leerImporte(amount, { allowZero: false })
    const next = { amount: a.ok ? undefined : a.error, reason: reason.trim() ? undefined : 'Escribí el motivo (por ejemplo, "Pago a proveedor").' }
    setErrors(next)
    if (!a.ok || next.reason) return
    setBusy(true)
    try {
      const s = await pos.movimiento(kind, a.value, reason.trim())
      toast.success(kind === 'in' ? 'Ingreso registrado' : 'Retiro registrado')
      onSaved(s)
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field label="Monto" htmlFor={amountId} error={errors.amount}>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">$</span>
          <Input
            id={amountId}
            autoFocus
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            aria-invalid={errors.amount ? true : undefined}
            onChange={(e) => setAmount(e.target.value)}
            className="tnum h-11 pl-7 text-[17px] font-semibold"
          />
        </div>
      </Field>
      <Field label="Motivo" htmlFor={reasonId} error={errors.reason}>
        <Input id={reasonId} maxLength={200} value={reason} aria-invalid={errors.reason ? true : undefined} onChange={(e) => setReason(e.target.value)} placeholder={SUGERENCIAS[kind][0]} enterKeyHint="done" className="max-sm:min-h-11 max-sm:text-[16px]" />
      </Field>
      <div className="-mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Motivos frecuentes">
        {SUGERENCIAS[kind].map((s) => (
          <Button key={s} size="sm" variant="ghost" className="h-7 bg-slate-100 px-2.5 text-[12.5px] max-sm:min-h-11" onClick={() => setReason(s)}>
            {s}
          </Button>
        ))}
      </div>
      <div className="flex justify-end gap-2 border-t border-line pt-3">
        <Button onClick={onClose} className="max-sm:min-h-11">
          Cancelar
        </Button>
        <Button type="submit" variant="primary" disabled={busy} className="max-sm:min-h-11">
          {busy ? 'Guardando…' : kind === 'in' ? 'Registrar ingreso' : 'Registrar retiro'}
        </Button>
      </div>
    </form>
  )
}
