import { AlertTriangle, ArrowRight, Info, TrendingDown, TrendingUp } from 'lucide-react'
import { useId, useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Dialog, useConfirm } from '@/components/ui/dialog'
import { Badge, Button, Checkbox, cn, Field, Input, Select } from '@/components/ui/primitives'
import { Dec, formatPercent } from '@/domain/pricing/money'
import { errorMessage, useAppData, useFormat, useServices } from '@/hooks/useApp'
import type { Supplier } from '@/types'
import { parseAdjustPercent, previewCostUpdate } from './supplierForm'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Proveedor elegido al abrir (desde la fila). */
  supplierId?: string
}

/**
 * Aplica la lista nueva de un proveedor: sube (o baja) el costo de todos sus productos
 * en un porcentaje y, si se elige, vuelve a fijar el precio de venta. Muestra antes
 * exactamente qué va a cambiar y pide confirmación.
 */
export function CostUpdateDialog({ open, onOpenChange, supplierId }: Props) {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const confirm = useConfirm()
  const uid = useId()

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of data.products) if (p.supplierId) m.set(p.supplierId, (m.get(p.supplierId) ?? 0) + 1)
    return m
  }, [data.products])
  const eligible: Supplier[] = data.suppliers.filter((s) => (counts.get(s.id) ?? 0) > 0).sort((a, b) => a.name.localeCompare(b.name, 'es'))

  // El estado arranca limpio en cada apertura: la pantalla monta el diálogo con una key nueva.
  const [selected, setSelected] = useState(() => (supplierId && (counts.get(supplierId) ?? 0) > 0 ? supplierId : ''))
  const [percentText, setPercentText] = useState('')
  const [touched, setTouched] = useState(false)
  const [updatePrices, setUpdatePrices] = useState(true)
  const [applying, setApplying] = useState(false)

  const supplier = data.suppliers.find((s) => s.id === selected)
  const products = useMemo(
    () => data.products.filter((p) => p.supplierId === selected).sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [data.products, selected],
  )
  const parsed = parseAdjustPercent(percentText)
  const rows = parsed.ok ? previewCostUpdate(products, parsed.percent, updatePrices, data) : []
  const reviewCount = rows.filter((r) => r.reviewReason !== null).length
  const isRaise = parsed.ok && parsed.percent.isPositive()
  const percentError = touched && percentText.trim() !== '' && !parsed.ok ? parsed.error : undefined
  const example = parsed.ok ? new Dec(1000).times(parsed.percent.dividedBy(100).plus(1)) : null
  const canApply = parsed.ok && supplier !== undefined && products.length > 0 && !applying

  const apply = async () => {
    if (!parsed.ok || !supplier) return
    const pct = formatPercent(parsed.percent.abs())
    const n = products.length
    const ok = await confirm({
      title: `¿Aplicar ${isRaise ? 'el aumento' : 'la baja'} de ${pct}?`,
      tone: 'primary',
      confirmLabel: isRaise ? `Aumentar ${pct}` : `Bajar ${pct}`,
      description: (
        <>
          Vas a {isRaise ? 'aumentar' : 'bajar'} un {pct} el costo de {n === 1 ? '1 producto' : `${n} productos`} de <strong className="text-ink">{supplier.name}</strong>
          {updatePrices ? ' y actualizar sus precios de venta.' : '. Los precios de venta no cambian.'}
          {reviewCount > 0 && <> {reviewCount === 1 ? '1 producto no va a poder recalcular su precio.' : `${reviewCount} productos no van a poder recalcular su precio.`}</>}{' '}
          No se puede deshacer automáticamente.
        </>
      ),
    })
    if (!ok) return
    setApplying(true)
    try {
      const r = await services.suppliers.adjustCosts(supplier.id, parsed.normalized, { updatePrices })
      const main = r.updated === 1 ? 'Se actualizó el costo de 1 producto' : `Se actualizó el costo de ${r.updated} productos`
      const tail = updatePrices ? (r.needsReview > 0 ? '' : ' y su precio de venta.') : '. Los precios quedaron sin cambiar.'
      if (r.needsReview > 0) {
        toast.warning(`${main}. ${r.needsReview === 1 ? '1 necesita revisión' : `${r.needsReview} necesitan revisión`}: su precio no se pudo recalcular.`)
      } else toast.success(`${main}${tail}`)
      onOpenChange(false)
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setApplying(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !applying && onOpenChange(o)}
      size="lg"
      title="Actualizar costos por lista"
      description="Cuando un proveedor te manda una lista con aumento, aplicalo de una vez a todos sus productos."
      footer={
        <>
          <Button onClick={() => onOpenChange(false)} disabled={applying}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={() => void apply()} disabled={!canApply}>
            {parsed.ok && !isRaise ? <TrendingDown /> : <TrendingUp />}
            {parsed.ok ? `${isRaise ? 'Aplicar aumento' : 'Aplicar baja'} de ${formatPercent(parsed.percent.abs())}` : 'Aplicar'}
          </Button>
        </>
      }
    >
      {eligible.length === 0 ? (
        <Notice>Ningún proveedor tiene productos asignados todavía. Asigná un proveedor a tus productos desde Productos.</Notice>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Proveedor" htmlFor={`${uid}-supplier`}>
              <Select id={`${uid}-supplier`} value={selected} onChange={(e) => setSelected(e.target.value)}>
                <option value="">Elegí el proveedor</option>
                {eligible.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({counts.get(s.id)} {counts.get(s.id) === 1 ? 'producto' : 'productos'})
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Porcentaje de la lista"
              htmlFor={`${uid}-pct`}
              error={percentError}
              hint={
                parsed.ok && example
                  ? `${isRaise ? 'Aumento' : 'Baja'} del ${formatPercent(parsed.percent.abs())}: un costo de ${format.money(1000)} pasa a ${format.money(example)}.`
                  : 'Escribí 10 para un aumento del 10% o -5 para una baja del 5%. Acepta coma: 7,5.'
              }
            >
              <div className="relative">
                <Input
                  id={`${uid}-pct`}
                  inputMode="text"
                  autoComplete="off"
                  placeholder="10"
                  className="tnum pr-8 text-[15px]"
                  value={percentText}
                  onChange={(e) => setPercentText(e.target.value)}
                  onBlur={() => setTouched(true)}
                  aria-invalid={percentError ? true : undefined}
                />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" aria-hidden>
                  %
                </span>
              </div>
            </Field>
          </div>

          <Checkbox
            checked={updatePrices}
            onChange={setUpdatePrices}
            label="Actualizar también los precios de venta"
            description="Recomendado. Si lo desmarcás, solo cambia el costo y los precios quedan marcados como desactualizados."
          />

          {!supplier ? (
            <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-[13px] text-muted">Elegí un proveedor para ver qué productos cambian.</p>
          ) : !parsed.ok ? (
            <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-[13px] text-muted">
              Escribí el porcentaje para ver cómo quedan los {products.length === 1 ? 'costos del producto' : `${products.length} productos`} de {supplier.name}.
            </p>
          ) : (
            <section aria-labelledby={`${uid}-preview`} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={`${uid}-preview`} className="text-[13.5px] font-semibold">
                  Vista previa · {rows.length === 1 ? '1 producto' : `${rows.length} productos`}
                </h3>
                {reviewCount > 0 && (
                  <Badge tone="red">
                    <AlertTriangle className="size-3" aria-hidden /> {reviewCount === 1 ? '1 necesita revisión' : `${reviewCount} necesitan revisión`}
                  </Badge>
                )}
              </div>
              {!updatePrices && <Notice>Los precios de venta no cambian. Después podés actualizarlos desde Productos.</Notice>}
              <div className="max-h-[42dvh] overflow-y-auto rounded-lg border border-line">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className="sticky top-0 z-10 bg-slate-50">
                    <tr className="text-[12px] text-muted">
                      <th scope="col" className="border-b border-line px-3 py-2 font-medium">
                        Producto
                      </th>
                      <th scope="col" className="border-b border-line px-3 py-2 text-right font-medium">
                        Costo
                      </th>
                      <th scope="col" className="border-b border-line px-3 py-2 text-right font-medium">
                        Precio de venta
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.product.id} className="align-top last:[&>td]:border-b-0">
                        <td className="border-b border-line px-3 py-2.5">
                          <span className={cn('font-medium', !r.product.active && 'text-muted')}>{r.product.name}</span>
                          {!r.product.active && <span className="ml-1.5 text-[12px] text-muted">(inactivo)</span>}
                          {r.reviewReason && <p className="mt-0.5 text-[12px] leading-snug text-red-700">{r.reviewReason}</p>}
                        </td>
                        <td className="tnum border-b border-line px-3 py-2.5 text-right">
                          <Change from={format.money(r.currentCost)} to={format.money(r.newCost)} />
                        </td>
                        <td className="tnum border-b border-line px-3 py-2.5 text-right">
                          {r.newPrice ? (
                            <Change from={r.currentPrice ? format.money(r.currentPrice) : '—'} to={format.money(r.newPrice)} strong />
                          ) : (
                            <span className="text-muted">
                              {r.currentPrice ? format.money(r.currentPrice) : '—'}
                              <span className="block text-[12px]">{r.reviewReason ? 'no se recalcula' : 'sin cambios'}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[12px] text-muted">Los costos nuevos se redondean a centavos. Incluye productos inactivos de este proveedor.</p>
            </section>
          )}
        </div>
      )}
    </Dialog>
  )
}

function Change({ from, to, strong }: { from: string; to: string; strong?: boolean }) {
  return (
    <span className="inline-flex flex-col items-end">
      <span className="text-[12px] text-muted line-through decoration-slate-300">{from}</span>
      <span className={cn('inline-flex items-center gap-1', strong && 'font-semibold')}>
        <ArrowRight className="size-3 text-lavanda" aria-hidden />
        <span className="sr-only">pasa a</span>
        {to}
      </span>
    </span>
  )
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg bg-amber-50 px-3.5 py-3 text-[13px] text-amber-900 ring-1 ring-amber-200 ring-inset">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  )
}
