import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Dec } from '@/domain/pricing/money'
import { useFormat } from '@/hooks/useApp'
import type { StatsDay } from '@/types/pos'
import { dayLong, dayNumber, shortDay } from './periods'
import { useElementWidth } from './useElementWidth'
import { conSigno } from '@/components/pos/cash/cashUtils'

const H = 220
const M = { top: 12, right: 8, bottom: 28, left: 56 }
const compact = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 })

/** Tope "redondo" del eje: 1, 2, 2,5 o 5 por potencia de 10. */
function niceMax(v: number): number {
  if (v <= 0) return 1000
  const p = 10 ** Math.floor(Math.log10(v))
  const f = v / p
  const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10
  return step * p
}

/** Barras por día: lo vendido en lavanda y, adentro, la parte que es ganancia en dorado. */
export function DailyChart({ days, showProfit }: { days: StatsDay[]; showProfit: boolean }) {
  const format = useFormat()
  const [wrapRef, width] = useElementWidth<HTMLDivElement>()
  const lastWithSales = days.reduce((acc, d, i) => (d.salesCount > 0 ? i : acc), days.length - 1)
  const [picked, setPicked] = useState<number | null>(null)
  const sel = Math.min(picked ?? lastWithSales, days.length - 1)

  const totals = days.map((d) => Math.max(0, new Dec(d.total).toNumber()))
  const profits = days.map((d) => Math.max(0, new Dec(d.profit).toNumber()))
  const top = niceMax(Math.max(0, ...totals))
  const innerW = Math.max(0, width - M.left - M.right)
  const innerH = H - M.top - M.bottom
  const band = days.length > 0 ? innerW / days.length : 0
  const barW = Math.max(2, Math.min(40, band * 0.68))
  const y = (v: number) => M.top + innerH - (v / top) * innerH
  const useWeekday = days.length <= 7 && band >= 52
  const every = Math.max(1, Math.ceil(days.length / Math.max(1, Math.floor(innerW / (useWeekday ? 56 : 26)))))

  const pickAt = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((e.clientX - rect.left - M.left) / band)
    if (i >= 0 && i < days.length) setPicked(i)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: sel - 1, ArrowRight: sel + 1, Home: 0, End: days.length - 1 }
    const next = moves[e.key]
    if (next === undefined) return
    e.preventDefault()
    setPicked(Math.max(0, Math.min(days.length - 1, next)))
  }

  const d = days[sel]
  const best = days.reduce((b, _x, i) => (totals[i]! > totals[b]! ? i : b), 0)
  const summary = `Gráfico de barras de lo vendido por día, ${days.length} días. El mejor día fue ${dayLong(days[best]?.date ?? '')} con ${format.money(days[best]?.total ?? '0')}.`

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-4">
        <div aria-live="polite" className="min-h-11">
          {d && (
            <>
              <p className="text-[12.5px] text-muted first-letter:uppercase">{dayLong(d.date)}</p>
              <p className="tnum text-[14px]">
                <span className="font-semibold">{format.money(d.total)}</span> vendido
                {showProfit && (
                  <>
                    {' · '}
                    <span className="font-semibold">{conSigno(format.money, d.profit)}</span> de ganancia
                  </>
                )}
                <span className="text-muted">
                  {' · '}
                  {d.salesCount} {d.salesCount === 1 ? 'venta' : 'ventas'}
                </span>
              </p>
            </>
          )}
        </div>
        <ul className="flex gap-3 text-[12.5px] text-muted" aria-label="Referencias">
          <li className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-brand" aria-hidden /> Vendido
          </li>
          {showProfit && (
            <li className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-dorado ring-1 ring-[#c9a94a]" aria-hidden /> Ganancia
            </li>
          )}
        </ul>
      </div>

      <div
        ref={wrapRef}
        tabIndex={0}
        role="group"
        onKeyDown={onKey}
        aria-label={`${summary} Usá las flechas para recorrer los días.`}
        className="mx-2 mt-1 rounded-lg focus-visible:outline-2"
      >
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-hidden className="block touch-pan-y select-none" onPointerMove={pickAt} onPointerDown={pickAt}>
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={M.left} x2={width - M.right} y1={y(top * f)} y2={y(top * f)} stroke="var(--color-line)" strokeDasharray={f === 0 ? undefined : '3 4'} />
                <text x={M.left - 8} y={y(top * f)} dy="0.32em" textAnchor="end" fontSize={11.5} fill="var(--color-muted)" className="tnum">
                  ${compact.format(top * f)}
                </text>
              </g>
            ))}
            {days.map((day, i) => {
              const cx = M.left + band * i + band / 2
              const t = totals[i]!
              const p = Math.min(profits[i]!, t)
              const active = i === sel
              return (
                <g key={day.date}>
                  {active && <rect x={M.left + band * i + 1} y={M.top} width={Math.max(1, band - 2)} height={innerH} rx={4} fill="var(--color-brand-soft)" />}
                  {t > 0 && <rect x={cx - barW / 2} y={y(t)} width={barW} height={Math.max(1.5, y(0) - y(t))} rx={Math.min(4, barW / 3)} fill={active ? 'var(--color-brand-dark)' : 'var(--color-brand)'} />}
                  {showProfit && p > 0 && <rect x={cx - barW * 0.28} y={y(p)} width={barW * 0.56} height={Math.max(1, y(0) - y(p))} rx={Math.min(3, barW / 5)} fill="var(--color-dorado)" />}
                  {(i % every === 0 || active) && (
                    <text x={cx} y={H - 9} textAnchor="middle" fontSize={11.5} fill={active ? 'var(--color-ink)' : 'var(--color-muted)'} fontWeight={active ? 600 : 400} className="tnum">
                      {useWeekday ? shortDay(day.date) : dayNumber(day.date)}
                    </text>
                  )}
                </g>
              )
            })}
          </svg>
        )}
        {width === 0 && <div style={{ height: H }} />}
      </div>

      <details className="border-t border-line px-5 py-2.5 text-[13px]">
        <summary className="cursor-pointer rounded font-medium text-brand-dark">Ver los datos en una tabla</summary>
        <table className="mt-2 w-full text-left text-[13px]">
          <thead>
            <tr className="text-[12px] text-muted">
              <th scope="col" className="py-1 font-medium">Día</th>
              <th scope="col" className="py-1 text-right font-medium">Ventas</th>
              <th scope="col" className="py-1 text-right font-medium">Vendido</th>
              {showProfit && <th scope="col" className="py-1 text-right font-medium">Ganancia</th>}
            </tr>
          </thead>
          <tbody className="tnum">
            {days.map((day) => (
              <tr key={day.date} className="border-t border-line">
                <th scope="row" className="py-1 font-normal">{shortDay(day.date)}</th>
                <td className="py-1 text-right">{day.salesCount}</td>
                <td className="py-1 text-right">{format.money(day.total)}</td>
                {showProfit && <td className="py-1 text-right">{conSigno(format.money, day.profit)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}
