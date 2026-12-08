import Decimal from 'decimal.js'
import { ArrowDownToLine, ClipboardCheck, Loader2 } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { toast } from 'sonner'
import { pos } from '@/api/pos'
import { ChoiceGroup } from '@/components/ui/choice'
import { Dialog } from '@/components/ui/dialog'
import { errorMessage, useAppData, useServices } from '@/hooks/useApp'
import type { Product } from '@/types'
import type { StockMovement } from '@/types/pos'
import { Button, cn, Field, Input } from '../ui/primitives'
import { formatStock, parseQuantity, stockUnit } from './stock'

type Mode = 'in' | 'adjust'

const KIND_LABELS: Record<StockMovement['kind'], string> = {
  sale: 'Venta',
  void: 'Anulación',
  in: 'Ingreso',
  adjust: 'Ajuste',
  untrack: 'Deja de controlar',
}

const dateTime = (iso: string) =>
  new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))

interface Props {
  productId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Ingreso de mercadería o ajuste al conteo, con los últimos movimientos. Solo administración. */
export function StockDialog({ productId, open, onOpenChange }: Props) {
  const data = useAppData()
  const services = useServices()
  const uid = useId()
  const product: Product | undefined = data.products.find((p) => p.id === productId)
  const mode = data.productTypes.find((t) => t.id === product?.productTypeId)?.mode
  const unit = stockUnit(mode)

  const [kind, setKind] = useState<Mode>(product?.stock === null ? 'adjust' : 'in')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [movements, setMovements] = useState<StockMovement[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    pos
      .movimientosStock(productId)
      .then((list) => alive && setMovements(list))
      .catch((e: unknown) => alive && setLoadError(errorMessage(e)))
    return () => {
      alive = false
    }
  }, [productId])

  if (!product) return null

  const current = new Decimal(product.stock ?? 0)
  const parsed = quantity.trim() ? parseQuantity(quantity, mode) : null
  const after = parsed?.ok ? (kind === 'in' ? current.plus(parsed.value) : new Decimal(parsed.value)) : null

  const save = async () => {
    const r = parseQuantity(quantity, mode)
    if (!r.ok) return setError(r.error)
    if (kind === 'in' && new Decimal(r.value).isZero()) return setError('La cantidad que ingresa tiene que ser mayor a cero.')
    setSaving(true)
    try {
      await pos.moverStock(product.id, kind, r.value, reason.trim())
      await services.products.reload()
      toast.success(kind === 'in' ? `Ingreso cargado en "${product.name}"` : `Stock de "${product.name}" ajustado`)
      onOpenChange(false)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const id = (n: string) => `${uid}-${n}`

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Stock de ${product.name}`}
      description={product.stock === null ? 'Todavía no controla stock: cargá lo que hay hoy.' : `Ahora hay ${formatStock(product.stock, mode)}.`}
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" form={id('form')} variant="primary" disabled={saving}>
            {saving && <Loader2 className="motion-safe:animate-spin" />}
            {kind === 'in' ? 'Cargar ingreso' : 'Guardar conteo'}
          </Button>
        </>
      }
    >
      <form
        id={id('form')}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <ChoiceGroup<Mode>
          label="Qué querés hacer"
          value={kind}
          onChange={(v) => {
            setKind(v)
            setError(null)
          }}
          choices={[
            { value: 'in', label: 'Ingreso de mercadería', description: 'Suma a lo que ya hay.', icon: <ArrowDownToLine /> },
            { value: 'adjust', label: 'Ajustar al conteo', description: 'Fija lo que contaste.', icon: <ClipboardCheck /> },
          ]}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={kind === 'in' ? `Cantidad que entra (${unit})` : `Cantidad contada (${unit})`}
            htmlFor={id('qty')}
            error={error ?? undefined}
            hint={mode === 'unit' ? 'Unidades enteras.' : 'En kilos. Por ejemplo 2,5 o 0,250.'}
          >
            <div className="relative">
              <Input
                id={id('qty')}
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                autoFocus
                placeholder="0"
                className="tnum pr-10"
                value={quantity}
                aria-invalid={error ? true : undefined}
                onChange={(e) => {
                  setQuantity(e.target.value)
                  setError(null)
                }}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-muted" aria-hidden>
                {unit}
              </span>
            </div>
          </Field>
          <Field label="Motivo" htmlFor={id('reason')} optional>
            <Input
              id={id('reason')}
              autoComplete="off"
              maxLength={200}
              placeholder={kind === 'in' ? 'Compra a Hierbas del Valle' : 'Conteo del viernes'}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>

        <p className="rounded-lg bg-brand-soft px-3.5 py-2.5 text-[13.5px] text-brand-dark" aria-live="polite">
          {after ? (
            <>
              Queda en <span className="tnum font-semibold">{formatStock(after.toFixed(), mode)}</span>
              {product.stock !== null && <span className="text-brand-dark/80"> (ahora {formatStock(product.stock, mode)})</span>}
            </>
          ) : (
            <>Escribí la cantidad para ver cómo queda.</>
          )}
        </p>
      </form>

      <section aria-labelledby={id('mov')} className="mt-6">
        <h3 id={id('mov')} className="mb-2 text-[12px] font-medium tracking-wide text-muted uppercase">
          Últimos movimientos
        </h3>
        {loadError ? (
          <p className="text-[13px] text-danger">{loadError}</p>
        ) : movements === null ? (
          <p className="text-[13px] text-muted">Cargando…</p>
        ) : movements.length === 0 ? (
          <p className="text-[13px] text-muted">Todavía no hay movimientos.</p>
        ) : (
          <ul className="divide-y divide-line rounded-lg border border-line">
            {movements.slice(0, 15).map((m) => {
              const q = new Decimal(m.quantity)
              return (
                <li key={m.id} className="flex items-start gap-3 px-3 py-2 text-[13px]">
                  <div className="min-w-0 flex-1">
                    <p>
                      <span className="font-medium">{KIND_LABELS[m.kind]}</span>
                      <span className="tnum text-muted"> · {dateTime(m.createdAt)}</span>
                    </p>
                    {m.reason && <p className="truncate text-[12.5px] text-muted">{m.reason}</p>}
                  </div>
                  <div className="text-right whitespace-nowrap">
                    <p className={cn('tnum font-medium', q.isNegative() ? 'text-red-700' : q.isZero() ? 'text-muted' : 'text-brand-dark')}>
                      {q.isPositive() && !q.isZero() ? '+' : ''}
                      {formatStock(m.quantity, mode)}
                    </p>
                    <p className="tnum text-[12px] text-muted">Queda {formatStock(m.stockAfter, mode)}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </Dialog>
  )
}
