import type Decimal from 'decimal.js'
import { ChevronDown, ClipboardCheck, Copy, Minus, Plus, Printer, RotateCcw, Save, Scale } from 'lucide-react'
import { useId, useState } from 'react'
import { presentationPrice, priceForGrams, priceForUnits, roundCommercial } from '@/domain/pricing/engine'
import type { Evaluation } from '@/domain/pricing/calculator'
import { formatPercent, parseMoneyInput } from '@/domain/pricing/money'
import { IVA_CONDITION_LABELS } from '@/domain/pricing/options'
import { useAppData, useFormat } from '@/hooks/useApp'
import { Button, Card, cn, InfoTip } from '../ui/primitives'

interface Props {
  evaluation: Evaluation
  quantity: number
  onQuantityChange: (q: number) => void
  grams: string
  onGramsChange: (g: string) => void
  onSave: () => void
  onCopy: () => void
  onPrint: () => void
  onNew: () => void
  saving: boolean
  /** false en el link rápido: solo copiar el precio y empezar otro cálculo. */
  canSave?: boolean
}

export function ResultPanel(props: Props) {
  const { evaluation, canSave = true } = props
  return (
    <div className="flex flex-col gap-4">
      {evaluation.status === 'ok' ? <PriceCard {...props} evaluation={evaluation} /> : <IncompleteCard missing={evaluation.missing} />}
      <div className={cn('no-print grid grid-cols-2 gap-2', canSave && 'sm:grid-cols-4 lg:grid-cols-2')}>
        {canSave && (
          <Button variant="primary" onClick={props.onSave} disabled={evaluation.status !== 'ok' || props.saving}>
            <Save /> Guardar cálculo
          </Button>
        )}
        <Button variant={canSave ? 'secondary' : 'primary'} onClick={props.onCopy} disabled={evaluation.status !== 'ok'}>
          <Copy /> Copiar precio
        </Button>
        {canSave && (
          <Button onClick={props.onPrint} disabled={evaluation.status !== 'ok'}>
            <Printer /> Imprimir
          </Button>
        )}
        <Button onClick={props.onNew}>
          <RotateCcw /> Nuevo cálculo
        </Button>
      </div>
      {evaluation.status === 'ok' && <BreakdownCard evaluation={evaluation} />}
    </div>
  )
}

function IncompleteCard({ missing }: { missing: string[] }) {
  return (
    <Card className="border-dashed p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-lg bg-slate-100 text-muted">
          <ClipboardCheck className="size-5" aria-hidden />
        </span>
        <div>
          <p className="text-[15px] font-semibold">El precio aparece acá</p>
          <p className="text-[13px] text-muted">Se calcula solo, mientras completás los datos.</p>
        </div>
      </div>
      <ul className="mt-5 flex flex-col gap-2" aria-live="polite">
        {missing.map((m) => (
          <li key={m} className="flex items-start gap-2 text-[13.5px]">
            <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden />
            {m}
          </li>
        ))}
      </ul>
    </Card>
  )
}

type OkEvaluation = Extract<Evaluation, { status: 'ok' }>

function useRounding() {
  const { settings } = useAppData()
  const r = settings.rounding
  return r.enabled ? (v: Decimal.Value) => roundCommercial(v, r.step, r.mode) : null
}

function PriceCard({ evaluation, quantity, onQuantityChange, grams, onGramsChange }: Props & { evaluation: OkEvaluation }) {
  const format = useFormat()
  const { settings } = useAppData()
  const round = useRounding()
  const gramsId = useId()
  const qtyId = useId()
  const { breakdown, type } = evaluation
  const price = breakdown.finalPrice
  const isWeight = type.mode === 'weight'

  const parsedGrams = grams.trim() === '' ? null : parseMoneyInput(grams)
  const gramsPrice = parsedGrams?.ok && Number(parsedGrams.value) > 0 ? priceForGrams(price, parsedGrams.value) : null
  const total = priceForUnits(price, quantity)

  return (
    <section aria-label="Precio de venta" className="overflow-hidden rounded-xl bg-noche text-white shadow-xs">
      <div className="px-5 pt-5 pb-4 sm:px-6">
        <p className="text-[13px] font-medium text-crema/80">Precio de venta por {isWeight ? 'kilogramo' : 'unidad'}</p>
        <p className="tnum mt-1 text-[38px] leading-none font-semibold tracking-tight text-dorado sm:text-[44px]" aria-live="polite">
          {format.money(price)}
        </p>
        {round && (
          <p className="tnum mt-3 inline-flex items-center gap-2 rounded-md bg-white/10 px-2.5 py-1 text-[13px]">
            <span className="text-crema/80">Precio comercial</span>
            <span className="font-semibold">{format.money(round(price))}</span>
            <span className="text-crema/60">· múltiplos de {format.money(settings.rounding.step).replace(/,0+$/, '')}</span>
          </p>
        )}
      </div>

      {evaluation.presentations.length > 0 && (
        <dl className="border-t border-white/10">
          {evaluation.presentations.map((p) => {
            const value = presentationPrice(price, type.mode, p.quantity, p.unit)
            if (!value) return null
            const isDefault = p.id === settings.defaultPresentationId
            return (
              <div key={p.id} className="flex items-baseline justify-between gap-3 border-b border-white/10 px-5 py-2.5 last:border-b-0 sm:px-6">
                <dt className={cn('text-[13.5px] text-crema/90', isDefault && 'font-medium text-white')}>
                  {p.name}
                  {isDefault && <span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-medium">Principal</span>}
                </dt>
                <dd className="tnum text-right">
                  <span className="text-[15px] font-semibold">{format.money(value)}</span>
                  {round && <span className="ml-2 text-[12.5px] text-crema/70">{format.money(round(value))}</span>}
                </dd>
              </div>
            )
          })}
        </dl>
      )}

      <div className="no-print border-t border-white/10 bg-black/10 px-5 py-4 sm:px-6">
        {isWeight ? (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={gramsId} className="flex items-center gap-1.5 text-[12.5px] font-medium text-crema/80">
                <Scale className="size-3.5" aria-hidden /> Otra cantidad
              </label>
              <div className="relative w-36">
                <input
                  id={gramsId}
                  inputMode="decimal"
                  value={grams}
                  onChange={(e) => onGramsChange(e.target.value)}
                  placeholder="Ej.: 350"
                  className="tnum h-9 w-full rounded-lg border border-white/15 bg-white/10 pr-10 pl-3 text-white placeholder:text-crema/40 focus:border-white/40 focus:outline-none"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-crema/70">g</span>
              </div>
            </div>
            <p className="tnum text-right text-[20px] font-semibold" aria-live="polite">
              {gramsPrice ? format.money(gramsPrice) : <span className="text-[13px] font-normal text-crema/60">Ingresá los gramos</span>}
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={qtyId} className="text-[12.5px] font-medium text-crema/80">
                Cantidad
              </label>
              <div className="flex items-center rounded-lg border border-white/15 bg-white/10">
                <button
                  type="button"
                  aria-label="Restar una unidad"
                  className="flex size-9 items-center justify-center text-white hover:bg-white/10 disabled:opacity-40"
                  onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                >
                  <Minus className="size-4" />
                </button>
                <input
                  id={qtyId}
                  inputMode="numeric"
                  value={quantity}
                  onChange={(e) => {
                    const n = Number.parseInt(e.target.value.replace(/\D/g, ''), 10)
                    onQuantityChange(Number.isFinite(n) && n > 0 ? Math.min(n, 9999) : 1)
                  }}
                  className="tnum h-9 w-14 bg-transparent text-center text-white focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Sumar una unidad"
                  className="flex size-9 items-center justify-center text-white hover:bg-white/10"
                  onClick={() => onQuantityChange(Math.min(9999, quantity + 1))}
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[12.5px] text-crema/70">Total por {quantity} {quantity === 1 ? 'unidad' : 'unidades'}</p>
              <p className="tnum text-[20px] font-semibold" aria-live="polite">
                {format.money(total)}
                {round && <span className="ml-2 text-[13px] font-normal text-crema/70">{format.money(round(total))}</span>}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

const BREAKDOWN_KEY = 'almasana:ui:desglose-abierto'

function BreakdownCard({ evaluation }: { evaluation: OkEvaluation }) {
  const format = useFormat()
  const [open, setOpen] = useState(() => localStorage.getItem(BREAKDOWN_KEY) === '1')
  const b = evaluation.breakdown
  const ivaLabel =
    evaluation.ivaCondition === 'add' ? `IVA (${formatPercent(b.ivaPercent)})` : IVA_CONDITION_LABELS[evaluation.ivaCondition]

  const factor = (d: Decimal) => format.number(d, Math.max(2, d.decimalPlaces()))
  const formula = [
    format.money(b.cost),
    !b.discountFactor.equals(1) && factor(b.discountFactor),
    !b.ivaFactor.equals(1) && factor(b.ivaFactor),
    !b.freightFactor.equals(1) && factor(b.freightFactor),
    factor(b.profitFactor),
  ]
    .filter(Boolean)
    .join(' × ')

  return (
    <Card>
      <details
        open={open}
        onToggle={(e) => {
          const next = e.currentTarget.open
          setOpen(next)
          localStorage.setItem(BREAKDOWN_KEY, next ? '1' : '0')
        }}
        className="group"
      >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 select-none group-open:border-b group-open:border-line [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-1.5">
          <h2 className="text-[14px] font-semibold whitespace-nowrap">Cómo se calculó</h2>
          <InfoTip>Orden fijo: primero el descuento, después el IVA, el flete y por último la ganancia. Ningún valor intermedio se redondea.</InfoTip>
        </span>
        <span className="flex items-center gap-2 text-[12.5px] text-muted">
          <span className="tnum hidden truncate group-open:hidden sm:inline">Costo {format.money(b.accumulatedCost)} + ganancia {format.money(b.profitAmount)}</span>
          <ChevronDown className="size-4 transition-transform duration-150 group-open:rotate-180" aria-hidden />
        </span>
      </summary>
      <dl className="px-5 py-2 text-[13.5px]">
        <Row label="Precio de costo original" value={format.money(b.cost)} />
        <Row
          label={`Descuento (${formatPercent(b.discountPercent)})`}
          value={b.discountAmount.isZero() ? format.money(0) : `− ${format.money(b.discountAmount)}`}
          tone={b.discountAmount.isZero() ? 'muted' : 'minus'}
        />
        <Row label="Costo con descuento" value={format.money(b.costAfterDiscount)} strong />
        <Row label={ivaLabel} value={b.ivaAmount.isZero() ? format.money(0) : `+ ${format.money(b.ivaAmount)}`} tone={b.ivaAmount.isZero() ? 'muted' : 'plus'} />
        <Row label="Costo con IVA" value={format.money(b.costWithIva)} strong />
        <Row
          label={`Flete (${formatPercent(b.freightPercent)})`}
          value={b.freightAmount.isZero() ? format.money(0) : `+ ${format.money(b.freightAmount)}`}
          tone={b.freightAmount.isZero() ? 'muted' : 'plus'}
        />
      </dl>
      <div className="mx-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-line ring-inset">
          <p className="text-[12px] font-medium text-muted">Costo total acumulado</p>
          <p className="tnum mt-0.5 text-[16px] font-semibold">{format.money(b.accumulatedCost)}</p>
          <p className="text-[11.5px] text-muted">Lo que te cuesta el producto</p>
        </div>
        <div className="rounded-lg bg-brand-soft/60 px-3 py-2.5 ring-1 ring-brand/20 ring-inset">
          <p className="text-[12px] font-medium text-brand-dark/80">Ganancia ({formatPercent(b.profitPercent)})</p>
          <p className="tnum mt-0.5 text-[16px] font-semibold text-brand-dark">+ {format.money(b.profitAmount)}</p>
          <p className="text-[11.5px] text-brand-dark/70">Recargo sobre el costo acumulado</p>
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between border-t border-line px-5 py-3.5">
        <span className="text-[14px] font-semibold">Precio final</span>
        <span className="tnum text-[16px] font-semibold">{format.money(b.finalPrice)}</span>
      </div>
      <p className="tnum border-t border-line bg-slate-50/60 px-5 py-2.5 text-[12px] break-words text-muted">
        {formula} = {format.money(b.finalPrice)}
      </p>
      </details>
    </Card>
  )
}

function Row({ label, value, tone, strong }: { label: string; value: string; tone?: 'plus' | 'minus' | 'muted'; strong?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 py-1.5', strong && 'border-b border-dashed border-line pb-2.5')}>
      <dt className={cn(strong ? 'font-medium' : 'text-muted')}>{label}</dt>
      <dd
        className={cn(
          'tnum text-right whitespace-nowrap',
          strong && 'font-medium',
          tone === 'minus' && 'text-red-700',
          tone === 'plus' && 'text-ink',
          tone === 'muted' && 'text-slate-400',
        )}
      >
        {value}
      </dd>
    </div>
  )
}
