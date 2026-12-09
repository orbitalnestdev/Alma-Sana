import * as DialogPrimitive from '@radix-ui/react-dialog'
import { CircleCheck, Printer, ShoppingBag, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Dec, formatNumber } from '@/domain/pricing/money'
import { useAppData, useFormat } from '@/hooks/useApp'
import { EMPTY_RECEIPT_INFO } from '@/types'
import { PAYMENT_METHOD_LABELS, type Sale, type SaleItem } from '@/types/pos'
import { cn } from '../ui/primitives'
import { SheetHandle, sheetClasses } from '../ui/dialog'
import { useSwipeToClose } from '../ui/useSwipeToClose'

const dateFormat = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function itemQuantity(item: SaleItem): string {
  const q = new Dec(item.quantity)
  if (item.mode === 'unit') return formatNumber(q, 0)
  if (q.lessThan(1)) return `${formatNumber(q.times(1000), 0)} g`
  return `${formatNumber(q, 3).replace(/,?0+$/, '')} kg`
}

/** Comprobante interno de una venta. Sirve en pantalla y para imprimir (ticketera de 58/80 mm o A4). */
export function ReceiptView({ sale }: { sale: Sale }) {
  const { settings } = useAppData()
  const format = useFormat()
  const hasDiscount = new Dec(sale.discount).greaterThan(0)
  const voided = sale.status === 'voided'
  const info = settings.receipt ?? EMPTY_RECEIPT_INFO
  const address = info.address.trim()
  const phone = info.phone.trim()
  const taxId = info.taxId.trim()
  const footer = info.footer.trim()

  return (
    <article className="receipt tnum mx-auto w-full max-w-[340px] text-[13px] leading-snug text-ink" aria-label={`Comprobante N.º ${sale.number}`}>
      <header className="text-center">
        <p className="text-[16px] font-semibold tracking-tight">{settings.businessName || 'Alma Sana'}</p>
        {address && <p className="text-[12px]">{address}</p>}
        {phone && <p className="text-[12px]">Tel. {phone}</p>}
        {taxId && <p className="text-[12px]">CUIT {taxId}</p>}
        <p className="mt-1 text-[12px]">
          Comprobante interno N.º <strong className="font-semibold">{sale.number}</strong>
        </p>
        <p className="text-[11.5px] text-muted">No válido como factura</p>
        <p className="mt-1 text-[12px]">{dateFormat.format(new Date(sale.createdAt))}</p>
        {voided && <p className="mt-2 rounded border border-red-700 py-0.5 text-[12px] font-semibold tracking-wide text-red-700">VENTA ANULADA</p>}
      </header>

      <Divider />

      <table className="w-full border-collapse">
        <caption className="sr-only">Productos</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Producto</th>
            <th scope="col">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          {sale.items.map((item, i) => (
            <tr key={`${item.productId ?? item.name}-${i}`} className="align-top">
              <td className="py-1 pr-2">
                <span className="block font-medium">{item.name}</span>
                <span className="block text-[12px] text-muted">
                  {itemQuantity(item)} × {format.money(item.unitPrice)}
                  {item.mode === 'weight' ? '/kg' : ''}
                </span>
              </td>
              <td className="py-1 text-right whitespace-nowrap">{format.money(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Divider />

      <dl className="flex flex-col gap-0.5">
        {hasDiscount && (
          <>
            <Line label="Subtotal" value={format.money(sale.subtotal)} />
            <Line label="Descuento" value={`− ${format.money(sale.discount)}`} />
          </>
        )}
        <div className="flex items-baseline justify-between pt-0.5">
          <dt className="text-[15px] font-semibold">Total</dt>
          <dd className="text-[20px] font-semibold tracking-tight">{format.money(sale.total)}</dd>
        </div>
      </dl>

      <Divider />

      <dl className="flex flex-col gap-0.5">
        {sale.payments.map((p, i) => (
          <Line key={`${p.method}-${i}`} label={PAYMENT_METHOD_LABELS[p.method]} value={format.money(p.amount)} />
        ))}
        {sale.cashReceived !== null && (
          <>
            <Line label="Recibido en efectivo" value={format.money(sale.cashReceived)} />
            <Line label="Vuelto" value={format.money(sale.change ?? 0)} strong />
          </>
        )}
      </dl>

      {sale.note && (
        <>
          <Divider />
          <p className="text-[12px]">Nota: {sale.note}</p>
        </>
      )}

      <Divider />
      <p className="text-center text-[13px] font-medium whitespace-pre-line">{footer || 'Gracias por tu compra'}</p>
    </article>
  )
}

function Divider() {
  return <hr className="my-2.5 border-0 border-t border-dashed border-slate-300" />
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3', strong && 'font-semibold')}>
      <dt>{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  )
}

interface ReceiptDialogProps {
  sale: Sale | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Texto y acción del botón principal. Por defecto "Nueva venta", que solo cierra. */
  primaryLabel?: string
  /** Muestra el encabezado "Venta registrada" (después de cobrar). */
  justSold?: boolean
}

/**
 * Comprobante en un diálogo, con Imprimir. Para imprimir se monta una copia aparte, directo en el body,
 * y el CSS de impresión (final de index.css) oculta todo lo demás.
 */
export function ReceiptDialog({ sale, open, onOpenChange, primaryLabel = 'Nueva venta', justSold = false }: ReceiptDialogProps) {
  const format = useFormat()
  const swipeRef = useSwipeToClose(() => onOpenChange(false))
  return (
    <>
      <DialogPrimitive.Root open={open && sale !== null} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="anim-overlay fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-[1px]" />
          <DialogPrimitive.Content
            ref={swipeRef}
            onOpenAutoFocus={(e) => {
              // El foco va a "Nueva venta": con Enter se arranca la siguiente.
              e.preventDefault()
              document.getElementById('receipt-primary')?.focus()
            }}
            className={cn(
              'anim-dialog fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-pop focus:outline-none',
              sheetClasses,
            )}
          >
            {sale && (
              <>
                <SheetHandle />
                <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {justSold && (
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                        <CircleCheck className="size-5" aria-hidden />
                      </span>
                    )}
                    <div className="min-w-0">
                      <DialogPrimitive.Title className="text-[15px] font-semibold tracking-tight">
                        {justSold ? 'Venta registrada' : `Comprobante N.º ${sale.number}`}
                      </DialogPrimitive.Title>
                      <DialogPrimitive.Description className="tnum text-[13px] text-muted">
                        {justSold && sale.change !== null && new Dec(sale.change).greaterThan(0)
                          ? `Vuelto: ${format.money(sale.change)}`
                          : `Total ${format.money(sale.total)}`}
                      </DialogPrimitive.Description>
                    </div>
                  </div>
                  <DialogPrimitive.Close asChild>
                    <button type="button" aria-label="Cerrar" className="-mt-1 -mr-2 flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-slate-100 hover:text-ink active:bg-slate-200/70 max-lg:-mt-2.5 max-lg:-mr-3 max-lg:size-11">
                      <X className="size-4" aria-hidden />
                    </button>
                  </DialogPrimitive.Close>
                </div>
                {justSold && sale.change !== null && new Dec(sale.change).greaterThan(0) && (
                  <div className="flex items-baseline justify-between bg-noche px-5 py-3 text-white">
                    <span className="text-[13.5px] font-medium text-crema/85">Vuelto</span>
                    <span className="tnum text-[30px] leading-none font-semibold tracking-tight text-dorado">{format.money(sale.change)}</span>
                  </div>
                )}
                <div className="min-h-0 flex-1 overscroll-contain overflow-y-auto bg-slate-50/70 px-4 py-5">
                  <div className="mx-auto max-w-[340px] rounded-lg border border-line bg-surface px-4 py-5 shadow-xs">
                    <ReceiptView sale={sale} />
                  </div>
                </div>
                <div className="flex gap-2 border-t border-line px-5 py-3.5">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-surface text-[15px] font-medium shadow-xs transition-colors hover:bg-slate-50 active:bg-slate-100"
                  >
                    <Printer className="size-4.5" aria-hidden /> Imprimir
                  </button>
                  <button
                    id="receipt-primary"
                    type="button"
                    onClick={() => onOpenChange(false)}
                    className="flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-brand text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover active:bg-brand-dark"
                  >
                    {justSold && <ShoppingBag className="size-4.5" aria-hidden />} {primaryLabel}
                  </button>
                </div>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      {open && sale && createPortal(
        <div className="receipt-print-root" aria-hidden="true">
          <ReceiptView sale={sale} />
        </div>,
        document.body,
      )}
    </>
  )
}
