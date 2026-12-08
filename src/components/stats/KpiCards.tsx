import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge, Card, cn } from '@/components/ui/primitives'
import type Decimal from 'decimal.js'
import { Dec, formatNumber } from '@/domain/pricing/money'
import { useFormat } from '@/hooks/useApp'
import type { Stats } from '@/types/pos'
import { margen, conSigno } from '@/components/pos/cash/cashUtils'

/** Variación contra el período anterior. */
function Delta({ cur, prev, label }: { cur: Decimal.Value; prev: Decimal.Value | undefined; label: string }) {
  if (prev === undefined) return <p className="h-5 text-[12px] text-muted">Comparando…</p>
  const c = new Dec(cur)
  const p = new Dec(prev)
  let body: ReactNode
  let tone = 'text-muted'
  if (p.isZero()) {
    body = c.isZero() ? <>Igual que {label}</> : <>Sin ventas {label}</>
  } else {
    const pct = c.minus(p).div(p.abs()).times(100)
    const rounded = pct.toDecimalPlaces(0)
    if (rounded.isZero()) {
      body = (
        <>
          <Minus className="size-3.5" aria-hidden /> Igual que {label}
        </>
      )
    } else {
      const up = pct.isPositive()
      tone = up ? 'text-brand-dark' : 'text-amber-800'
      body = (
        <>
          {up ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
          <span className="tnum font-semibold">
            {up ? '+' : '−'}
            {formatNumber(pct.abs(), 0)}%
          </span>
          <span className="text-muted">vs. {label}</span>
        </>
      )
    }
  }
  return <p className={cn('flex flex-wrap items-center gap-x-1 text-[12px] leading-5', tone)}>{body}</p>
}

function Kpi({ label, value, extra, delta, accent }: { label: string; value: string; extra?: ReactNode; delta: ReactNode; accent?: boolean }) {
  return (
    <Card className={cn('flex flex-col gap-1 px-4 py-3.5 sm:px-5 sm:py-4', accent && 'bg-crema/40 ring-1 ring-dorado ring-inset')}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        {extra}
      </div>
      <p className="tnum text-[19px] leading-tight font-semibold tracking-tight break-all min-[400px]:text-[22px] sm:text-[26px]">{value}</p>
      {delta}
    </Card>
  )
}

export function KpiCards({ stats, prev, prevLabel }: { stats: Stats; prev: Stats | null; prevLabel: string }) {
  const format = useFormat()
  const marg = margen(stats.profit, stats.total)
  return (
    <section aria-label="Resumen del período" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Kpi label="Vendido" value={format.money(stats.total)} delta={<Delta cur={stats.total} prev={prev?.total} label={prevLabel} />} />
      <Kpi
        label="Ganancia"
        accent
        value={conSigno(format.money, stats.profit)}
        extra={marg && <Badge tone="gold">Margen {marg}</Badge>}
        delta={<Delta cur={stats.profit} prev={prev?.profit} label={prevLabel} />}
      />
      <Kpi
        label="Ventas"
        value={String(stats.salesCount)}
        extra={stats.voidedCount > 0 ? <span className="text-[12px] text-muted">{stats.voidedCount} anul.</span> : undefined}
        delta={<Delta cur={stats.salesCount} prev={prev?.salesCount} label={prevLabel} />}
      />
      <Kpi label="Ticket promedio" value={format.money(stats.averageTicket)} delta={<Delta cur={stats.averageTicket} prev={prev?.averageTicket} label={prevLabel} />} />
    </section>
  )
}
