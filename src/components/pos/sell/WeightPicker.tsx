import { AlertTriangle } from 'lucide-react'
import { useId, useState } from 'react'
import { useAppData, useFormat } from '@/hooks/useApp'
import type { Product, ProductType } from '@/types'
import { Dialog } from '../../ui/dialog'
import { Button, cn } from '../../ui/primitives'
import { ProductThumb } from '../ProductThumb'
import { formatQuantity, formatStock, gramsToKg, lineSubtotal, stockLevel } from './cart'

const QUICK = [
  { grams: 100, label: '100 g' },
  { grams: 250, label: '250 g' },
  { grams: 500, label: '500 g' },
  { grams: 1000, label: '1 kg' },
]

interface Props {
  product: Product | null
  type: ProductType | undefined
  /** Lo que ya está en el ticket de este producto, en kg. */
  inCartKg: string | null
  onOpenChange: (open: boolean) => void
  onConfirm: (product: Product, kg: string) => void
}

/** Selector rápido de gramos para productos sueltos: un toque en 100/250/500 g o 1 kg, o escribir los gramos. */
export function WeightPicker({ product, type, inCartKg, onOpenChange, onConfirm }: Props) {
  return (
    <Dialog
      open={product !== null}
      onOpenChange={onOpenChange}
      title={product?.name ?? 'Cantidad'}
      description={product ? 'Elegí cuánto lleva. Se suma al ticket.' : undefined}
      size="sm"
    >
      {/* Se monta de nuevo con cada producto: arranca siempre con el campo vacío. */}
      {product && <PickerBody key={product.id} product={product} type={type} inCartKg={inCartKg} onConfirm={onConfirm} />}
    </Dialog>
  )
}

function PickerBody({ product, type, inCartKg, onConfirm }: { product: Product; type: ProductType | undefined; inCartKg: string | null; onConfirm: Props['onConfirm'] }) {
  const { settings } = useAppData()
  const format = useFormat()
  const inputId = useId()
  const [grams, setGrams] = useState('')
  const price = product.finalPrice ?? '0'
  const typedKg = grams.trim() ? gramsToKg(grams) : null
  const invalid = grams.trim() !== '' && typedKg === null
  const { level, left } = stockLevel(product, inCartKg ?? 0)

  const submit = () => {
    if (typedKg) onConfirm(product, typedKg)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <ProductThumb product={product} type={type} className="size-12 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="tnum text-[15px] font-semibold">
            {format.money(lineSubtotal(price, 1, settings.rounding))} <span className="text-[13px] font-normal text-muted">por kg</span>
          </p>
          {inCartKg && <p className="text-[12.5px] text-muted">Ya hay {formatQuantity(inCartKg, 'weight')} en el ticket.</p>}
        </div>
      </div>

      {left !== null && (level === 'out' || level === 'low') && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900 ring-1 ring-amber-200 ring-inset">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          {level === 'out' ? 'Sin stock cargado. Podés venderlo igual.' : `Quedan ${formatStock(left, 'weight')}.`}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        {QUICK.map((q) => {
          const kg = String(q.grams / 1000)
          return (
            <button
              key={q.grams}
              type="button"
              onClick={() => onConfirm(product, kg)}
              className="flex min-h-16 flex-col items-center justify-center rounded-xl border border-line bg-surface px-2 py-2 transition-colors duration-150 hover:border-brand hover:bg-brand-soft/60 active:bg-brand-soft"
            >
              <span className="text-[17px] font-semibold tracking-tight">{q.label}</span>
              <span className="tnum text-[13px] text-muted">{format.money(lineSubtotal(price, kg, settings.rounding))}</span>
            </button>
          )
        })}
      </div>

      <form
        className="flex flex-col gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <label htmlFor={inputId} className="text-[13px] font-medium">
          Otra cantidad
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              id={inputId}
              inputMode="numeric"
              enterKeyHint="done"
              autoComplete="off"
              autoFocus={window.matchMedia('(min-width: 1024px)').matches}
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              placeholder="Ej.: 350"
              aria-invalid={invalid}
              aria-describedby={`${inputId}-hint`}
              className={cn(
                'tnum h-11 w-full rounded-lg border border-line bg-surface pr-9 pl-3 text-[16px] shadow-xs placeholder:text-slate-400',
                'focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none aria-[invalid=true]:border-danger',
              )}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[14px] text-muted">g</span>
          </div>
          <Button type="submit" variant="primary" className="h-11 px-4" disabled={!typedKg}>
            Agregar
          </Button>
        </div>
        <p id={`${inputId}-hint`} className="tnum min-h-5 text-[13px]" aria-live="polite">
          {invalid ? (
            <span className="text-danger">Escribí los gramos, solo números.</span>
          ) : typedKg ? (
            <span>
              {formatQuantity(typedKg, 'weight')} · <strong className="font-semibold">{format.money(lineSubtotal(price, typedKg, settings.rounding))}</strong>
            </span>
          ) : (
            <span className="text-muted">
              Escribí los gramos y <span className="pointer-coarse:hidden">apretá Enter</span>
              <span className="pointer-fine:hidden">tocá Agregar</span>.
            </span>
          )}
        </p>
      </form>
    </div>
  )
}
