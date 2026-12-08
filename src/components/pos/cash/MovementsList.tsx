import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react'
import { cn } from '@/components/ui/primitives'
import { useFormat } from '@/hooks/useApp'
import type { CashSession } from '@/types/pos'
import { horaAR } from './cashUtils'

/** Fondo inicial y movimientos de efectivo de la caja, del más nuevo al más viejo. */
export function MovementsList({ session }: { session: CashSession }) {
  const format = useFormat()
  const movs = [...session.movements].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <ul className="divide-y divide-line">
      {movs.map((m) => (
        <li key={m.id} className="flex items-center gap-3 px-5 py-2.5">
          <span
            className={cn(
              'flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-3.5',
              m.kind === 'in' ? 'bg-brand-soft text-brand-dark' : 'bg-amber-50 text-amber-800',
            )}
          >
            {m.kind === 'in' ? <ArrowDownLeft aria-hidden /> : <ArrowUpRight aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium">{m.reason}</p>
            <p className="tnum text-[12px] text-muted">
              {m.kind === 'in' ? 'Ingreso' : 'Retiro o pago'} · {horaAR(m.createdAt)}
            </p>
          </div>
          <p className={cn('tnum text-[14px] font-semibold whitespace-nowrap', m.kind === 'out' && 'text-amber-800')}>
            {m.kind === 'in' ? '+' : '−'} {format.money(m.amount)}
          </p>
        </li>
      ))}
      <li className="flex items-center gap-3 px-5 py-2.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-muted [&_svg]:size-3.5">
          <Wallet aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-medium">Fondo inicial</p>
          <p className="tnum text-[12px] text-muted">Apertura · {horaAR(session.openedAt)}</p>
        </div>
        <p className="tnum text-[14px] font-semibold whitespace-nowrap">{format.money(session.openingCash)}</p>
      </li>
    </ul>
  )
}
