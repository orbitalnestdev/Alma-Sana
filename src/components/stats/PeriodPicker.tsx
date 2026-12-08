import { useId, useState } from 'react'
import { fechaAR } from '@/api/pos'
import { Card, cn, Field, Input } from '@/components/ui/primitives'
import { addDays, isValidDate, PERIOD_KINDS, PERIOD_LABELS, rangeFor, rangeLabel, type Period, type PeriodKind } from './periods'

/** Selector de período: atajos y rango personalizado. */
export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const fromId = useId()
  const toId = useId()
  const [from, setFrom] = useState(value.kind === 'custom' ? value.from : addDays(fechaAR(), -6))
  const [to, setTo] = useState(value.kind === 'custom' ? value.to : fechaAR())
  const [custom, setCustom] = useState(value.kind === 'custom')

  const pick = (k: PeriodKind) => {
    if (k === 'custom') {
      setCustom(true)
      if (isValidDate(from) && isValidDate(to) && from <= to) onChange({ kind: 'custom', from, to })
      return
    }
    setCustom(false)
    onChange(rangeFor(k))
  }

  const changeCustom = (f: string, t: string) => {
    setFrom(f)
    setTo(t)
    if (isValidDate(f) && isValidDate(t) && f <= t) onChange({ kind: 'custom', from: f, to: t })
  }
  const invalid = custom && isValidDate(from) && isValidDate(to) && from > to
  const hoy = fechaAR()

  return (
    <Card className="no-print px-4 py-3.5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="radiogroup" aria-label="Período" className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 sm:flex sm:flex-wrap">
          {PERIOD_KINDS.map((k) => {
            const active = custom ? k === 'custom' : value.kind === k
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => pick(k)}
                className={cn(
                  'h-8 rounded-md px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 max-lg:h-11 max-sm:px-1',
                  active ? 'bg-surface text-brand-dark shadow-xs ring-1 ring-line' : 'text-slate-700 hover:bg-white/60 hover:text-ink active:bg-white/80',
                )}
              >
                {PERIOD_LABELS[k]}
              </button>
            )
          })}
        </div>
        <p className="text-[13.5px] font-medium first-letter:uppercase lg:text-right" aria-live="polite">
          {rangeLabel(value.from, value.to)}
        </p>
      </div>
      {custom && (
        <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 sm:flex sm:items-start">
          <Field label="Desde" htmlFor={fromId} className="sm:w-44">
            <Input id={fromId} type="date" max={hoy} value={from} onChange={(e) => changeCustom(e.target.value, to)} aria-invalid={invalid || undefined} />
          </Field>
          <Field label="Hasta" htmlFor={toId} className="sm:w-44" error={invalid ? '"Hasta" tiene que ser igual o posterior a "Desde".' : undefined}>
            <Input id={toId} type="date" max={hoy} value={to} onChange={(e) => changeCustom(from, e.target.value)} aria-invalid={invalid || undefined} />
          </Field>
        </div>
      )}
    </Card>
  )
}
