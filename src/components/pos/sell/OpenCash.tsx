import { KeyRound, Store } from 'lucide-react'
import { useState } from 'react'
import type { CashSession } from '@/types/pos'
import { Dialog } from '../../ui/dialog'
import { OpenCashForm } from '../OpenCashForm'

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
      {open && <OpenCashForm autoFocus onOpened={onOpened} onCancel={() => onOpenChange(false)} />}
    </Dialog>
  )
}
