import { KeyRound, Loader2, Store } from 'lucide-react'
import { useId, useState } from 'react'
import { pos } from '@/api/pos'
import { parseMoneyInput } from '@/domain/pricing/money'
import { errorMessage, useFormat } from '@/hooks/useApp'
import type { CashSession } from '@/types/pos'
import { Dialog } from '../../ui/dialog'
import { Button } from '../../ui/primitives'
import { apiAmount } from './cart'

/** Estado "caja cerrada": explica qué pasa y abre la caja ahí mismo, sin cambiar de pantalla. */
export function ClosedCash({ onOpened }: { onOpened: (session: CashSession) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex min-h-[calc(100dvh-8rem)] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-line bg-surface text-center shadow-xs">
        <div className="bg-noche px-6 pt-8 pb-7 text-white">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-noche-alto text-dorado">
            <Store className="size-7" aria-hidden />
          </span>
          <h1 className="mt-4 text-[22px] font-semibold tracking-tight">La caja está cerrada</h1>
          <p className="mx-auto mt-1.5 max-w-xs text-[14px] text-lavanda-claro">Para empezar a vender, abrí la caja con el efectivo que hay para dar vuelto.</p>
        </div>
        <div className="px-6 py-6">
          <button
            type="button"
            autoFocus
            onClick={() => setOpen(true)}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[17px] font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover active:bg-brand-dark"
          >
            <KeyRound className="size-5" aria-hidden /> Abrir caja
          </button>
          <p className="mt-3 text-[12.5px] text-muted">Al terminar el día la cerrás desde Caja, con el arqueo.</p>
        </div>
      </div>
      <OpenCashDialog open={open} onOpenChange={setOpen} onOpened={onOpened} />
    </div>
  )
}

function OpenCashDialog({ open, onOpenChange, onOpened }: { open: boolean; onOpenChange: (o: boolean) => void; onOpened: (s: CashSession) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Abrir caja" description="¿Cuánto efectivo hay en la caja para dar vuelto?" size="sm">
      {open && <OpenCashForm onOpened={onOpened} onCancel={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function OpenCashForm({ onOpened, onCancel }: { onOpened: (s: CashSession) => void; onCancel: () => void }) {
  const format = useFormat()
  const id = useId()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const parsed = text.trim() === '' ? ({ ok: true, value: '0' } as const) : parseMoneyInput(text)
  const valid = parsed.ok && !/\.\d{3,}$/.test(parsed.value)

  const submit = async () => {
    if (!parsed.ok || !valid || busy) return
    setBusy(true)
    setError(null)
    try {
      const session = await pos.abrirCaja(apiAmount(parsed.value))
      onOpened(session)
    } catch (e) {
      setError(e instanceof Error && e.name === 'NetworkError' ? e.message : errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-[13px] font-medium">
          Fondo inicial en efectivo
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[16px] text-muted">$</span>
          <input
            id={id}
            autoFocus
            inputMode="decimal"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="0"
            aria-invalid={!valid}
            aria-describedby={`${id}-hint`}
            className="tnum h-12 w-full rounded-lg border border-line bg-surface pr-3 pl-7 text-[18px] font-semibold shadow-xs placeholder:font-normal placeholder:text-slate-400 focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none aria-[invalid=true]:border-danger"
          />
        </div>
        <p id={`${id}-hint`} className="text-[12.5px]">
          {!valid ? (
            <span className="text-danger">Escribí un monto válido, por ejemplo 5.000.</span>
          ) : (
            <span className="text-muted">Se abre con {format.money(parsed.ok ? parsed.value : 0)}. Si no hay efectivo, dejalo en 0.</span>
          )}
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-800 ring-1 ring-red-200 ring-inset">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} className="h-11">
          Cancelar
        </Button>
        <Button type="submit" variant="primary" className="h-11 px-5" disabled={!valid || busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden />} Abrir caja
        </Button>
      </div>
    </form>
  )
}
