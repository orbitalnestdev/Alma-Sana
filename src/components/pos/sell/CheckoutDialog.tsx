import * as DialogPrimitive from '@radix-ui/react-dialog'
import Decimal from 'decimal.js'
import { AlertCircle, ArrowLeftRight, Banknote, Check, CreditCard, Loader2, Plus, Split, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { Dec, parseMoneyInput } from '@/domain/pricing/money'
import { useFormat } from '@/hooks/useApp'
import { PAYMENT_METHOD_LABELS, type PaymentInput, type PaymentMethod } from '@/types/pos'
import { SheetHandle, sheetClasses } from '../../ui/dialog'
import { useSwipeToClose } from '../../ui/useSwipeToClose'
import { Button, cn, Kbd } from '../../ui/primitives'
import { apiAmount } from './cart'

const METHODS: Array<{ value: PaymentMethod; icon: ReactNode }> = [
  { value: 'cash', icon: <Banknote aria-hidden /> },
  { value: 'transfer', icon: <ArrowLeftRight aria-hidden /> },
  { value: 'card', icon: <CreditCard aria-hidden /> },
]

const MAX_ROWS = 4

export interface CheckoutResult {
  payments: PaymentInput[]
  cashReceived: string | null
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  total: Decimal
  itemsLabel: string
  busy: boolean
  error: string | null
  onConfirm: (result: CheckoutResult) => void
}

/** Cobro: efectivo con vuelto en un toque, transferencia, tarjeta o pago dividido. */
export function CheckoutDialog({ open, onOpenChange, ...rest }: Props) {
  const swipeRef = useSwipeToClose(() => {
    if (!rest.busy) onOpenChange(false)
  })
  // El contenido se desmonta al cerrar: cada apertura arranca limpia (Efectivo, monto justo).
  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(o) => {
        if (!rest.busy) onOpenChange(o)
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="anim-overlay fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          ref={swipeRef}
          onOpenAutoFocus={(e) => {
            // En el celular no se abre el teclado de golpe: el caso común (efectivo justo) es un toque.
            if (!window.matchMedia('(min-width: 1024px)').matches) e.preventDefault()
          }}
          className={cn(
            'anim-dialog fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col',
            'overflow-hidden rounded-2xl border border-line bg-surface shadow-pop focus:outline-none',
            sheetClasses,
          )}
        >
          <SheetHandle />
          <CheckoutBody {...rest} onCancel={() => onOpenChange(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

interface Row {
  key: number
  method: PaymentMethod
  amount: string
  /** La fila automática completa lo que falta; deja de serlo cuando la vendedora escribe un monto. */
  auto: boolean
}

type Parsed = { ok: true; value: Decimal } | { ok: false }

function parseAmount(text: string): Parsed {
  const r = parseMoneyInput(text)
  if (!r.ok) return { ok: false }
  const value = new Dec(r.value)
  if (value.decimalPlaces() > 2) return { ok: false }
  return { ok: true, value }
}

/** Billetes redondos útiles para un monto: el próximo múltiplo de 1.000, 2.000, 5.000, 10.000 y 20.000. */
function quickBills(amount: Decimal): Decimal[] {
  const out: Decimal[] = []
  for (const step of [1000, 2000, 5000, 10000, 20000, 50000]) {
    const v = amount.div(step).ceil().times(step)
    if (v.greaterThan(amount) && !out.some((x) => x.equals(v))) out.push(v)
  }
  return out.sort((a, b) => a.comparedTo(b)).slice(0, 4)
}

function CheckoutBody({ total, itemsLabel, busy, error, onConfirm, onCancel }: Omit<Props, 'open' | 'onOpenChange'> & { onCancel: () => void }) {
  const format = useFormat()
  const receivedId = useId()
  const [split, setSplit] = useState(false)
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [rows, setRows] = useState<Row[]>([])
  const [received, setReceived] = useState('')
  const submitRef = useRef<HTMLButtonElement | null>(null)
  // Si el cobro falla, el foco vuelve a Confirmar: Enter reintenta (con el mismo id, sin duplicar).
  useEffect(() => {
    if (error && !busy) submitRef.current?.focus()
  }, [error, busy])
  const [isDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches)

  // ── Cálculo de lo que se va a cobrar ──
  const plan = useMemo(() => {
    if (!split) {
      return { payments: [{ method, amount: total }], rowValues: [] as Array<Parsed>, assigned: total, invalidRow: false }
    }
    const manualSum = rows.reduce((acc, r) => {
      if (r.auto) return acc
      const p = parseAmount(r.amount)
      return p.ok ? acc.plus(p.value) : acc
    }, new Dec(0))
    const rowValues: Parsed[] = rows.map((r) =>
      r.auto ? { ok: true, value: Decimal.max(0, total.minus(manualSum)) } : r.amount.trim() === '' ? { ok: true, value: new Dec(0) } : parseAmount(r.amount),
    )
    const invalidRow = rowValues.some((v) => !v.ok)
    const payments = rows
      .map((r, i) => ({ method: r.method, amount: rowValues[i]!.ok ? (rowValues[i] as { value: Decimal }).value : new Dec(0) }))
      .filter((p) => p.amount.greaterThan(0))
    const assigned = payments.reduce((a, p) => a.plus(p.amount), new Dec(0))
    return { payments, rowValues, assigned, invalidRow }
  }, [split, method, rows, total])

  const cashDue = plan.payments.filter((p) => p.method === 'cash').reduce((a, p) => a.plus(p.amount), new Dec(0))
  const hasCash = cashDue.greaterThan(0)
  const receivedParsed = received.trim() === '' ? null : parseAmount(received)
  const receivedValue = receivedParsed === null ? cashDue : receivedParsed.ok ? receivedParsed.value : null
  const change = receivedValue ? receivedValue.minus(cashDue) : null
  const missingCash = hasCash && change !== null && change.isNegative()
  const diff = total.minus(plan.assigned)

  const problem: string | null = plan.invalidRow
    ? 'Revisá los montos: usá solo números.'
    : !diff.isZero()
      ? diff.isPositive()
        ? `Faltan ${format.money(diff)} para completar el total.`
        : `Los pagos superan el total por ${format.money(diff.abs())}.`
      : hasCash && receivedValue === null
        ? 'El monto recibido no es válido.'
        : missingCash
          ? `El efectivo recibido no alcanza: faltan ${format.money(change!.abs())}.`
          : null
  const canConfirm = problem === null && plan.payments.length > 0 && !busy

  const submit = () => {
    if (!canConfirm) return
    onConfirm({
      payments: plan.payments.map((p) => ({ method: p.method, amount: apiAmount(p.amount) })),
      cashReceived: hasCash && receivedValue ? apiAmount(receivedValue) : null,
    })
  }

  const startSplit = () => {
    const other: PaymentMethod = method === 'cash' ? 'transfer' : 'cash'
    setRows([
      { key: 1, method, amount: '', auto: false },
      { key: 2, method: other, amount: '', auto: true },
    ])
    setSplit(true)
    setReceived('')
  }
  const stopSplit = () => {
    setSplit(false)
    setRows([])
    setReceived('')
  }
  const addRow = () => {
    setRows((rs) => {
      const used = new Set(rs.map((r) => r.method))
      const next = METHODS.find((m) => !used.has(m.value))?.value ?? 'cash'
      // La nueva fila pasa a ser la que completa lo que falta.
      return [...rs.map((r) => ({ ...r, auto: false, amount: r.auto ? '' : r.amount })), { key: Math.max(0, ...rs.map((r) => r.key)) + 1, method: next, amount: '', auto: true }]
    })
  }
  const updateRow = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const removeRow = (key: number) =>
    setRows((rs) => {
      const left = rs.filter((r) => r.key !== key)
      if (left.length === 0) return left
      if (!left.some((r) => r.auto)) left[left.length - 1] = { ...left[left.length - 1]!, auto: true, amount: '' }
      return left
    })

  const bills = hasCash ? quickBills(cashDue) : []

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      onKeyDown={(e) => {
        // Enter confirma desde cualquier botón del cobro (medios, montos rápidos), salvo Cerrar y Volver.
        const t = e.target as HTMLElement
        if (e.key === 'Enter' && t instanceof HTMLButtonElement && t.type === 'button' && !t.dataset.nativeEnter) {
          e.preventDefault()
          submit()
        }
      }}
      noValidate
    >
      {/* Total */}
      <div className="relative shrink-0 bg-noche px-5 pt-4 pb-5 text-white sm:px-6">
        <DialogPrimitive.Title className="text-[13.5px] font-medium text-crema/85">Cobrar · {itemsLabel}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="sr-only">Elegí el medio de pago y confirmá el cobro.</DialogPrimitive.Description>
        <p className="tnum mt-1 text-[40px] leading-none font-semibold tracking-tight text-dorado sm:text-[52px]">{format.money(total)}</p>
        <DialogPrimitive.Close asChild>
          <button
            type="button"
            aria-label="Cerrar"
            data-native-enter="1"
            disabled={busy}
            className="absolute top-2.5 right-2.5 flex size-11 items-center justify-center rounded-lg text-lavanda-claro transition-colors hover:bg-noche-alto hover:text-white active:bg-noche-alto"
          >
            <X className="size-5" aria-hidden />
          </button>
        </DialogPrimitive.Close>
      </div>

      <div className="min-h-0 flex-1 overscroll-contain overflow-y-auto px-5 py-4 sm:px-6">
        {/* Dividir pago queda junto a los medios: a la vista sin desplazarse, también en el celular. */}
        <div className="-mt-1 mb-2 flex min-h-11 items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-muted">{split ? 'Pago dividido' : 'Medio de pago'}</p>
          {!split ? (
            <button
              type="button"
              onClick={startSplit}
              data-native-enter="1"
              className="-mr-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-medium text-brand-dark transition-colors hover:bg-brand-soft active:bg-brand-soft"
            >
              <Split className="size-4" aria-hidden /> Dividir pago
            </button>
          ) : (
            <button
              type="button"
              onClick={stopSplit}
              data-native-enter="1"
              className="-mr-2 inline-flex min-h-11 items-center rounded-lg px-2 text-[13.5px] text-muted transition-colors hover:bg-slate-100 hover:text-ink active:bg-slate-100"
            >
              Pagar con un solo medio
            </button>
          )}
        </div>
        {!split ? (
          <>
            <div role="radiogroup" aria-label="Medio de pago" className="grid grid-cols-3 gap-2">
              {METHODS.map((m) => {
                const selected = m.value === method
                return (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setMethod(m.value)
                      setReceived('')
                    }}
                    className={cn(
                      'flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 text-[14px] font-medium transition-colors duration-150 [&_svg]:size-6',
                      selected ? 'border-brand bg-brand-soft text-brand-dark ring-1 ring-brand' : 'border-line bg-surface text-ink hover:border-slate-300 hover:bg-slate-50 active:bg-slate-100',
                    )}
                  >
                    {m.icon}
                    {PAYMENT_METHOD_LABELS[m.value]}
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <SplitRows rows={rows} values={plan.rowValues} onUpdate={updateRow} onRemove={removeRow} />
        )}

        {hasCash && (
          <div className="mt-4 rounded-xl border border-line bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex min-w-40 flex-1 flex-col gap-1.5">
                <label htmlFor={receivedId} className="text-[13px] font-medium">
                  {split ? 'Efectivo que entrega' : 'Paga con'}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[16px] text-muted">$</span>
                  <input
                    id={receivedId}
                    inputMode="decimal"
                    autoComplete="off"
                    autoFocus={!split && isDesktop}
                    enterKeyHint={isDesktop ? 'go' : 'done'}
                    onKeyDown={(e) => {
                      // En el celular, "Listo" solo cierra el teclado: se ve el vuelto y se confirma con el botón.
                      if (e.key === 'Enter' && !isDesktop) {
                        e.preventDefault()
                        e.currentTarget.blur()
                      }
                    }}
                    value={received}
                    onChange={(e) => setReceived(e.target.value)}
                    placeholder={`${format.number(cashDue)} (justo)`}
                    aria-invalid={receivedParsed !== null && !receivedParsed.ok}
                    className="tnum h-12 w-full rounded-lg border border-line bg-surface pr-3 pl-7 text-[18px] font-semibold shadow-xs placeholder:font-normal placeholder:text-slate-400 focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none aria-[invalid=true]:border-danger"
                  />
                </div>
              </div>
              <div className="flex w-full items-baseline justify-between gap-3 sm:block sm:w-auto sm:min-w-32 sm:text-right" aria-live="polite" aria-atomic="true">
                <p className="text-[13px] font-medium text-muted">Vuelto</p>
                <p className={cn('tnum text-[32px] leading-tight font-semibold tracking-tight', missingCash ? 'text-red-700' : 'text-ink')}>
                  {change === null ? '—' : missingCash ? `−${format.money(change.abs())}` : format.money(change)}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Montos rápidos">
              <QuickButton selected={received.trim() === ''} onClick={() => setReceived('')}>
                Justo
              </QuickButton>
              {bills.map((b) => (
                <QuickButton key={b.toFixed()} selected={receivedValue !== null && receivedParsed !== null && receivedValue.equals(b)} onClick={() => setReceived(b.toFixed())}>
                  {format.money(b).replace(/,00$/, '')}
                </QuickButton>
              ))}
            </div>
          </div>
        )}

        {split && rows.length < MAX_ROWS && (
          <button
            type="button"
            onClick={addRow}
            data-native-enter="1"
            className="mt-2 -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13.5px] font-medium text-brand-dark transition-colors hover:bg-brand-soft active:bg-brand-soft"
          >
            <Plus className="size-4" aria-hidden /> Agregar otro medio
          </button>
        )}

        {split && (
          <p className={cn('tnum mt-2 flex items-center gap-2 text-[13.5px]', problem ? 'text-amber-800' : 'text-brand-dark')} aria-live="polite">
            {problem ? <AlertCircle className="size-4 shrink-0" aria-hidden /> : <Check className="size-4 shrink-0" aria-hidden />}
            {problem ?? `Los pagos suman ${format.money(total)}.`}
          </p>
        )}
        {!split && missingCash && (
          <p className="mt-2 flex items-center gap-2 text-[13.5px] text-red-700" aria-live="polite">
            <AlertCircle className="size-4 shrink-0" aria-hidden /> {problem}
          </p>
        )}

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-[13.5px] text-red-800 ring-1 ring-red-200 ring-inset">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {error}
              <span className="block text-[12.5px] text-red-700">Podés reintentar: la venta no se duplica.</span>
            </span>
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-line px-5 py-3.5 sm:flex-row sm:items-center sm:px-6">
        <Button variant="ghost" className="h-11 sm:mr-auto max-sm:h-10" onClick={onCancel} disabled={busy} data-native-enter="1">
          Volver al ticket
        </Button>
        <button
          ref={submitRef}
          type="submit"
          disabled={!canConfirm}
          className="flex h-14 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-[16px] font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-brand-hover active:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-45 sm:min-w-64"
        >
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Check className="size-5" aria-hidden />}
          {busy ? 'Cobrando…' : 'Confirmar cobro'}
          {!busy && <span className="ml-1 hidden rounded border border-white/30 px-1 text-[11px] font-medium text-white/85 lg:inline">Enter</span>}
        </button>
      </div>
    </form>
  )
}

function QuickButton({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'tnum h-11 min-w-[72px] rounded-lg border px-3.5 text-[15px] font-semibold transition-colors duration-150',
        selected ? 'border-brand bg-brand-soft text-brand-dark ring-1 ring-brand' : 'border-line bg-surface text-ink hover:border-slate-300 hover:bg-slate-50 active:bg-slate-100',
      )}
    >
      {children}
    </button>
  )
}

function SplitRows({
  rows,
  values,
  onUpdate,
  onRemove,
}: {
  rows: Row[]
  values: Parsed[]
  onUpdate: (key: number, patch: Partial<Row>) => void
  onRemove: (key: number) => void
}) {
  const format = useFormat()
  return (
    <ul className="flex flex-col gap-2" aria-label="Pagos">
      {rows.map((r, i) => {
        const v = values[i]
        const shown = r.auto ? (v?.ok ? format.number(v.value) : '') : r.amount
        return (
          <li key={r.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-2 sm:flex-nowrap">
            {/* Celular: los tres medios a lo ancho (con nombre) y el monto abajo; desde 640 px, en una fila. */}
            <div role="radiogroup" aria-label={`Medio del pago ${i + 1}`} className="grid w-full grid-cols-3 gap-1 sm:flex sm:w-auto">
              {METHODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={r.method === m.value}
                  aria-label={PAYMENT_METHOD_LABELS[m.value]}
                  title={PAYMENT_METHOD_LABELS[m.value]}
                  onClick={() => onUpdate(r.key, { method: m.value })}
                  className={cn(
                    'flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors [&_svg]:size-4.5',
                    'max-sm:h-14 max-sm:flex-col max-sm:gap-0.5 max-sm:px-1 max-sm:text-[12px]',
                    r.method === m.value ? 'border-brand bg-brand-soft text-brand-dark' : 'border-line text-muted hover:bg-slate-100 active:bg-slate-100 sm:border-transparent',
                  )}
                >
                  {m.icon}
                  <span className={cn(r.method === m.value ? 'inline' : 'sm:hidden')}>{PAYMENT_METHOD_LABELS[m.value]}</span>
                </button>
              ))}
            </div>
            <label className="relative min-w-28 flex-1">
              <span className="sr-only">Monto del pago {i + 1}</span>
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[15px] text-muted">$</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                value={shown}
                enterKeyHint="done"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !window.matchMedia('(min-width: 1024px)').matches) {
                    e.preventDefault()
                    e.currentTarget.blur()
                  }
                }}
                onFocus={(e) => e.target.select()}
                onChange={(e) => onUpdate(r.key, { amount: e.target.value, auto: false })}
                aria-invalid={v !== undefined && !v.ok}
                placeholder="0"
                className={cn(
                  'tnum h-11 w-full rounded-lg border border-line bg-surface pr-3 pl-7 text-[16px] font-semibold shadow-xs focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none aria-[invalid=true]:border-danger',
                  r.auto && 'bg-slate-50 text-brand-dark',
                )}
              />
            </label>
            {rows.length > 1 && (
              <button
                type="button"
                onClick={() => onRemove(r.key)} data-native-enter="1"
                aria-label={`Quitar pago ${i + 1}`}
                className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-danger"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </li>
        )
      })}
      <li className="text-[12.5px] text-muted">
        El último monto se completa solo con lo que falta.<span className="max-lg:hidden"> <Kbd>Enter</Kbd> confirma.</span>
      </li>
    </ul>
  )
}
