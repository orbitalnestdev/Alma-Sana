import { zodResolver } from '@hookform/resolvers/zod'
import { Info, PackagePlus } from 'lucide-react'
import { forwardRef, useId, useMemo, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { toast } from 'sonner'
import { pos } from '@/api/pos'
import { LOCAL_DATA } from '@/components/pos/ServerOnly'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { ChoiceGroup } from '@/components/ui/choice'
import { Dialog, useConfirm } from '@/components/ui/dialog'
import { Button, Field, Input, Select, Switch } from '@/components/ui/primitives'
import { parseMoneyInput } from '@/domain/pricing/money'
import { computeProductPrice } from '@/domain/products/pricing'
import { errorMessage, useAction, useAppData, useFormat, useServices } from '@/hooks/useApp'
import type { Product } from '@/types'
import {
  blankProductValues,
  commercialDefaults,
  draftFromValues,
  IVA_CHOICES,
  optionLabel,
  optionListsFor,
  productEditorSchema,
  productToValues,
  valuesToInput,
  type ProductEditorValues,
} from './productForm'
import { ProductPhotoField } from './ProductPhotoField'
import { formatStock, parseQuantity, stockUnit } from './stock'
import { StockDialog } from './StockDialog'
import { useAdminGate } from './useAdminGate'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Producto a editar; undefined para crear uno nuevo. */
  product?: Product
  /** Proveedor preseleccionado al crear (por ejemplo, si la lista está filtrada por proveedor). */
  defaultSupplierId?: string
  onSaved?: (product: Product) => void
}

export function ProductFormDialog({ open, onOpenChange, product, defaultSupplierId, onSaved }: Props) {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const run = useAction()
  const uid = useId()
  const confirm = useConfirm()
  const adminGate = useAdminGate()
  const [uploading, setUploading] = useState(false)
  const [stockOpen, setStockOpen] = useState(false)
  const [untracking, setUntracking] = useState(false)
  // Versión viva del producto: el stock cambia con el diálogo de stock mientras este formulario está abierto.
  const live = product ? (data.products.find((p) => p.id === product.id) ?? product) : undefined
  // El diálogo se monta con una key nueva en cada apertura: los valores iniciales se calculan una vez.
  const [initial] = useState(() => {
    if (product) return productToValues(product, data)
    const supplierOk = defaultSupplierId && data.suppliers.some((s) => s.id === defaultSupplierId && s.active)
    return { values: blankProductValues(data, supplierOk ? defaultSupplierId : ''), adjusted: [] as string[] }
  })
  const adjusted = initial.adjusted

  const form = useForm<ProductEditorValues>({
    resolver: zodResolver(productEditorSchema),
    defaultValues: initial.values,
    mode: 'onTouched',
  })
  const { register, setValue, handleSubmit, formState, watch } = form
  const { errors, isSubmitting } = formState

  const values = watch()
  const type = data.productTypes.find((t) => t.id === values.productTypeId)
  const lists = useMemo(() => (values.productTypeId ? optionListsFor(data.options, values.productTypeId) : null), [data.options, values.productTypeId])

  const typeChoices = data.productTypes.filter((t) => t.active || t.id === product?.productTypeId)
  const supplierChoices = data.suppliers
    .filter((s) => s.active || s.id === product?.supplierId)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const categories = useMemo(
    () => Array.from(new Set(data.products.map((p) => p.category.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es')),
    [data.products],
  )

  const set = <K extends keyof ProductEditorValues>(key: K, value: ProductEditorValues[K]) =>
    setValue(key, value as never, { shouldDirty: true, shouldValidate: formState.isSubmitted })

  const changeType = (typeId: string) => {
    set('productTypeId', typeId)
    if (!typeId) return
    const d = commercialDefaults(data, typeId)
    set('discountOptionId', d.discountOptionId)
    set('taxOptionId', d.taxOptionId)
    set('freightOptionId', d.freightOptionId)
    set('profitOptionId', d.profitOptionId)
  }

  const stockMode = data.productTypes.find((t) => t.id === values.productTypeId)?.mode
  const unit = stockUnit(stockMode)
  /** Producto existente que todavía no controla stock y al que se le activa el control. */
  const startsTracking = Boolean(live && live.stock === null && values.trackStock)

  const onSubmit = handleSubmit(async (v) => {
    // Las cantidades dependen del tipo (kg o unidades), por eso se validan acá y no en el esquema.
    let initialStock: string | null = null
    if (v.trackStock) {
      let bad = false
      if (!live || startsTracking) {
        const r = v.stock.trim() ? parseQuantity(v.stock, stockMode) : { ok: false as const, error: 'Ingresá cuánto hay hoy (puede ser 0).' }
        if (!r.ok) {
          form.setError('stock', { message: r.error })
          bad = true
        } else initialStock = r.value
      }
      if (v.stockMin.trim()) {
        const r = parseQuantity(v.stockMin, stockMode)
        if (!r.ok) {
          form.setError('stockMin', { message: r.error })
          bad = true
        }
      }
      if (bad) return
    }
    // Empezar a controlar el stock de un producto existente es un ajuste: pide administración.
    if (startsTracking && !(await adminGate())) return

    const result: { saved?: Product } = {}
    const ok = await run(async () => {
      result.saved = await services.products.save(valuesToInput(v, product?.id))
      if (startsTracking && initialStock !== null) {
        await pos.moverStock(result.saved.id, 'adjust', initialStock, 'Stock inicial')
        await services.products.reload()
      }
    }, product ? 'Producto actualizado' : 'Producto creado')
    if (ok && result.saved) {
      onSaved?.(result.saved)
      onOpenChange(false)
    }
  })

  // Vista previa del precio con el mismo cálculo que hace el servicio al guardar.
  const draft = draftFromValues(values, product)
  const preview = draft ? computeProductPrice(draft, data) : null
  const costParsed = values.cost.trim() ? parseMoneyInput(values.cost) : null
  const perUnit = type?.mode === 'unit' ? 'unidad' : 'kilogramo'
  const id = (name: string) => `${uid}-${name}`
  const noTypes = typeChoices.length === 0

  const toggleStock = async (on: boolean) => {
    if (on || !live || live.stock === null) {
      set('trackStock', on)
      return
    }
    const ok = await confirm({
      title: `¿Dejar de controlar el stock de "${live.name}"?`,
      description: 'Se borra el stock cargado y el aviso de stock bajo. Los movimientos anteriores quedan registrados.',
      confirmLabel: 'Dejar de controlar',
    })
    if (!ok) return
    await adminGate(async () => {
      setUntracking(true)
      try {
        await pos.moverStock(live.id, 'untrack', null, '')
        await services.products.reload()
        set('trackStock', false)
        set('stock', '')
        set('stockMin', '')
        toast.success('Ya no se controla el stock de este producto')
      } catch (e) {
        toast.error(errorMessage(e))
      } finally {
        setUntracking(false)
      }
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={product ? 'Editar producto' : 'Nuevo producto'}
      description="Al guardar, el precio de venta queda fijado con estas condiciones."
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" form={id('form')} variant="primary" disabled={isSubmitting || noTypes || uploading}>
            {product ? 'Guardar cambios' : 'Crear producto'}
          </Button>
        </>
      }
    >
      {noTypes ? (
        <Notice>
          No hay tipos de producto activos.{' '}
          <Link to="/admin/tipos" className="font-medium underline">
            Crear uno en Administración
          </Link>
          .
        </Notice>
      ) : (
        <form id={id('form')} onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
          {adjusted.length > 0 && (
            <Notice>
              Algunas condiciones guardadas ya no están habilitadas ({adjusted.join(', ')}). Elegimos valores por defecto: revisalos antes de guardar.
            </Notice>
          )}

          <ProductPhotoField
            name={values.name || 'Producto'}
            type={type}
            imageId={values.imageId}
            onChange={(imageId) => set('imageId', imageId)}
            onBusyChange={setUploading}
          />

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-[12px] font-medium tracking-wide text-muted uppercase">Datos del producto</legend>
            <Field label="Nombre" htmlFor={id('name')} error={errors.name?.message} className="sm:col-span-2">
              <Input id={id('name')} autoComplete="off" aria-invalid={errors.name ? true : undefined} {...register('name')} />
            </Field>
            <Field label="SKU o código" htmlFor={id('sku')} optional error={errors.sku?.message}>
              <Input id={id('sku')} autoComplete="off" aria-invalid={errors.sku ? true : undefined} {...register('sku')} />
            </Field>
            <Field label="Categoría" htmlFor={id('category')} optional error={errors.category?.message} hint={categories.length > 0 ? 'Elegí una existente o escribí una nueva.' : undefined}>
              <Input id={id('category')} list={id('categories')} autoComplete="off" aria-invalid={errors.category ? true : undefined} {...register('category')} />
              <datalist id={id('categories')}>
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
            <Field label="Proveedor" htmlFor={id('supplier')} optional>
              <Select id={id('supplier')} {...register('supplierId')}>
                <option value="">Sin proveedor</option>
                {supplierChoices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {!s.active ? ' (desactivado)' : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tipo de producto" htmlFor={id('type')} error={errors.productTypeId?.message}>
              <Select id={id('type')} value={values.productTypeId} onChange={(e) => changeType(e.target.value)} aria-invalid={errors.productTypeId ? true : undefined}>
                {typeChoices.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} · {t.mode === 'weight' ? 'por peso' : 'por unidad'}
                    {!t.active ? ' (desactivado)' : ''}
                  </option>
                ))}
              </Select>
            </Field>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-[12px] font-medium tracking-wide text-muted uppercase">Costo y condiciones</legend>
            <Field
              label={`Precio de costo por ${perUnit}`}
              htmlFor={id('cost')}
              tooltip="Lo que pagás al proveedor. Podés escribirlo como 22.357 o 2.198,69."
              error={errors.cost?.message}
              hint={costParsed?.ok ? `Se toma como ${format.money(costParsed.value)}` : 'Punto para miles y coma para decimales.'}
              className="sm:col-span-2"
            >
              <div className="relative sm:max-w-xs">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden>
                  $
                </span>
                <Input
                  id={id('cost')}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0,00"
                  className="tnum pl-7"
                  aria-invalid={errors.cost ? true : undefined}
                  {...register('cost')}
                />
              </div>
            </Field>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <p className="text-[13px] font-medium" aria-hidden>
                ¿El costo incluye IVA?
              </p>
              <ChoiceGroup
                label="¿El costo incluye IVA?"
                variant="pill"
                value={values.ivaCondition}
                onChange={(v) => set('ivaCondition', v)}
                choices={IVA_CHOICES.map((c) => ({ value: c.value, label: c.label }))}
              />
            </div>

            {values.ivaCondition === 'add' && (
              <Field label="Alícuota de IVA a agregar" htmlFor={id('tax')} error={errors.taxOptionId?.message}>
                <Select id={id('tax')} aria-invalid={errors.taxOptionId ? true : undefined} {...register('taxOptionId')}>
                  <option value="">Elegí la alícuota</option>
                  {lists?.taxes.map((o) => (
                    <option key={o.id} value={o.id}>
                      {optionLabel(o)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Descuento" htmlFor={id('discount')} optional>
              <Select id={id('discount')} {...register('discountOptionId')}>
                <option value="">Sin descuento</option>
                {lists?.discounts.map((o) => (
                  <option key={o.id} value={o.id}>
                    {optionLabel(o)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Flete" htmlFor={id('freight')} optional tooltip="Costo de traer la mercadería, como porcentaje. Se aplica sobre el costo con IVA.">
              <Select id={id('freight')} {...register('freightOptionId')}>
                <option value="">Sin flete</option>
                {lists?.freights.map((o) => (
                  <option key={o.id} value={o.id}>
                    {optionLabel(o)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Ganancia"
              htmlFor={id('profit')}
              error={errors.profitOptionId?.message}
              tooltip="Recargo sobre todo lo que te cuesta el producto (costo, IVA y flete). Un 50% sobre $1.000 da $1.500."
              hint={lists && lists.profits.length === 0 && type ? `No hay ganancias habilitadas para ${type.name}.` : undefined}
            >
              <Select id={id('profit')} aria-invalid={errors.profitOptionId ? true : undefined} {...register('profitOptionId')}>
                <option value="">Elegí la ganancia</option>
                {lists?.profits.map((o) => (
                  <option key={o.id} value={o.id}>
                    {optionLabel(o)}
                  </option>
                ))}
              </Select>
            </Field>
          </fieldset>

          <fieldset className="flex flex-col gap-4">
            <legend className="mb-3 text-[12px] font-medium tracking-wide text-muted uppercase">Stock</legend>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-line px-4 py-3">
              <div>
                <p className="text-[13.5px] font-medium">Controlar stock</p>
                <p className="text-[12.5px] text-muted">
                  {LOCAL_DATA && live
                    ? 'El stock de un producto guardado se maneja con el servidor.'
                    : `Cada venta descuenta del stock, en ${stockMode === 'unit' ? 'unidades' : 'kilos'}. Te avisamos cuando queda poco.`}
                </p>
              </div>
              <Switch
                checked={values.trackStock}
                onCheckedChange={(v) => void toggleStock(v)}
                label="Controlar stock"
                disabled={untracking || (LOCAL_DATA && Boolean(live))}
              />
            </div>

            {values.trackStock && (
              <div className="grid gap-4 sm:grid-cols-2">
                {live && live.stock !== null ? (
                  <div className="flex flex-col gap-1.5">
                    <p className="text-[13px] font-medium">Stock actual</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tnum min-w-20 text-[15px] font-semibold">{formatStock(live.stock, stockMode)}</span>
                      {!LOCAL_DATA && (
                        <Button size="sm" onClick={() => void adminGate(() => setStockOpen(true))}>
                          <PackagePlus /> Cargar o ajustar
                        </Button>
                      )}
                    </div>
                    <p className="text-[12.5px] text-muted">Cambia con las ventas y con los ingresos o ajustes de administración.</p>
                  </div>
                ) : (
                  <Field
                    label={live ? 'Stock actual' : 'Stock inicial'}
                    htmlFor={id('stock')}
                    error={errors.stock?.message}
                    hint={live ? 'Se guarda como ajuste (pide el PIN de administración).' : stockMode === 'unit' ? 'Unidades enteras.' : 'En kilos, por ejemplo 2,5.'}
                  >
                    <QuantityInput id={id('stock')} unit={unit} invalid={Boolean(errors.stock)} {...register('stock')} />
                  </Field>
                )}
                <Field
                  label="Avisar cuando queden"
                  htmlFor={id('stockMin')}
                  optional
                  error={errors.stockMin?.message}
                  hint="Aparece como “Stock bajo” en la lista y en el inicio."
                >
                  <QuantityInput id={id('stockMin')} unit={unit} invalid={Boolean(errors.stockMin)} {...register('stockMin')} />
                </Field>
              </div>
            )}
          </fieldset>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-line px-4 py-3">
            <div>
              <p className="text-[13.5px] font-medium">Producto activo</p>
              <p className="text-[12.5px] text-muted">Los inactivos no aparecen en el buscador de la calculadora.</p>
            </div>
            <Switch checked={values.active} onCheckedChange={(v) => set('active', v)} label="Producto activo" />
          </div>

          <div className="rounded-xl bg-noche px-5 py-4 text-crema" aria-live="polite">
            <p className="text-[12.5px] text-crema/80">Precio de venta por {perUnit}</p>
            {preview?.kind === 'ok' ? (
              <>
                <p className="tnum mt-0.5 text-[30px] leading-tight font-semibold text-dorado">{format.money(preview.breakdown.finalPrice)}</p>
                <p className="tnum mt-1 text-[12.5px] text-crema/80">
                  Costo {format.money(preview.breakdown.cost)}
                  {!preview.breakdown.discountAmount.isZero() && <> · −{format.money(preview.breakdown.discountAmount)} desc.</>}
                  {!preview.breakdown.ivaAmount.isZero() && <> · +{format.money(preview.breakdown.ivaAmount)} IVA</>}
                  {!preview.breakdown.freightAmount.isZero() && <> · +{format.money(preview.breakdown.freightAmount)} flete</>}
                  {' '}· +{format.money(preview.breakdown.profitAmount)} ganancia
                </p>
                {product?.finalPrice && !preview.breakdown.finalPrice.equals(product.finalPrice) && (
                  <p className="tnum mt-1 text-[12.5px] text-crema/80">Precio guardado ahora: {format.money(product.finalPrice)}</p>
                )}
              </>
            ) : (
              <p className="mt-1 text-[13.5px]">
                {preview?.kind === 'invalid' ? preview.reason : 'Completá el costo para ver el precio.'}
              </p>
            )}
          </div>
        </form>
      )}
      {stockOpen && live && <StockDialog productId={live.id} open={stockOpen} onOpenChange={setStockOpen} />}
    </Dialog>
  )
}

const QuantityInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { unit: string; invalid?: boolean }>(function QuantityInput(
  { unit, invalid, ...props },
  ref,
) {
  return (
    <div className="relative">
      <Input ref={ref} inputMode="decimal" autoComplete="off" placeholder="0" className="tnum pr-10" aria-invalid={invalid || undefined} {...props} />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] text-muted" aria-hidden>
        {unit}
      </span>
    </div>
  )
})

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg bg-amber-50 px-3.5 py-3 text-[13px] text-amber-900 ring-1 ring-amber-200 ring-inset">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  )
}
