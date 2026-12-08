import { Dec, formatNumber } from '@/domain/pricing/money'
import { METHODS } from '@/components/pos/cash/cashUtils'
import { useFormat } from '@/hooks/useApp'
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from '@/types/pos'

/** Barras horizontales con lo cobrado por medio de pago y su % del total. */
export function PaymentBars({ byMethod }: { byMethod: Record<PaymentMethod, string> }) {
  const format = useFormat()
  const total = METHODS.reduce((a, m) => a.plus(byMethod[m]), new Dec(0))
  return (
    <ul className="flex flex-col gap-4 px-5 py-4">
      {METHODS.map((m) => {
        const v = new Dec(byMethod[m])
        const pct = total.isZero() ? new Dec(0) : v.div(total).times(100)
        return (
          <li key={m}>
            <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
              <span className="font-medium">{PAYMENT_METHOD_LABELS[m]}</span>
              <span className="tnum">
                <span className="font-semibold">{format.money(v)}</span>
                <span className="ml-2 inline-block w-11 text-right text-muted">{formatNumber(pct, 0)}%</span>
              </span>
            </div>
            <div
              className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100"
              role="meter"
              aria-label={`${PAYMENT_METHOD_LABELS[m]}: ${formatNumber(pct, 0)}% de lo vendido`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pct.toNumber())}
            >
              <div className="h-full rounded-full bg-brand transition-[width] duration-200" style={{ width: `${pct.toFixed(2)}%` }} />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
