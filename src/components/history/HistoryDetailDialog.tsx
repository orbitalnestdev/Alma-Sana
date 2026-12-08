import { Copy, Printer, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Badge, Button, cn } from '@/components/ui/primitives'
import { formatPercent } from '@/domain/pricing/money'
import { IVA_CONDITION_LABELS } from '@/domain/pricing/options'
import { useFormat } from '@/hooks/useApp'
import type { CalculationRecord } from '@/types'
import { formatDateTime } from '@/utils/browser'

interface Props {
  record: CalculationRecord | null
  onOpenChange: (open: boolean) => void
  onDuplicate: (r: CalculationRecord) => void
  onPrint: (r: CalculationRecord) => void
  onDelete: (r: CalculationRecord) => void
}

/** Desglose completo de un cálculo guardado. Muestra los nombres y valores tal como quedaron grabados. */
export function HistoryDetailDialog({ record, onOpenChange, onDuplicate, onPrint, onDelete }: Props) {
  return (
    <Dialog
      open={record !== null}
      onOpenChange={onOpenChange}
      size="lg"
      title={record ? record.productName || 'Cálculo sin nombre' : 'Cálculo'}
      description={record ? `${record.productTypeName} · ${formatDateTime(record.createdAt)}` : undefined}
      footer={
        record && (
          <>
            <Button variant="danger-ghost" className="mr-auto" onClick={() => onDelete(record)}>
              <Trash2 aria-hidden /> Eliminar
            </Button>
            <Button onClick={() => onPrint(record)}>
              <Printer aria-hidden /> Imprimir
            </Button>
            <Button variant="primary" onClick={() => onDuplicate(record)}>
              <Copy aria-hidden /> Duplicar en la calculadora
            </Button>
          </>
        )
      }
    >
      {record && <Detail record={record} />}
    </Dialog>
  )
}

function Detail({ record: r }: { record: CalculationRecord }) {
  const format = useFormat()
  const m = format.money
  const unitLabel = r.mode === 'weight' ? 'kilogramo' : 'unidad'
  const hasRounded = r.roundedPrice !== null

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Precio final" className="rounded-xl bg-noche px-5 py-4 text-white">
        <p className="text-[12.5px] font-medium text-crema/80">Precio de venta por {unitLabel}</p>
        <p className="tnum mt-1 text-[32px] leading-none font-semibold tracking-tight text-dorado">{m(r.finalPrice)}</p>
        {r.roundedPrice !== null && (
          <p className="tnum mt-3 inline-flex items-center gap-2 rounded-md bg-white/10 px-2.5 py-1 text-[13px]">
            <span className="text-crema/80">Precio redondeado</span>
            <span className="font-semibold">{m(r.roundedPrice)}</span>
          </p>
        )}
        {r.quantity !== null && r.quantityTotal !== null && (
          <p className="tnum mt-3 text-[13.5px] text-crema/90">
            Total por {r.quantity} {r.quantity === 1 ? 'unidad' : 'unidades'}: <strong className="text-white">{m(r.quantityTotal)}</strong>
          </p>
        )}
      </section>

      <section aria-labelledby="hd-cond">
        <SectionTitle id="hd-cond">Condiciones usadas</SectionTitle>
        <dl className="grid gap-x-6 gap-y-2.5 text-[13.5px] sm:grid-cols-2">
          <Condition label="Descuento" name={r.discountName} percent={r.discountPercent} />
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted">IVA</dt>
            <dd className="text-right">
              <span>{IVA_CONDITION_LABELS[r.ivaCondition]}</span>
              {r.ivaCondition === 'add' && (
                <span className="tnum ml-1.5 text-muted">{withPercent(r.ivaName, r.ivaPercent)}</span>
              )}
            </dd>
          </div>
          <Condition label="Flete" name={r.freightName} percent={r.freightPercent} />
          <Condition label="Ganancia" name={r.profitName} percent={r.profitPercent} />
        </dl>
      </section>

      <section aria-labelledby="hd-desglose">
        <SectionTitle id="hd-desglose">Desglose</SectionTitle>
        <dl className="overflow-hidden rounded-lg border border-line text-[13.5px]">
          <Row label="Precio de costo original" value={m(r.cost)} />
          <Row label={`Descuento (${formatPercent(r.discountPercent)})`} value={`− ${m(r.intermediate.discountAmount)}`} muted />
          <Row label="Costo con descuento" value={m(r.intermediate.costAfterDiscount)} />
          <Row
            label={r.ivaCondition === 'add' ? `IVA (${formatPercent(r.ivaPercent)})` : IVA_CONDITION_LABELS[r.ivaCondition]}
            value={r.ivaCondition === 'add' ? `+ ${m(r.intermediate.ivaAmount)}` : m('0')}
            muted
          />
          <Row label="Costo con IVA" value={m(r.intermediate.costWithIva)} />
          <Row label={`Flete (${formatPercent(r.freightPercent)})`} value={`+ ${m(r.intermediate.freightAmount)}`} muted />
          <Row label="Costo total acumulado" value={m(r.intermediate.accumulatedCost)} strong />
          <Row label={`Ganancia (${formatPercent(r.profitPercent)})`} value={`+ ${m(r.intermediate.profitAmount)}`} muted />
          <Row label="Precio final" value={m(r.finalPrice)} strong highlight />
        </dl>
      </section>

      {r.presentations.length > 0 && (
        <section aria-labelledby="hd-pres">
          <SectionTitle id="hd-pres">Precios por presentación</SectionTitle>
          <table className="w-full overflow-hidden rounded-lg border border-line text-[13.5px]">
            <thead>
              <tr className="bg-slate-50/70 text-[12px] font-medium tracking-wide text-muted uppercase">
                <th scope="col" className="px-3 py-2 text-left font-medium">
                  Presentación
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Precio
                </th>
                {hasRounded && (
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Redondeado
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {r.presentations.map((p, i) => (
                <tr key={`${p.name}-${i}`} className="border-t border-line">
                  <td className="px-3 py-2">{p.name}</td>
                  <td className="tnum px-3 py-2 text-right font-medium">{m(p.price)}</td>
                  {hasRounded && <td className="tnum px-3 py-2 text-right text-muted">{p.roundedPrice ? m(p.roundedPrice) : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <p className="text-[12.5px] text-muted">
        <Badge className="mr-1.5">Copia guardada</Badge>
        Estos valores no cambian aunque después se modifiquen las opciones o el producto.
      </p>
    </div>
  )
}

/** "Flete estándar · 15%", sin repetir el porcentaje si el nombre ya lo trae ("IVA 21%"). */
function withPercent(name: string, percent: string): string {
  const pct = formatPercent(percent)
  if (!name) return pct
  return name.replace(/\s/g, '').includes(pct) ? name : `${name} · ${pct}`
}

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h3 id={id} className="mb-2 text-[12px] font-medium tracking-wide text-muted uppercase">
      {children}
    </h3>
  )
}

function Condition({ label, name, percent }: { label: string; name: string; percent: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="tnum text-right">{withPercent(name, percent)}</dd>
    </div>
  )
}

function Row({ label, value, muted, strong, highlight }: { label: string; value: string; muted?: boolean; strong?: boolean; highlight?: boolean }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4 border-b border-line px-3 py-2 last:border-b-0', highlight && 'bg-brand-soft')}>
      <dt className={cn(muted && 'text-muted', strong && 'font-semibold', highlight && 'text-brand-dark')}>{label}</dt>
      <dd className={cn('tnum text-right whitespace-nowrap', muted && 'text-muted', strong && 'font-semibold', highlight && 'text-brand-dark')}>{value}</dd>
    </div>
  )
}
