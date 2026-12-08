import { Wallet } from 'lucide-react'
import { Card } from '@/components/ui/primitives'
import type { CashSession } from '@/types/pos'
import { OpenCashForm } from '../OpenCashForm'

/** Caja cerrada, en la pantalla Caja: tarjeta con el formulario compartido de apertura. */
export function OpenCashCard({ onOpened }: { onOpened: (s: CashSession) => void }) {
  return (
    <Card className="mx-auto max-w-xl overflow-hidden">
      <div className="flex items-center gap-3 bg-noche px-5 py-5 text-crema">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-noche-alto text-dorado">
          <Wallet className="size-5.5" aria-hidden />
        </span>
        <div>
          <h2 className="text-[17px] font-semibold text-crema">La caja está cerrada</h2>
          <p className="text-[13px] text-lavanda-claro">Abrila para empezar a vender. Contá el efectivo con el que arrancás.</p>
        </div>
      </div>
      <div className="px-5 py-5">
        <OpenCashForm onOpened={onOpened} />
      </div>
    </Card>
  )
}
