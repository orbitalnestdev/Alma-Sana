import { ArrowDownLeft, ArrowUpRight, Ban, Wallet } from 'lucide-react'
import { Badge, cn } from '@/components/ui/primitives'
import { useFormat } from '@/hooks/useApp'
import type { CashMovement, CashSession } from '@/types/pos'
import { horaAR } from './cashUtils'

/**
 * Fondo inicial y movimientos de efectivo de la caja, del más nuevo al más viejo.
 * Con `onVoid` (administración y caja abierta) cada ingreso o retiro vigente se puede anular. El fondo inicial no.
 */
export function MovementsList({ session, onVoid }: { session: CashSession; onVoid?: (m: CashMovement) => void }) {
  const format = useFormat()
  const movs = [...session.movements].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <ul className="divide-y divide-line">
      {movs.map((m) => {
        const voided = m.voidedAt !== null
        const label = m.kind === 'in' ? 'Ingreso' : 'Retiro o pago'
        return (
          <li key={m.id} className="flex items-center gap-3 px-5 py-2.5">
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full [&_svg]:size-3.5',
                voided ? 'bg-slate-100 text-muted' : m.kind === 'in' ? 'bg-brand-soft text-brand-dark' : 'bg-amber-50 text-amber-800',
              )}
            >
              {m.kind === 'in' ? <ArrowDownLeft aria-hidden /> : <ArrowUpRight aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('truncate text-[13.5px] font-medium', voided && 'text-muted line-through')}>{m.reason}</p>
              <p className="tnum text-[12px] text-muted">
                {label} · {horaAR(m.createdAt)}
              </p>
              {voided && (
                <p className="mt-0.5 text-[12px] text-red-800">
                  Anulado{m.voidedAt ? ` a las ${horaAR(m.voidedAt)}` : ''}
                  {m.voidReason ? `: ${m.voidReason}` : ''}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <p className={cn('tnum text-[14px] font-semibold whitespace-nowrap', voided ? 'font-normal text-muted line-through' : m.kind === 'out' && 'text-amber-800')}>
                {m.kind === 'in' ? '+' : '−'} {format.money(m.amount)}
              </p>
              {voided ? (
                <Badge tone="red">Anulado</Badge>
              ) : (
                onVoid && (
                  <button
                    type="button"
                    onClick={() => onVoid(m)}
                    aria-label={`Anular ${label.toLowerCase()}: ${m.reason}, ${format.money(m.amount)}`}
                    className="-mr-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-[12.5px] font-medium text-red-700 hover:bg-red-50 sm:min-h-8 [&_svg]:size-3.5"
                  >
                    <Ban aria-hidden /> Anular
                  </button>
                )
              )}
            </div>
          </li>
        )
      })}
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
