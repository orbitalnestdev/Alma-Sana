import { Banknote, CreditCard, Landmark } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge, Card } from '@/components/ui/primitives'
import { Dec } from '@/domain/pricing/money'
import { useFormat } from '@/hooks/useApp'
import { PAYMENT_METHOD_LABELS, type CashSession, type PaymentMethod } from '@/types/pos'
import { margen, METHODS, conSigno } from './cashUtils'

const ICONS: Record<PaymentMethod, ReactNode> = {
  cash: <Banknote aria-hidden />,
  transfer: <Landmark aria-hidden />,
  card: <CreditCard aria-hidden />,
}

/** Tarjetas de la caja abierta: cobrado, efectivo esperado, medios de pago y (admin) ganancia. */
export function CashSummaryCards({ session, totalLabel }: { session: CashSession; totalLabel: string }) {
  const format = useFormat()
  const s = session.summary
  const total = new Dec(s.total)
  const marg = margen(s.profit, s.total)

  return (
    <section aria-label="Resumen de la caja" className="flex flex-col gap-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-between gap-4 rounded-xl bg-noche px-5 py-5 text-crema shadow-xs">
          <div>
            <p className="text-[13px] text-lavanda-claro">{totalLabel}</p>
            <p className="tnum mt-1 text-[38px] leading-none font-semibold tracking-tight text-dorado sm:text-[44px]">{format.money(s.total)}</p>
            <p className="mt-2 text-[13px] text-lavanda-claro">
              {s.salesCount} {s.salesCount === 1 ? 'venta' : 'ventas'}
              {s.voidedCount > 0 && ` · ${s.voidedCount} ${s.voidedCount === 1 ? 'anulada' : 'anuladas'}`}
            </p>
          </div>
          {s.profit !== undefined && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-noche-borde pt-3">
              <span className="flex items-center gap-2 text-[13px] text-lavanda-claro">
                <Badge tone="gold">Ganancia</Badge>
                {marg && <span>margen {marg}</span>}
              </span>
              <span className="tnum text-[20px] font-semibold text-crema">{conSigno(format.money, s.profit)}</span>
            </div>
          )}
        </div>

        <Card className="px-5 py-4">
          <p className="text-[13px] font-medium text-muted">Efectivo que debería haber en caja</p>
          <p className="tnum mt-1 text-[30px] leading-tight font-semibold tracking-tight">{format.money(s.expectedCash)}</p>
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[13px]">
            <dt className="text-muted">Fondo inicial</dt>
            <dd className="tnum text-right">{format.money(session.openingCash)}</dd>
            <dt className="text-muted">+ Efectivo cobrado</dt>
            <dd className="tnum text-right">{format.money(s.byMethod.cash)}</dd>
            <dt className="text-muted">+ Ingresos</dt>
            <dd className="tnum text-right">{format.money(s.movementsIn)}</dd>
            <dt className="text-muted">− Retiros y pagos</dt>
            <dd className="tnum text-right">{format.money(s.movementsOut)}</dd>
          </dl>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {METHODS.map((m) => {
          const v = new Dec(s.byMethod[m])
          const pct = total.isZero() ? 0 : v.div(total).times(100).toNumber()
          return (
            <Card key={m} className="flex items-center gap-3 px-4 py-3 sm:flex-col sm:items-start sm:gap-1.5 sm:py-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-dark [&_svg]:size-4">{ICONS[m]}</span>
              <p className="flex-1 text-[13px] text-muted sm:flex-none">{PAYMENT_METHOD_LABELS[m]}</p>
              <div className="text-right sm:text-left">
                <p className="tnum text-[18px] font-semibold sm:text-[22px]">{format.money(v)}</p>
                <p className="tnum text-[12px] text-muted">{total.isZero() ? '—' : `${Math.round(pct)}% de lo cobrado`}</p>
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
