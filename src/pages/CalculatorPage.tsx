import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Info, Link2Off, PackageCheck } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { calculationPrintHtml } from '@/components/calculator/printCalculation'
import { optionChoices } from '@/components/calculator/optionChoices'
import { ProductCombobox } from '@/components/calculator/ProductCombobox'
import { ResultPanel } from '@/components/calculator/ResultPanel'
import { ChoiceGroup } from '@/components/ui/choice'
import { Button, Card, cn, Field, InfoTip, Input, PageHeader } from '@/components/ui/primitives'
import { evaluateCalculator, toMoneyInput, type Evaluation } from '@/domain/pricing/calculator'
import { roundCommercial } from '@/domain/pricing/engine'
import { Dec, parseMoneyInput } from '@/domain/pricing/money'
import { defaultSelection, reconcileSelection } from '@/domain/pricing/options'
import { buildCalculationRecord } from '@/domain/pricing/record'
import { errorMessage, useAppData, useFormat, useServices } from '@/hooks/useApp'
import { calculatorSchema, type CalculatorForm } from '@/schemas/forms'
import type { AppData, CalculationRecord, Product } from '@/types'
import { copyText, printHtml } from '@/utils/browser'
import { TypeIcon } from '@/utils/icons'

function initialTypeId(data: AppData): string {
  const active = data.productTypes.filter((t) => t.active)
  return active.find((t) => t.id === data.settings.defaultProductTypeId)?.id ?? active[0]?.id ?? ''
}

function blankValues(data: AppData, typeId: string): CalculatorForm {
  return {
    productTypeId: typeId,
    productId: '',
    productName: '',
    cost: '',
    ...(typeId
      ? defaultSelection(data.options, typeId)
      : { hasDiscount: 'no', discountOptionId: '', ivaCondition: 'add', taxOptionId: '', hasFreight: 'no', freightOptionId: '', profitOptionId: '' }),
  }
}

export function CalculatorPage() {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [quantity, setQuantity] = useState(1)
  const [grams, setGrams] = useState('')
  const [saving, setSaving] = useState(false)
  const costRef = useRef<HTMLInputElement | null>(null)
  const resultRef = useRef<HTMLDivElement | null>(null)
  const processedParam = useRef<string | null>(null)

  const form = useForm<CalculatorForm>({
    resolver: zodResolver(calculatorSchema),
    defaultValues: blankValues(data, initialTypeId(data)),
    mode: 'onTouched',
  })
  const { register, setValue, getValues, reset, formState } = form
  const values = form.watch()
  const evaluation = evaluateCalculator(values, data)
  const type = evaluation.type
  const resolved = evaluation.resolved
  const linkedProduct = values.productId ? data.products.find((p) => p.id === values.productId) : undefined

  const set = useCallback(
    <K extends keyof CalculatorForm>(key: K, value: CalculatorForm[K]) => setValue(key, value as never, { shouldDirty: true, shouldValidate: formState.isSubmitted }),
    [setValue, formState.isSubmitted],
  )

  // Si cambia la configuración (o se desactiva una opción), corrige la selección en el momento.
  useEffect(() => {
    const current = getValues()
    const typeOk = data.productTypes.some((t) => t.id === current.productTypeId && t.active)
    if (!typeOk) {
      const fallback = initialTypeId(data)
      if (fallback !== current.productTypeId) reset({ ...blankValues(data, fallback), productName: current.productName, cost: current.cost })
      return
    }
    const patch = reconcileSelection(current, data.options, current.productTypeId)
    for (const [key, value] of Object.entries(patch) as Array<[keyof CalculatorForm, string]>) {
      setValue(key, value as never)
    }
  }, [data, getValues, reset, setValue])

  const changeType = (typeId: string) => {
    if (typeId === getValues('productTypeId')) return
    const current = getValues()
    reset({
      ...blankValues(data, typeId),
      productName: current.productName,
      cost: current.cost,
    })
    setGrams('')
    setQuantity(1)
  }

  const loadProduct = useCallback(
    (p: Product) => {
      const t = data.productTypes.find((x) => x.id === p.productTypeId)
      if (!t?.active) {
        toast.error(`El tipo de producto de "${p.name}" está desactivado.`)
        return
      }
      const opt = (id: string | null) => (id ? data.options.find((o) => o.id === id) : undefined)
      const positive = (id: string | null) => {
        const o = opt(id)
        return o !== undefined && new Dec(o.percent).greaterThan(0)
      }
      const next: CalculatorForm = {
        productTypeId: p.productTypeId,
        productId: p.id,
        productName: p.name,
        cost: toMoneyInput(p.cost),
        hasDiscount: positive(p.discountOptionId) ? 'yes' : 'no',
        discountOptionId: positive(p.discountOptionId) ? (p.discountOptionId ?? '') : '',
        ivaCondition: p.ivaCondition,
        taxOptionId: p.ivaCondition === 'add' ? (p.taxOptionId ?? '') : (defaultSelection(data.options, p.productTypeId).taxOptionId),
        hasFreight: positive(p.freightOptionId) ? 'yes' : 'no',
        freightOptionId: positive(p.freightOptionId) ? (p.freightOptionId ?? '') : '',
        profitOptionId: p.profitOptionId ?? '',
      }
      const patch = reconcileSelection(next, data.options, p.productTypeId)
      reset({ ...next, ...patch })
      setQuantity(1)
      setGrams('')
      if (Object.keys(patch).length > 0) {
        toast.warning('Algunas condiciones del producto ya no están habilitadas. Revisá las opciones marcadas.')
      }
    },
    [data, reset],
  )

  const loadRecord = useCallback(
    (r: CalculationRecord) => {
      const t = data.productTypes.find((x) => x.id === r.productTypeId && x.active)
      if (!t) {
        toast.error(`El tipo "${r.productTypeName}" ya no está disponible. No se puede duplicar este cálculo.`)
        return
      }
      const sameOption = (id: string | null, percent: string) => {
        const o = id ? data.options.find((x) => x.id === id) : undefined
        return o && o.active && o.productTypeIds.includes(t.id) && new Dec(o.percent).equals(percent) ? o.id : ''
      }
      const base = defaultSelection(data.options, t.id)
      const hasDiscount = new Dec(r.discountPercent).greaterThan(0)
      const hasFreight = new Dec(r.freightPercent).greaterThan(0)
      const next: CalculatorForm = {
        productTypeId: t.id,
        productId: r.productId && data.products.some((p) => p.id === r.productId) ? r.productId : '',
        productName: r.productName === 'Sin nombre' ? '' : r.productName,
        cost: toMoneyInput(r.cost),
        hasDiscount: hasDiscount ? 'yes' : 'no',
        discountOptionId: hasDiscount ? sameOption(r.optionIds.discount, r.discountPercent) : '',
        ivaCondition: r.ivaCondition,
        taxOptionId: r.ivaCondition === 'add' ? sameOption(r.optionIds.tax, r.ivaPercent) : base.taxOptionId,
        hasFreight: hasFreight ? 'yes' : 'no',
        freightOptionId: hasFreight ? sameOption(r.optionIds.freight, r.freightPercent) : '',
        profitOptionId: sameOption(r.optionIds.profit, r.profitPercent),
      }
      const changed =
        (hasDiscount && !next.discountOptionId) ||
        (r.ivaCondition === 'add' && !next.taxOptionId) ||
        (hasFreight && !next.freightOptionId) ||
        !next.profitOptionId
      reset({ ...next, ...reconcileSelection(next, data.options, t.id) })
      setQuantity(r.quantity ?? 1)
      if (changed) toast.warning('Algunas condiciones cambiaron desde el cálculo original. Revisá las opciones antes de guardar.')
      else toast.success('Cálculo cargado. Podés modificarlo y guardarlo como uno nuevo.')
    },
    [data, reset],
  )

  // Abrir un producto o duplicar un cálculo desde la URL (?producto= / ?calculo=).
  useEffect(() => {
    const productId = params.get('producto')
    const recordId = params.get('calculo')
    const key = productId ? `p:${productId}` : recordId ? `c:${recordId}` : null
    if (!key || processedParam.current === key) return
    processedParam.current = key
    if (productId) {
      const p = data.products.find((x) => x.id === productId)
      if (p) loadProduct(p)
      else toast.error('No se encontró el producto.')
    } else if (recordId) {
      const r = data.history.find((x) => x.id === recordId)
      if (r) loadRecord(r)
      else toast.error('No se encontró el cálculo.')
    }
    setParams({}, { replace: true })
  }, [params, data.products, data.history, loadProduct, loadRecord, setParams])

  const buildRecord = (ev: Extract<Evaluation, { status: 'ok' }>) =>
    buildCalculationRecord({
      breakdown: ev.breakdown,
      productType: ev.type,
      productId: values.productId || null,
      productName: values.productName,
      ivaCondition: ev.ivaCondition,
      discount: ev.discount,
      tax: ev.tax,
      freight: ev.freight,
      profit: ev.profit,
      presentations: ev.presentations,
      quantity: ev.type.mode === 'unit' ? quantity : null,
      settings: data.settings,
    })

  const onSave = form.handleSubmit(async () => {
    if (evaluation.status !== 'ok') return
    setSaving(true)
    try {
      const record = buildRecord(evaluation)
      await services.history.add(record)
      toast.success('Cálculo guardado en el historial', {
        action: { label: 'Ver historial', onClick: () => navigate('/historial') },
      })
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  })

  const onCopy = async () => {
    if (evaluation.status !== 'ok') return
    const r = data.settings.rounding
    const price = r.enabled ? roundCommercial(evaluation.breakdown.finalPrice, r.step, r.mode) : evaluation.breakdown.finalPrice
    const text = format.money(price)
    if (await copyText(text)) toast.success(`Precio copiado: ${text}`)
    else toast.error('No se pudo copiar. Seleccioná el precio y copialo a mano.')
  }

  const onPrint = () => {
    if (evaluation.status !== 'ok') return
    const record = buildRecord(evaluation)
    printHtml(`Precio · ${record.productName}`, calculationPrintHtml(record, data.settings))
  }

  const onNew = () => {
    reset(blankValues(data, initialTypeId(data)))
    setQuantity(1)
    setGrams('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => costRef.current?.focus(), 50)
  }

  const activeTypes = data.productTypes.filter((t) => t.active)
  const costParsed = values.cost.trim() ? parseMoneyInput(values.cost) : null
  const costError = formState.errors.cost?.message ?? (formState.touchedFields.cost && costParsed && !costParsed.ok ? costParsed.error : undefined)
  const { ref: costRegisterRef, ...costRegister } = register('cost')

  const onDiscountToggle = (v: 'yes' | 'no') => {
    set('hasDiscount', v)
    if (v === 'yes' && !getValues('discountOptionId') && type) {
      const list = resolved?.discounts ?? []
      const def = list.find((o) => o.defaultFor.includes(type.id)) ?? (list.length === 1 ? list[0] : undefined)
      if (def) set('discountOptionId', def.id)
    }
  }
  const onFreightToggle = (v: 'yes' | 'no') => {
    set('hasFreight', v)
    if (v === 'yes' && !getValues('freightOptionId') && type) {
      const list = resolved?.freights ?? []
      const def = list.find((o) => o.defaultFor.includes(type.id)) ?? (list.length === 1 ? list[0] : undefined)
      if (def) set('freightOptionId', def.id)
    }
  }

  return (
    <div className="pb-20 lg:pb-0">
      <PageHeader title="Calculadora de precios" description="Elegí el tipo de producto, cargá el costo y respondé cada paso. El precio se actualiza solo." />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <form onSubmit={(e) => e.preventDefault()} noValidate className="no-print min-w-0">
          <Card>
            <Step n={1} title="Tipo de producto">
              {activeTypes.length === 0 ? (
                <Notice>
                  No hay tipos de producto activos. <Link to="/admin/tipos" className="font-medium text-brand underline">Crear uno en Administración</Link>.
                </Notice>
              ) : (
                <ChoiceGroup
                  label="Tipo de producto"
                  value={values.productTypeId}
                  onChange={changeType}
                  columns={activeTypes.length >= 3 ? 3 : 2}
                  choices={activeTypes.map((t) => ({
                    value: t.id,
                    label: t.name,
                    description: t.mode === 'weight' ? 'Se vende por peso' : 'Se vende por unidad',
                    icon: <TypeIcon icon={t.icon} />,
                  }))}
                />
              )}
            </Step>

            <Step n={2} title="Datos del producto">
              {linkedProduct && (
                <div className="mb-4 flex flex-wrap items-start gap-3 rounded-lg bg-sky-50 px-3.5 py-3 text-[13px] text-sky-900 ring-1 ring-sky-200 ring-inset">
                  <PackageCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p>
                      Condiciones cargadas desde <strong>{linkedProduct.name}</strong>
                      {linkedProduct.finalPrice && <> · precio guardado {format.money(linkedProduct.finalPrice)}</>}.
                    </p>
                    <p className="text-sky-800/80">Lo que cambies acá no modifica el producto guardado.</p>
                  </div>
                  <Button variant="ghost" size="sm" className="-my-1 text-sky-900 hover:bg-sky-100" onClick={() => set('productId', '')}>
                    <Link2Off /> Desvincular
                  </Button>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nombre del producto" htmlFor="calc-name" optional hint="Escribí para buscar en el catálogo." error={formState.errors.productName?.message}>
                  <ProductCombobox
                    id="calc-name"
                    value={values.productName}
                    onChange={(text) => {
                      set('productName', text)
                      if (values.productId) set('productId', '')
                    }}
                    onSelect={loadProduct}
                  />
                </Field>
                <Field
                  label={type?.mode === 'unit' ? 'Precio de costo por unidad' : 'Precio de costo por kilogramo'}
                  htmlFor="calc-cost"
                  tooltip="Lo que pagás al proveedor. Podés escribirlo como 22.357 o 2.198,69."
                  error={costError}
                  hint={costParsed?.ok ? `Se toma como ${format.money(costParsed.value)}` : 'Aceptamos punto para miles y coma para decimales.'}
                >
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">$</span>
                    <Input
                      id="calc-cost"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0,00"
                      className="tnum pl-7 text-[15px]"
                      aria-invalid={costError ? true : undefined}
                      {...costRegister}
                      ref={(el) => {
                        costRegisterRef(el)
                        costRef.current = el
                      }}
                    />
                  </div>
                </Field>
              </div>
            </Step>

            <Step n={3} title="Descuento" question="¿El producto tiene descuento?">
              <ChoiceGroup
                label="¿El producto tiene descuento?"
                variant="pill"
                value={values.hasDiscount}
                onChange={onDiscountToggle}
                choices={[
                  { value: 'yes', label: 'Sí' },
                  { value: 'no', label: 'No' },
                ]}
              />
              {values.hasDiscount === 'yes' && type && (
                <SubOptions
                  label="Descuento a aplicar"
                  empty={`No hay descuentos habilitados para ${type.name}.`}
                  adminPath="/admin/descuentos"
                  choices={optionChoices(resolved?.discounts ?? [])}
                  value={values.discountOptionId}
                  onChange={(id) => set('discountOptionId', id)}
                />
              )}
            </Step>

            <Step n={4} title="IVA" question="¿El precio de costo ingresado incluye IVA?">
              <ChoiceGroup
                label="¿El precio de costo incluye IVA?"
                value={values.ivaCondition}
                onChange={(v) => set('ivaCondition', v)}
                columns={3}
                choices={[
                  { value: 'included', label: 'Sí, ya incluye IVA', description: 'No se vuelve a sumar.' },
                  { value: 'add', label: 'No, hay que agregarlo', description: 'Se suma después del descuento.' },
                  { value: 'exempt', label: 'No lleva IVA', description: 'Producto sin IVA.' },
                ]}
              />
              {values.ivaCondition === 'add' && type && (
                <SubOptions
                  label="Alícuota a agregar"
                  empty={`No hay alícuotas de IVA habilitadas para ${type.name}.`}
                  adminPath="/admin/impuestos"
                  choices={optionChoices(resolved?.taxes ?? [])}
                  value={values.taxOptionId}
                  onChange={(id) => set('taxOptionId', id)}
                />
              )}
            </Step>

            <Step n={5} title="Flete" question="¿Corresponde aplicar flete?" tooltip="Costo de traer la mercadería, como porcentaje. Se aplica sobre el costo con IVA.">
              <ChoiceGroup
                label="¿Corresponde aplicar flete?"
                variant="pill"
                value={values.hasFreight}
                onChange={onFreightToggle}
                choices={[
                  { value: 'yes', label: 'Sí' },
                  { value: 'no', label: 'No' },
                ]}
              />
              {values.hasFreight === 'yes' && type && (
                <SubOptions
                  label="Flete a aplicar"
                  empty={`No hay fletes habilitados para ${type.name}.`}
                  adminPath="/admin/fletes"
                  choices={optionChoices(resolved?.freights ?? [])}
                  value={values.freightOptionId}
                  onChange={(id) => set('freightOptionId', id)}
                />
              )}
            </Step>

            <Step
              n={6}
              title="Ganancia"
              tooltip="Es un recargo sobre todo lo que te cuesta el producto (costo, IVA y flete). Un 50% sobre $1.000 da $1.500."
              last
            >
              {type && (
                <SubOptions
                  label="Ganancia"
                  empty={`No hay ganancias configuradas para ${type.name}.`}
                  adminPath="/admin/ganancias"
                  choices={optionChoices(resolved?.profits ?? [])}
                  value={values.profitOptionId}
                  onChange={(id) => set('profitOptionId', id)}
                  bare
                />
              )}
              {type && (resolved?.profits.length ?? 0) > 0 && (
                <p className="mt-2 text-[12.5px] text-muted">Solo se pueden usar las ganancias habilitadas en Administración.</p>
              )}
            </Step>
          </Card>
        </form>

        <div ref={resultRef} className="min-w-0 scroll-mt-24 lg:sticky lg:top-24">
          <ResultPanel
            evaluation={evaluation}
            quantity={quantity}
            onQuantityChange={setQuantity}
            grams={grams}
            onGramsChange={setGrams}
            onSave={onSave}
            onCopy={onCopy}
            onPrint={onPrint}
            onNew={onNew}
            saving={saving}
          />
        </div>
      </div>

      {evaluation.status === 'ok' && (
        <div className="no-print fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="min-w-0">
            <p className="text-[12px] text-muted">Precio por {evaluation.type.mode === 'weight' ? 'kilogramo' : 'unidad'}</p>
            <p className="tnum text-[18px] leading-tight font-semibold">{format.money(evaluation.breakdown.finalPrice)}</p>
          </div>
          <Button variant="primary" size="sm" onClick={() => resultRef.current?.scrollIntoView({ behavior: 'smooth' })}>
            Ver detalle <ArrowRight />
          </Button>
        </div>
      )}
    </div>
  )
}

function Step({ n, title, question, tooltip, children, last }: { n: number; title: string; question?: string; tooltip?: string; children: ReactNode; last?: boolean }) {
  return (
    <section className={cn('px-5 py-5 sm:px-6', !last && 'border-b border-line')} aria-labelledby={`step-${n}`}>
      <div className="mb-3 flex items-start gap-3">
        <span className="tnum mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[12px] font-semibold text-slate-600">{n}</span>
        <div className="min-w-0">
          <h2 id={`step-${n}`} className="flex items-center gap-1.5 text-[14.5px] font-semibold">
            {title}
            {tooltip && <InfoTip>{tooltip}</InfoTip>}
          </h2>
          {question && <p className="text-[13px] text-muted">{question}</p>}
        </div>
      </div>
      <div className="sm:pl-9">{children}</div>
    </section>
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

function SubOptions({
  label,
  empty,
  adminPath,
  choices,
  value,
  onChange,
  bare,
}: {
  label: string
  empty: string
  adminPath: string
  choices: ReturnType<typeof optionChoices>
  value: string
  onChange: (id: string) => void
  bare?: boolean
}) {
  return (
    <div className={cn(!bare && 'mt-3 border-l-2 border-line pl-4')}>
      {!bare && <p className="mb-2 text-[12.5px] font-medium text-muted">{label}</p>}
      {choices.length === 0 ? (
        <Notice>
          {empty}{' '}
          <Link to={adminPath} className="font-medium underline">
            Configurar en Administración
          </Link>
          .
        </Notice>
      ) : (
        <ChoiceGroup label={label} variant="pill" value={value} onChange={onChange} choices={choices} />
      )}
    </div>
  )
}

