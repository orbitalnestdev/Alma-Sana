import { Ban, Printer } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { pos } from '@/api/pos'
import { useAuth } from '@/auth/AuthContext'
import { ReceiptDialog } from '@/components/pos/Receipt'
import { Dialog } from '@/components/ui/dialog'
import { Badge, Button, cn, Field, Input } from '@/components/ui/primitives'
import { Dec } from '@/domain/pricing/money'
import { errorMessage, useFormat } from '@/hooks/useApp'
import { PAYMENT_METHOD_LABELS, type Sale } from '@/types/pos'
import { cantidad, fechaHoraAR, horaAR, margen, conSigno } from './cashUtils'

/** Detalle de una venta, con su comprobante para volver a imprimir y la anulación para administración. */
export function SaleDetailDialog({ sale, onClose, onVoided }: { sale: Sale | null; onClose: () => void; onVoided?: (s: Sale) => void }) {
  const [receiptOf, setReceiptOf] = useState<Sale | null>(null)
  return (
    <>
      <Dialog
        open={sale !== null}
        onOpenChange={(o) => !o && onClose()}
        size="md"
        title={sale ? `Venta N.º ${sale.number}` : 'Venta'}
        description={sale ? `${fechaHoraAR(sale.createdAt)} · ${sale.items.length} ${sale.items.length === 1 ? 'producto' : 'productos'}` : undefined}
      >
        {sale && <SaleDetail key={sale.id} sale={sale} onClose={onClose} onVoided={onVoided} onReceipt={() => setReceiptOf(sale)} />}
      </Dialog>
      {/* El comprobante se abre encima del detalle; al cerrarlo se vuelve al detalle. */}
      <ReceiptDialog sale={receiptOf} open={receiptOf !== null} onOpenChange={(o) => !o && setReceiptOf(null)} primaryLabel="Cerrar" justSold={false} />
    </>
  )
}

function SaleDetail({ sale, onClose, onVoided, onReceipt }: { sale: Sale; onClose: () => void; onVoided?: (s: Sale) => void; onReceipt: () => void }) {
  const format = useFormat()
  const { isAdmin } = useAuth()
  const reasonId = useId()
  const [voiding, setVoiding] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const voided = sale.status === 'voided'
  const discount = new Dec(sale.discount)
  const marg = margen(sale.profit, sale.total)

  const submitVoid = async (e: FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) {
      setError('Escribí el motivo de la anulación.')
      return
    }
    setBusy(true)
    try {
      const updated = await pos.anular(sale.id, reason.trim())
      toast.success(`Venta N.º ${sale.number} anulada. El stock volvió a su lugar.`)
      onVoided?.(updated)
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {voided && (
        <div role="status" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800 ring-1 ring-red-200 ring-inset">
          <p className="font-semibold">Venta anulada{sale.voidedAt ? ` a las ${horaAR(sale.voidedAt)}` : ''}</p>
          {sale.voidReason && <p className="mt-0.5">Motivo: {sale.voidReason}</p>}
          <p className="mt-0.5">No cuenta en la caja ni en las estadísticas.</p>
        </div>
      )}

      <ul className="divide-y divide-line rounded-xl border border-line">
        {sale.items.map((i, idx) => (
          <li key={`${i.productId ?? i.name}-${idx}`} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className={cn('text-[14px] font-medium', voided && 'line-through')}>{i.name}</p>
              <p className="tnum text-[12.5px] text-muted">
                {cantidad(i.quantity, i.mode)} × {format.money(i.unitPrice)} {i.mode === 'weight' ? 'el kg' : 'c/u'}
                {isAdmin && i.cost !== undefined && ` · costo ${format.money(i.cost)}`}
              </p>
            </div>
            <p className="tnum text-[14px] font-semibold whitespace-nowrap">{format.money(i.subtotal)}</p>
          </li>
        ))}
      </ul>

      <dl className="flex flex-col gap-1.5 text-[13.5px]">
        {!discount.isZero() && (
          <>
            <Line label="Subtotal" value={format.money(sale.subtotal)} />
            <Line label="Descuento" value={`− ${format.money(discount)}`} />
          </>
        )}
        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
          <dt className="font-semibold">Total</dt>
          <dd className={cn('tnum text-[20px] font-semibold', voided && 'text-muted line-through')}>{format.money(sale.total)}</dd>
        </div>
      </dl>

      <div>
        <h3 className="mb-1.5 text-[12px] font-medium tracking-wide text-muted uppercase">Pagos</h3>
        <dl className="flex flex-col gap-1.5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[13.5px]">
          {sale.payments.map((p) => (
            <Line key={p.method} label={PAYMENT_METHOD_LABELS[p.method]} value={format.money(p.amount)} />
          ))}
          {sale.cashReceived !== null && <Line label="Recibido en efectivo" value={format.money(sale.cashReceived)} />}
          {sale.change !== null && <Line label="Vuelto" value={format.money(sale.change)} />}
        </dl>
      </div>

      {sale.note && (
        <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-[13px] text-muted">
          <span className="font-medium text-ink">Nota: </span>
          {sale.note}
        </p>
      )}

      {isAdmin && sale.profit !== undefined && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-crema/60 px-3.5 py-2.5 ring-1 ring-dorado ring-inset">
          <div className="text-[13px] text-[#6b5310]">
            <p>Costo {format.money(sale.cost ?? '0')}</p>
            {marg && <p className="text-[12px]">Margen {marg}</p>}
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="gold">Ganancia</Badge>
            <span className="tnum text-[16px] font-semibold">{conSigno(format.money, sale.profit)}</span>
          </div>
        </div>
      )}

      {!voiding && (
        <div className="flex flex-col-reverse gap-2 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between">
          <Button onClick={onReceipt} className="max-sm:min-h-11">
            <Printer aria-hidden /> Ver e imprimir comprobante
          </Button>
          {isAdmin && !voided && (
            <Button variant="danger-ghost" onClick={() => setVoiding(true)} className="max-sm:min-h-11">
              <Ban aria-hidden /> Anular venta
            </Button>
          )}
        </div>
      )}

      {isAdmin && !voided && voiding && (
        <div className="border-t border-line pt-3">
          <form onSubmit={submitVoid} noValidate className="flex flex-col gap-3 rounded-xl bg-red-50/60 p-3.5 ring-1 ring-red-200 ring-inset">
            <p className="text-[13px] text-red-800">La venta deja de contar en la caja y en las estadísticas, y el stock vuelve. No se puede deshacer.</p>
            <Field label="Motivo de la anulación" htmlFor={reasonId} error={error ?? undefined}>
              <Input
                id={reasonId}
                autoFocus
                maxLength={200}
                enterKeyHint="done"
                className="max-sm:min-h-11 max-sm:text-[16px]"
                value={reason}
                aria-invalid={error ? true : undefined}
                placeholder="Por ejemplo: se cobró dos veces"
                onChange={(e) => {
                  setReason(e.target.value)
                  setError(null)
                }}
              />
            </Field>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button onClick={() => setVoiding(false)} className="max-sm:min-h-11">
                No anular
              </Button>
              <Button type="submit" variant="danger" disabled={busy} className="max-sm:min-h-11">
                {busy ? 'Anulando…' : 'Confirmar anulación'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="tnum">{value}</dd>
    </div>
  )
}
