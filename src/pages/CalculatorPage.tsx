import { zodResolver } from '@hookform/resolvers/zod'
import { Copy, Info, Link2Off, PackageCheck, PackagePlus, RotateCcw, Smartphone } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { calculationPrintHtml } from '@/components/calculator/printCalculation'
import { optionChoices } from '@/components/calculator/optionChoices'
import { PercentChoice } from '@/components/calculator/PercentChoice'
import { ProductCombobox } from '@/components/calculator/ProductCombobox'
import { ResultPanel } from '@/components/calculator/ResultPanel'
import { shareQuickLink } from '@/components/calculator/quickLink'
import { LOCAL_DATA } from '@/components/pos/ServerOnly'
import { ChoiceGroup } from '@/components/ui/choice'
import { Button, Card, cn, Field, InfoTip, Input } from '@/components/ui/primitives'
import { evaluateCalculator, toMoneyInput, type Evaluation } from '@/domain/pricing/calculator'
import { roundCommercial } from '@/domain/pricing/engine'
import { Dec, formatPercent, parseMoneyInput, toInputDecimal } from '@/domain/pricing/money'
import { availableOptions, customOptionId, defaultSelection, isCustomOption, parseCustomOption, reconcileSelection } from '@/domain/pricing/options'
import { buildCalculationRecord } from '@/domain/pricing/record'
import { errorMessage, useAppData, useFormat, useServices } from '@/hooks/useApp'
import { calculatorSchema, type CalculatorForm } from '@/schemas/forms'
import type { AppData, CalculationRecord, CommercialOption, OptionGroup, Product } from '@/types'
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

/** `quick`: el link rápido del celular (/calcular). Solo calcula: no guarda cálculos ni productos. */
export function CalculatorPage({ quick = false }: { quick?: boolean }) {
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
  const supplierName = linkedProduct?.supplierId ? data.suppliers.find((x) => x.id === linkedProduct.supplierId)?.name : undefined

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

  // En escritorio el cursor arranca en el buscador; en el celular no, para no abrir el teclado de golpe.
  useEffect(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) document.getElementById('calc-name')?.focus()
  }, [])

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
        // Sin id: el porcentaje se había escrito a mano.
        if (id === null) return customOptionId(toInputDecimal(percent))
        const o = data.options.find((x) => x.id === id)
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

  // Una sola fila por condición: "Sin descuento" o el descuento elegido, en un clic.
  const discountValue = values.hasDiscount === 'yes' && values.discountOptionId ? values.discountOptionId : NONE
  const onDiscount = (v: string) => {
    if (v === NONE) set('hasDiscount', 'no')
    else {
      set('hasDiscount', 'yes')
      set('discountOptionId', v)
    }
  }
  const freightValue = values.hasFreight === 'yes' && values.freightOptionId ? values.freightOptionId : NONE
  const onFreight = (v: string) => {
    if (v === NONE) set('hasFreight', 'no')
    else {
      set('hasFreight', 'yes')
      set('freightOptionId', v)
    }
  }
  const ivaValue = values.ivaCondition === 'add' ? values.taxOptionId : values.ivaCondition
  const onIva = (v: string) => {
    if (v !== 'included' && v !== 'exempt') {
      set('ivaCondition', 'add')
      set('taxOptionId', v)
    } else set('ivaCondition', v)
  }

  const customError = (id: string, group: OptionGroup) => {
    if (!isCustomOption(id)) return undefined
    const r = parseCustomOption(id, group, values.productTypeId)
    return r.ok ? undefined : r.error
  }

  // Un producto guarda opciones de la lista, para poder actualizar su precio cuando cambian. Con un
  // porcentaje escrito a mano solo se puede guardar si coincide con una opción de la lista.
  const listedId = (option: CommercialOption | null): string | null | undefined => {
    if (!option || !isCustomOption(option.id)) return option?.id ?? null
    if (option.group === 'discount' || option.group === 'freight') {
      if (new Dec(option.percent).isZero()) return null
    }
    return availableOptions(data.options, option.group, values.productTypeId).find((o) => new Dec(o.percent).equals(option.percent))?.id
  }
  const productOptions =
    evaluation.status === 'ok'
      ? {
          taxOptionId: listedId(evaluation.tax),
          discountOptionId: listedId(evaluation.discount),
          freightOptionId: listedId(evaluation.freight),
          profitOptionId: listedId(evaluation.profit),
        }
      : null
  const hasUnlisted = productOptions !== null && Object.values(productOptions).includes(undefined)

  // Guardar el cálculo como producto, o actualizar el producto cargado con el costo nuevo.
  const productDraft = () => ({
    sku: linkedProduct?.sku ?? '',
    category: linkedProduct?.category ?? '',
    supplierId: linkedProduct?.supplierId ?? null,
    productTypeId: values.productTypeId,
    cost: values.cost,
    ivaCondition: values.ivaCondition,
    taxOptionId: productOptions?.taxOptionId ?? null,
    discountOptionId: productOptions?.discountOptionId ?? null,
    freightOptionId: productOptions?.freightOptionId ?? null,
    profitOptionId: productOptions?.profitOptionId ?? null,
    active: linkedProduct?.active ?? true,
  })
  const linkedChanged =
    linkedProduct !== undefined &&
    evaluation.status === 'ok' &&
    (linkedProduct.finalPrice === null ||
      !new Dec(linkedProduct.finalPrice).equals(evaluation.breakdown.finalPrice) ||
      !new Dec(linkedProduct.cost).equals(costParsed?.ok ? costParsed.value : linkedProduct.cost))
  const onSaveProduct = async () => {
    if (evaluation.status !== 'ok' || hasUnlisted) return
    const name = values.productName.trim()
    if (!name) {
      toast.error('Escribí el nombre del producto para guardarlo.')
      document.getElementById('calc-name')?.focus()
      return
    }
    try {
      const saved = await services.products.save({ ...productDraft(), id: linkedProduct?.id, name: linkedProduct ? linkedProduct.name : name })
      set('productId', saved.id)
      set('productName', saved.name)
      toast.success(linkedProduct ? `"${saved.name}" actualizado: precio ${format.money(saved.finalPrice ?? 0)}` : `"${saved.name}" agregado a productos`)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  return (
    <div className="pb-24 lg:pb-0">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">Calculadora</h1>
          <p className="mt-0.5 text-[13.5px] text-muted">
            Buscá un producto o cargá el costo. El precio se calcula solo{quick ? ' y no se guarda nada' : ''}.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {(values.cost || values.productName) && (
            <Button variant="ghost" size="sm" onClick={onNew}>
              <RotateCcw /> Empezar de nuevo
            </Button>
          )}
          {!quick && !LOCAL_DATA && (
            <Button variant="ghost" size="sm" onClick={() => void shareQuickLink()}>
              <Smartphone /> Link para el celular
            </Button>
          )}
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <form onSubmit={(e) => e.preventDefault()} noValidate className="no-print flex min-w-0 flex-col gap-4">
          <Card className="p-4 sm:p-5">
            {activeTypes.length === 0 ? (
              <Notice>
                No hay tipos de producto activos. <ConfigLink quick={quick} to="/admin/tipos">Crear uno en Administración</ConfigLink>.
              </Notice>
            ) : (
              activeTypes.length > 1 && (
                <div className="mb-4">
                  <ChoiceGroup
                    label="Tipo de producto"
                    variant="pill"
                    value={values.productTypeId}
                    onChange={changeType}
                    choices={activeTypes.map((t) => ({
                      value: t.id,
                      label: (
                        <>
                          <TypeIcon icon={t.icon} className="size-4" />
                          {t.name}
                          <span className="font-normal text-muted">· {t.mode === 'weight' ? 'por kg' : 'por unidad'}</span>
                        </>
                      ),
                    }))}
                  />
                </div>
              )
            )}

            {linkedProduct && (
              <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-brand-soft px-3.5 py-2.5 text-[13px] text-brand-dark">
                <PackageCheck className="size-4 shrink-0" aria-hidden />
                <p className="min-w-0 flex-1">
                  <strong>{linkedProduct.name}</strong>
                  {linkedProduct.finalPrice && <> · precio guardado {format.money(linkedProduct.finalPrice)}</>}
                  {supplierName && <> · {supplierName}</>}
                </p>
                <Button variant="ghost" size="sm" className="-my-1 text-brand-dark hover:bg-brand/10" onClick={() => set('productId', '')}>
                  <Link2Off /> Desvincular
                </Button>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
              <Field label="Producto" htmlFor="calc-name" optional hint={linkedProduct ? undefined : 'Buscá en tus productos o escribí un nombre nuevo.'} error={formState.errors.productName?.message}>
                <ProductCombobox
                  id="calc-name"
                  value={values.productName}
                  onChange={(text) => {
                    set('productName', text)
                    if (values.productId) set('productId', '')
                  }}
                  onSelect={(p) => {
                    loadProduct(p)
                    setTimeout(() => costRef.current?.select(), 30)
                  }}
                />
              </Field>
              <Field
                label={type?.mode === 'unit' ? 'Costo por unidad' : 'Costo por kilo'}
                htmlFor="calc-cost"
                tooltip="Lo que pagás al proveedor. Podés escribirlo como 22.357 o 2.198,69."
                error={costError}
                hint={costParsed?.ok ? `Se toma como ${format.money(costParsed.value)}` : undefined}
              >
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[16px] text-muted">$</span>
                  <Input
                    id="calc-cost"
                    inputMode="decimal"
                    autoComplete="off"
                    enterKeyHint="done"
                    placeholder="0,00"
                    className="tnum h-12 pl-8 text-[20px] font-semibold"
                    aria-invalid={costError ? true : undefined}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        e.currentTarget.blur()
                      }
                    }}
                    {...costRegister}
                    ref={(el) => {
                      costRegisterRef(el)
                      costRef.current = el
                    }}
                  />
                </div>
              </Field>
            </div>
          </Card>

          {type && (
            <Card className="divide-y divide-line">
              <ConditionRow label="Descuento" tooltip="Se aplica primero, sobre el costo.">
                <PercentChoice
                  label="Descuento"
                  value={discountValue}
                  onChange={onDiscount}
                  error={customError(values.discountOptionId, 'discount')}
                  choices={[{ value: NONE, label: 'Sin descuento' }, ...optionChoices(resolved?.discounts ?? [])]}
                />
              </ConditionRow>

              <ConditionRow
                label="IVA"
                tooltip="¿El costo que cargaste ya trae IVA? Si no lo trae, elegí la alícuota a sumar. Se aplica después del descuento."
                hint={IVA_HINTS[values.ivaCondition]}
              >
                <PercentChoice
                  label="IVA del costo"
                  value={ivaValue}
                  onChange={onIva}
                  error={customError(values.taxOptionId, 'tax')}
                  choices={[
                    ...(resolved?.taxes ?? []).map((o) => ({ value: o.id, label: <span className="font-semibold">+ {formatPercent(o.percent)}</span> })),
                    { value: 'included', label: 'Ya incluido' },
                    { value: 'exempt', label: 'No lleva' },
                  ]}
                />
                {values.ivaCondition === 'add' && !isCustomOption(values.taxOptionId) && (resolved?.taxes.length ?? 0) === 0 && (
                  <Notice className="mt-2">
                    No hay alícuotas habilitadas para {type.name}. <ConfigLink quick={quick} to="/admin/impuestos">Configurar</ConfigLink>.
                  </Notice>
                )}
              </ConditionRow>

              <ConditionRow label="Flete" tooltip="Costo de traer la mercadería. Se aplica sobre el costo con IVA.">
                <PercentChoice
                  label="Flete"
                  value={freightValue}
                  onChange={onFreight}
                  error={customError(values.freightOptionId, 'freight')}
                  choices={[{ value: NONE, label: 'Sin flete' }, ...optionChoices(resolved?.freights ?? [])]}
                />
              </ConditionRow>

              <ConditionRow label="Ganancia" tooltip="Recargo sobre todo lo que te cuesta el producto (costo, IVA y flete). Un 50% sobre $1.000 da $1.500.">
                <PercentChoice
                  label="Ganancia"
                  value={values.profitOptionId}
                  onChange={(id) => set('profitOptionId', id)}
                  error={customError(values.profitOptionId, 'profit')}
                  choices={optionChoices(resolved?.profits ?? [])}
                />
                {(resolved?.profits.length ?? 0) === 0 && !isCustomOption(values.profitOptionId) && (
                  <Notice className="mt-2">
                    No hay ganancias configuradas para {type.name}. <ConfigLink quick={quick} to="/admin/ganancias">Configurar</ConfigLink>.
                  </Notice>
                )}
              </ConditionRow>
            </Card>
          )}

          {!quick && evaluation.status === 'ok' && (linkedChanged || (!linkedProduct && values.productName.trim())) && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-brand/40 bg-surface px-4 py-3">
              <p className="min-w-0 flex-1 text-[13px] text-muted">
                {hasUnlisted ? (
                  <>Usaste un porcentaje escrito a mano. Para guardar el producto, elegí uno de la lista o agregalo en Administración.</>
                ) : linkedProduct ? (
                  <>Cambiaste las condiciones de <strong className="text-ink">{linkedProduct.name}</strong>. ¿Guardás el costo y el precio nuevo?</>
                ) : (
                  <>¿Querés guardar <strong className="text-ink">{values.productName.trim()}</strong> en tus productos para la próxima?</>
                )}
              </p>
              {!hasUnlisted && (
                <Button variant="subtle" size="sm" onClick={onSaveProduct}>
                  <PackagePlus /> {linkedProduct ? 'Actualizar producto' : 'Agregar a productos'}
                </Button>
              )}
            </div>
          )}
        </form>

        <div ref={resultRef} className="min-w-0 scroll-mt-20 lg:sticky lg:top-24">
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
            canSave={!quick}
          />
        </div>
      </div>

      {evaluation.status === 'ok' && (
        <div className="no-print fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-white/10 bg-noche px-4 py-3 text-white lg:hidden">
          <button type="button" className="min-w-0 text-left" onClick={() => resultRef.current?.scrollIntoView({ behavior: 'smooth' })}>
            <span className="block text-[12px] text-crema/80">Precio por {evaluation.type.mode === 'weight' ? 'kilo' : 'unidad'} · ver detalle</span>
            <span className="tnum block text-[20px] leading-tight font-semibold text-dorado">{format.money(evaluation.breakdown.finalPrice)}</span>
          </button>
          <Button variant="secondary" size="sm" onClick={onCopy} className="border-transparent">
            <Copy /> Copiar
          </Button>
        </div>
      )}
    </div>
  )
}

const NONE = '__none'

const IVA_HINTS: Record<'included' | 'add' | 'exempt', string> = {
  add: 'El costo no trae IVA: se suma la alícuota elegida.',
  included: 'El costo ya trae IVA: no se vuelve a sumar.',
  exempt: 'Producto sin IVA: no se suma nada.',
}

function ConditionRow({ label, tooltip, hint, children }: { label: string; tooltip: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-start sm:gap-4 sm:px-5" aria-label={label}>
      <div className="flex shrink-0 items-center gap-1.5 sm:h-9 sm:w-24">
        <h2 className="text-[13.5px] font-semibold">{label}</h2>
        <InfoTip>{tooltip}</InfoTip>
      </div>
      <div className="min-w-0 flex-1">
        {children}
        {hint && <p className="mt-1.5 text-[12.5px] text-muted">{hint}</p>}
      </div>
    </section>
  )
}

/** En el link rápido no se sale a Administración: se avisa a quién pedírselo. */
function ConfigLink({ quick, to, children }: { quick: boolean; to: string; children: ReactNode }) {
  if (quick) return <>Pedile a la administración que lo configure</>
  return (
    <Link to={to} className="font-medium underline">
      {children}
    </Link>
  )
}

function Notice({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start gap-2.5 rounded-lg bg-amber-50 px-3.5 py-3 text-[13px] text-amber-900 ring-1 ring-amber-200 ring-inset', className)}>
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  )
}
