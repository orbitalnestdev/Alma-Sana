import type Decimal from 'decimal.js'
import { Minus, Plus, ReceiptText, ShoppingBasket, Trash2, X } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Dec } from '@/domain/pricing/money'
import { useFormat } from '@/hooks/useApp'
import { Button, cn, Kbd } from '../../ui/primitives'
import { ProductThumb } from '../ProductThumb'
import { formatStock, gramsToKg, kgToGrams, stockLevel, type DiscountState, type PricedLine } from './cart'

export interface TicketProps {
  lines: PricedLine[]
  subtotal: Decimal
  discount: DiscountState
  discountText: string
  note: string
  total: Decimal
  onQuantity: (productId: string, quantity: string) => void
  onRemove: (productId: string) => void
  onDiscount: (text: string) => void
  onNote: (text: string) => void
  onClear: () => void
}

/** Líneas del ticket con su cantidad editable. Lo usan el panel de escritorio y la hoja del celular. */
export function TicketLines({ lines, onQuantity, onRemove }: Pick<TicketProps, 'lines' | 'onQuantity' | 'onRemove'>) {
  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
        <span className="mb-3 flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
          <ShoppingBasket className="size-5" aria-hidden />
        </span>
        <p className="text-[14px] font-medium">El ticket está vacío</p>
        <p className="mt-1 max-w-56 text-[13px] text-muted">Tocá un producto o buscalo por nombre o código.</p>
      </div>
    )
  }
  return (
    <ul className="divide-y divide-line" aria-label="Productos del ticket">
      {lines.map((l) => (
        <TicketLine key={l.line.productId} item={l} onQuantity={onQuantity} onRemove={onRemove} />
      ))}
    </ul>
  )
}

function TicketLine({ item, onQuantity, onRemove }: { item: PricedLine; onQuantity: TicketProps['onQuantity']; onRemove: TicketProps['onRemove'] }) {
  const format = useFormat()
  const { product, line, mode, type, subtotal } = item
  const qty = line.quantity
  const { level, left } = stockLevel(product, qty)
  const stockNote =
    product.stock === null || left === null
      ? null
      : level === 'out'
        ? new Dec(product.stock).lessThanOrEqualTo(0)
          ? 'Sin stock cargado'
          : `Supera el stock: hay ${formatStock(product.stock, mode)}`
        : level === 'low'
          ? `Stock bajo: quedan ${formatStock(left, mode)}`
          : null

  return (
    <li className="flex gap-3 px-4 py-3">
      <ProductThumb product={product} type={type} className="mt-0.5 size-10 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 text-[14px] leading-snug font-medium">{product.name}</p>
          <p className="tnum shrink-0 text-[15px] font-semibold">{format.money(subtotal)}</p>
        </div>
        <div className="mt-2 flex items-center gap-2">
          {mode === 'unit' ? (
            <UnitStepper name={product.name} value={qty} onChange={(q) => onQuantity(product.id, q)} />
          ) : (
            <GramsInput name={product.name} kg={qty} onChange={(kg) => onQuantity(product.id, kg)} />
          )}
          <span className="tnum min-w-0 flex-1 truncate text-[12.5px] text-muted">
            {format.money(product.finalPrice ?? 0)} {mode === 'weight' ? '/kg' : 'c/u'}
          </span>
          <button
            type="button"
            onClick={() => onRemove(product.id)}
            aria-label={`Quitar ${product.name}`}
            className="-mr-1.5 flex size-11 shrink-0 lg:size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-danger"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {stockNote && <p className="mt-1.5 text-[12.5px] font-medium text-amber-800">{stockNote}</p>}
      </div>
    </li>
  )
}

function UnitStepper({ name, value, onChange }: { name: string; value: string; onChange: (q: string) => void }) {
  const n = Number.parseInt(value, 10) || 1
  return (
    <div className="flex h-11 items-center rounded-lg border border-line bg-surface shadow-xs lg:h-9">
      <button
        type="button"
        aria-label={`Restar una unidad de ${name}`}
        disabled={n <= 1}
        onClick={() => onChange(String(n - 1))}
        className="flex size-11 items-center justify-center rounded-l-lg lg:size-9 text-ink transition-colors hover:bg-slate-100 disabled:opacity-35"
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="tnum min-w-8 text-center text-[14px] font-semibold" aria-label={`${n} unidades`}>
        {n}
      </span>
      <button
        type="button"
        aria-label={`Sumar una unidad de ${name}`}
        disabled={n >= 9999}
        onClick={() => onChange(String(n + 1))}
        className="flex size-11 items-center justify-center rounded-r-lg lg:size-9 text-ink transition-colors hover:bg-slate-100 disabled:opacity-35"
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  )
}

/** Gramos editables: se aplican al salir del campo o con Enter. Si lo escrito no es válido, vuelve al valor anterior. */
function GramsInput({ name, kg, onChange }: { name: string; kg: string; onChange: (kg: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? kgToGrams(kg)
  const commit = () => {
    if (draft === null) return
    const next = gramsToKg(draft)
    if (next) onChange(next)
    setDraft(null)
  }
  return (
    <label className="relative flex h-11 w-[104px] shrink-0 items-center lg:h-9">
      <span className="sr-only">Gramos de {name}</span>
      <input
        inputMode="numeric"
        enterKeyHint="done"
        autoComplete="off"
        value={shown}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commit()
            e.currentTarget.blur()
          } else if (e.key === 'Escape' && draft !== null) {
            e.stopPropagation()
            setDraft(null)
          }
        }}
        className="tnum h-11 w-full rounded-lg border border-line bg-surface pr-7 pl-2.5 text-[16px] font-semibold lg:h-9 lg:text-[14px] shadow-xs focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none"
      />
      <span className="pointer-events-none absolute right-2.5 text-[13px] text-muted">g</span>
    </label>
  )
}

/** Descuento y nota, detrás de links discretos para no sumar ruido al caso común. */
export function TicketExtras({ discount, discountText, note, onDiscount, onNote, subtotal }: Pick<TicketProps, 'discount' | 'discountText' | 'note' | 'onDiscount' | 'onNote' | 'subtotal'>) {
  const format = useFormat()
  const discountId = useId()
  const noteId = useId()
  const [showDiscount, setShowDiscount] = useState(discountText !== '')
  const [showNote, setShowNote] = useState(note !== '')
  const discountOpen = showDiscount || discountText !== ''
  const noteOpen = showNote || note !== ''

  return (
    <div className="flex flex-col gap-2.5">
      {discountOpen && (
        <div className="flex flex-col gap-1">
          <label htmlFor={discountId} className="text-[12.5px] font-medium text-muted">
            Descuento en pesos
          </label>
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[14px] text-muted">$</span>
              <input
                id={discountId}
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                autoFocus={showDiscount && discountText === ''}
                value={discountText}
                onChange={(e) => onDiscount(e.target.value)}
                placeholder="0"
                aria-invalid={!discount.ok}
                aria-describedby={`${discountId}-msg`}
                className="tnum h-11 w-full rounded-lg border border-line bg-surface pr-3 pl-7 text-[16px] shadow-xs lg:h-9 lg:text-[14px] focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none aria-[invalid=true]:border-danger"
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="max-lg:min-h-11 max-lg:min-w-11"
              aria-label="Quitar descuento"
              onClick={() => {
                onDiscount('')
                setShowDiscount(false)
              }}
            >
              <Trash2 />
            </Button>
          </div>
          <p id={`${discountId}-msg`} className="text-[12.5px]">
            {!discount.ok ? (
              <span className="text-danger" role="alert">
                {discount.error}
              </span>
            ) : discount.value.greaterThan(0) && subtotal.greaterThan(0) ? (
              <span className="text-muted">
                {discount.value.div(subtotal).times(100).toDecimalPlaces(1).toFixed().replace('.', ',')}% sobre {format.money(subtotal)}
              </span>
            ) : null}
          </p>
        </div>
      )}
      {noteOpen && (
        <div className="flex flex-col gap-1">
          <label htmlFor={noteId} className="text-[12.5px] font-medium text-muted">
            Nota
          </label>
          <div className="flex items-center gap-1.5">
            <input
              id={noteId}
              autoComplete="off"
              autoFocus={showNote && note === ''}
              maxLength={300}
              enterKeyHint="done"
              value={note}
              onChange={(e) => onNote(e.target.value)}
              placeholder="Ej.: encargo de Marta"
              className="h-11 w-full flex-1 rounded-lg border border-line bg-surface px-3 text-[16px] shadow-xs lg:h-9 lg:text-[14px] focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none"
            />
            <Button
              variant="ghost"
              size="icon"
              className="max-lg:min-h-11 max-lg:min-w-11"
              aria-label="Quitar nota"
              onClick={() => {
                onNote('')
                setShowNote(false)
              }}
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      )}
      {(!discountOpen || !noteOpen) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {!discountOpen && <LinkButton onClick={() => setShowDiscount(true)}>Agregar descuento</LinkButton>}
          {!noteOpen && <LinkButton onClick={() => setShowNote(true)}>Agregar nota</LinkButton>}
        </div>
      )}
    </div>
  )
}

function LinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-mx-1 inline-flex min-h-11 items-center rounded px-1 py-1 text-[13px] font-medium text-brand-dark lg:min-h-0 underline decoration-brand/30 underline-offset-4 transition-colors hover:decoration-brand"
    >
      {children}
    </button>
  )
}

/** Subtotal, descuento y total grande (anunciado a lectores de pantalla cuando cambia). */
export function TicketTotals({ subtotal, discount, total, size = 'lg' }: Pick<TicketProps, 'subtotal' | 'discount' | 'total'> & { size?: 'lg' | 'md' }) {
  const format = useFormat()
  const hasDiscount = discount.ok && discount.value.greaterThan(0)
  return (
    <div className="flex flex-col gap-1">
      {hasDiscount && (
        <>
          <Row label="Subtotal" value={format.money(subtotal)} />
          <Row label="Descuento" value={`− ${format.money(discount.value)}`} />
        </>
      )}
      <div className="flex items-baseline justify-between gap-3" aria-live="polite" aria-atomic="true">
        <span className="text-[14px] font-medium text-muted">Total</span>
        <span className={cn('tnum leading-none font-semibold tracking-tight text-ink', size === 'lg' ? 'text-[40px]' : 'text-[30px]')}>
          {format.money(total)}
        </span>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="tnum flex items-baseline justify-between text-[13.5px] text-muted">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

export function CheckoutButton({ disabled, onClick, showKbd = true }: { disabled: boolean; onClick: () => void; showKbd?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-brand text-[17px] font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-brand-hover active:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-45"
    >
      <ReceiptText className="size-5" aria-hidden />
      Cobrar
      {showKbd && <span className="ml-1 hidden rounded border border-white/30 px-1 text-[11px] font-medium text-white/85 lg:inline">F9</span>}
    </button>
  )
}

/** Panel fijo del ticket en escritorio. */
export function TicketPanel(props: TicketProps & { onCheckout: () => void; canCheckout: boolean }) {
  const count = props.lines.length
  return (
    <section aria-label="Ticket" className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xs">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-4">
        <h2 className="flex items-baseline gap-2 text-[15px] font-semibold tracking-tight">
          Ticket
          {count > 0 && (
            <span className="text-[13px] font-normal text-muted">
              {count} {count === 1 ? 'producto' : 'productos'}
            </span>
          )}
        </h2>
        {count > 0 && (
          <Button variant="ghost" size="sm" className="-mr-2 text-muted" onClick={props.onClear}>
            <Trash2 /> Vaciar
          </Button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <TicketLines lines={props.lines} onQuantity={props.onQuantity} onRemove={props.onRemove} />
      </div>
      <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-slate-50/60 px-4 pt-3 pb-4">
        {count > 0 && <TicketExtras {...props} />}
        <TicketTotals subtotal={props.subtotal} discount={props.discount} total={props.total} />
        <CheckoutButton disabled={!props.canCheckout} onClick={props.onCheckout} />
        <p className="hidden items-center justify-center gap-3 text-[12px] text-muted lg:flex">
          <span>
            <Kbd>F2</Kbd> buscar
          </span>
          <span>
            <Kbd>F9</Kbd> cobrar
          </span>
          <span>
            <Kbd>Esc</Kbd> cerrar
          </span>
        </p>
      </div>
    </section>
  )
}
