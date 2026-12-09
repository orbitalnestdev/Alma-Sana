import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight } from 'lucide-react'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { BackupCard } from '@/components/admin/BackupCard'
import { PinSettingsCard } from '@/components/admin/PinSettingsCard'
import { QuickLinkCard } from '@/components/admin/QuickLinkCard'
import { ChoiceGroup } from '@/components/ui/choice'
import { Button, Card, CardHeader, cn, Field, Input, PageHeader, Select, Switch } from '@/components/ui/primitives'
import { roundCommercial } from '@/domain/pricing/engine'
import { Dec, formatMoney, parseMoneyInput, toInputDecimal } from '@/domain/pricing/money'
import { useAction, useAppData, useServices } from '@/hooks/useApp'
import type { Settings } from '@/types'

const PRESET_STEPS = ['10', '50', '100'] as const

const settingsFormSchema = z
  .object({
    businessName: z.string().trim().min(1, 'Ingresá el nombre del comercio.').max(60, 'Máximo 60 caracteres.'),
    currency: z.enum(['ARS', 'USD', 'EUR']),
    decimals: z.enum(['0', '1', '2', '3', '4']),
    defaultProductTypeId: z.string(),
    defaultPresentationId: z.string(),
    roundingEnabled: z.boolean(),
    roundingStep: z.enum(['10', '50', '100', 'other']),
    roundingCustom: z.string(),
    roundingMode: z.enum(['up', 'nearest']),
    receiptAddress: z.string().trim().max(120, 'Máximo 120 caracteres.'),
    receiptPhone: z.string().trim().max(40, 'Máximo 40 caracteres.'),
    receiptTaxId: z.string().trim().max(30, 'Máximo 30 caracteres.'),
    receiptFooter: z.string().trim().max(160, 'Máximo 160 caracteres.'),
  })
  .superRefine((v, ctx) => {
    if (v.roundingEnabled && v.roundingStep === 'other') {
      const r = parseMoneyInput(v.roundingCustom)
      if (!r.ok || new Dec(r.value).lessThanOrEqualTo(0)) {
        ctx.addIssue({ code: 'custom', path: ['roundingCustom'], message: 'Ingresá un múltiplo mayor a cero (por ejemplo 25).' })
      }
    }
  })

type SettingsForm = z.infer<typeof settingsFormSchema>

function toForm(s: Settings): SettingsForm {
  const preset = (PRESET_STEPS as readonly string[]).includes(s.rounding.step)
  return {
    businessName: s.businessName,
    currency: s.currency,
    decimals: String(Math.min(4, Math.max(0, s.decimals))) as SettingsForm['decimals'],
    defaultProductTypeId: s.defaultProductTypeId ?? '',
    defaultPresentationId: s.defaultPresentationId ?? '',
    roundingEnabled: s.rounding.enabled,
    roundingStep: preset ? (s.rounding.step as SettingsForm['roundingStep']) : 'other',
    roundingCustom: preset ? '' : toInputDecimal(s.rounding.step),
    roundingMode: s.rounding.mode,
    receiptAddress: s.receipt?.address ?? '',
    receiptPhone: s.receipt?.phone ?? '',
    receiptTaxId: s.receipt?.taxId ?? '',
    receiptFooter: s.receipt?.footer ?? '',
  }
}

/** Múltiplo efectivo según el formulario, o null si todavía no es válido. */
function stepOf(v: Pick<SettingsForm, 'roundingStep' | 'roundingCustom'>): string | null {
  if (v.roundingStep !== 'other') return v.roundingStep
  const r = parseMoneyInput(v.roundingCustom)
  return r.ok && new Dec(r.value).greaterThan(0) ? r.value : null
}

const EXAMPLES = ['1234.56', '8012', '12345.67']

export function SettingsPage() {
  const data = useAppData()
  const services = useServices()
  const run = useAction()
  const { settings } = data

  const form = useForm<SettingsForm>({ resolver: zodResolver(settingsFormSchema), defaultValues: toForm(settings), mode: 'onTouched' })
  const { register, control, setValue, reset, formState } = form
  const values = useWatch({ control }) as SettingsForm

  // Si la configuración cambia desde otro lado (restaurar copia, otro dispositivo) y no hay cambios sin guardar, la refleja.
  const settingsKey = JSON.stringify(settings)
  const isDirty = formState.isDirty
  useEffect(() => {
    if (!isDirty) reset(toForm(JSON.parse(settingsKey) as Settings))
  }, [settingsKey, isDirty, reset])

  const activeTypes = data.productTypes.filter((t) => t.active)
  const typePresentations = data.presentations.filter(
    (p) => p.productTypeId === values.defaultProductTypeId && (p.active || p.id === values.defaultPresentationId),
  )

  const onSubmit = form.handleSubmit(async (v) => {
    const step = v.roundingEnabled ? stepOf(v) : (stepOf(v) ?? settings.rounding.step)
    const next: Settings = {
      ...settings,
      businessName: v.businessName,
      currency: v.currency,
      decimals: Number(v.decimals),
      defaultProductTypeId: v.defaultProductTypeId || null,
      defaultPresentationId: v.defaultProductTypeId && v.defaultPresentationId ? v.defaultPresentationId : null,
      rounding: { enabled: v.roundingEnabled, step: step ?? settings.rounding.step, mode: v.roundingMode },
      receipt: { address: v.receiptAddress, phone: v.receiptPhone, taxId: v.receiptTaxId, footer: v.receiptFooter },
    }
    const ok = await run(() => services.settings.save(next), 'Configuración guardada.')
    if (ok) reset(toForm(next))
  })

  const step = stepOf(values)
  const decimals = Number(values.decimals)
  const money = (v: Dec | string) => formatMoney(v, decimals, values.currency)

  return (
    <div>
      <PageHeader title="Configuración general" description="Datos del comercio, cómo se muestran los precios, acceso con PIN y copias de seguridad." />

      <div className="flex max-w-3xl flex-col gap-5">
        <form id="settings-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          <Card>
            <CardHeader title="General" description="Se usa en toda la aplicación y en los cálculos impresos." />
            <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
              <Field label="Nombre del comercio" htmlFor="set-name" error={formState.errors.businessName?.message} className="sm:col-span-2">
                <Input id="set-name" autoComplete="organization" aria-invalid={formState.errors.businessName ? true : undefined} {...register('businessName')} />
              </Field>
              <Field label="Moneda" htmlFor="set-currency">
                <Select id="set-currency" {...register('currency')}>
                  <option value="ARS">Peso argentino ($)</option>
                  <option value="USD">Dólar (US$)</option>
                  <option value="EUR">Euro (€)</option>
                </Select>
              </Field>
              <Field label="Decimales visibles" htmlFor="set-decimals" hint={`Así se ven los precios: ${money('1234.5')}`}>
                <Select id="set-decimals" {...register('decimals')}>
                  <option value="0">Sin decimales</option>
                  <option value="1">1 decimal</option>
                  <option value="2">2 decimales</option>
                  <option value="3">3 decimales</option>
                  <option value="4">4 decimales</option>
                </Select>
              </Field>
              <Field label="Tipo de producto predeterminado" htmlFor="set-type" hint="El que aparece elegido al abrir la calculadora.">
                <Select
                  id="set-type"
                  {...register('defaultProductTypeId', {
                    onChange: (e: { target: { value: string } }) => {
                      const keep = data.presentations.some((p) => p.id === values.defaultPresentationId && p.productTypeId === e.target.value)
                      if (!keep) setValue('defaultPresentationId', '', { shouldDirty: true })
                    },
                  })}
                >
                  <option value="">El primero de la lista</option>
                  {activeTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Presentación predeterminada"
                htmlFor="set-presentation"
                hint={values.defaultProductTypeId ? 'Se destaca en el resultado de la calculadora.' : 'Primero elegí un tipo de producto.'}
              >
                <Select id="set-presentation" disabled={!values.defaultProductTypeId} {...register('defaultPresentationId')}>
                  <option value="">Ninguna</option>
                  {typePresentations.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </Card>
          <Card>
            <CardHeader title="Datos del comprobante" description="Aparecen en el comprobante interno que se imprime o se muestra al cobrar. Todos son opcionales." />
            <div className="grid gap-4 px-5 py-4 sm:grid-cols-2">
              <Field label="Dirección" htmlFor="set-rcp-address" optional error={formState.errors.receiptAddress?.message} className="sm:col-span-2">
                <Input id="set-rcp-address" autoComplete="street-address" placeholder="Ej.: Av. San Martín 123, La Rioja" {...register('receiptAddress')} />
              </Field>
              <Field label="Teléfono o WhatsApp" htmlFor="set-rcp-phone" optional error={formState.errors.receiptPhone?.message}>
                <Input id="set-rcp-phone" type="tel" inputMode="tel" autoComplete="tel" {...register('receiptPhone')} />
              </Field>
              <Field label="CUIT" htmlFor="set-rcp-tax" optional error={formState.errors.receiptTaxId?.message}>
                <Input id="set-rcp-tax" inputMode="numeric" placeholder="Ej.: 27-12345678-9" {...register('receiptTaxId')} />
              </Field>
              <Field label="Mensaje al pie" htmlFor="set-rcp-footer" optional hint="Ej.: ¡Gracias por tu compra! Seguinos en Instagram." error={formState.errors.receiptFooter?.message} className="sm:col-span-2">
                <Input id="set-rcp-footer" maxLength={160} {...register('receiptFooter')} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Redondeo comercial"
              description="Sugiere un precio redondo para el mostrador. Se muestra aparte: el precio exacto se sigue calculando y guardando igual."
              action={
                <Controller
                  control={control}
                  name="roundingEnabled"
                  render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} label="Usar redondeo comercial" />}
                />
              }
            />
            <fieldset disabled={!values.roundingEnabled} className={cn('flex min-w-0 flex-col gap-4 px-5 py-4', !values.roundingEnabled && 'opacity-60')}>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium">Redondear a múltiplos de</span>
                <div className="flex flex-wrap items-center gap-2">
                  <Controller
                    control={control}
                    name="roundingStep"
                    render={({ field }) => (
                      <ChoiceGroup
                        label="Redondear a múltiplos de"
                        variant="pill"
                        value={field.value}
                        onChange={field.onChange}
                        choices={[
                          { value: '10', label: '$10' },
                          { value: '50', label: '$50' },
                          { value: '100', label: '$100' },
                          { value: 'other', label: 'Otro valor' },
                        ]}
                      />
                    )}
                  />
                  {values.roundingStep === 'other' && (
                    <div className="relative w-32">
                      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">$</span>
                      <Input
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="25"
                        aria-label="Otro múltiplo de redondeo"
                        className="tnum pl-7"
                        aria-invalid={formState.errors.roundingCustom ? true : undefined}
                        {...register('roundingCustom')}
                      />
                    </div>
                  )}
                </div>
                {formState.errors.roundingCustom?.message && (
                  <p role="alert" className="text-[12.5px] text-danger">
                    {formState.errors.roundingCustom.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium">Cómo redondear</span>
                <Controller
                  control={control}
                  name="roundingMode"
                  render={({ field }) => (
                    <ChoiceGroup
                      label="Cómo redondear"
                      value={field.value}
                      onChange={field.onChange}
                      choices={[
                        { value: 'up', label: 'Siempre hacia arriba', description: 'Nunca vendés por debajo del precio exacto.' },
                        { value: 'nearest', label: 'Al más cercano', description: 'Puede quedar un poco arriba o un poco abajo.' },
                      ]}
                    />
                  )}
                />
              </div>

              <div className="rounded-lg bg-slate-50 px-4 py-3" aria-live="polite">
                <p className="mb-2 text-[12px] font-medium tracking-wide text-muted uppercase">Ejemplo</p>
                {step ? (
                  <ul className="flex flex-col gap-1.5">
                    {EXAMPLES.map((ex) => (
                      <li key={ex} className="tnum flex items-center gap-2 text-[13.5px]">
                        <span className="w-24 text-muted">{money(ex)}</span>
                        <ArrowRight className="size-3.5 text-slate-400" aria-hidden />
                        <span className="font-semibold">{money(roundCommercial(ex, step, values.roundingMode))}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[13px] text-muted">Ingresá un múltiplo para ver el ejemplo.</p>
                )}
              </div>
            </fieldset>
          </Card>
        </form>

        <PinSettingsCard />

        <QuickLinkCard />

        <BackupCard />
      </div>

      {formState.isDirty && (
        <div className="sticky bottom-3 z-30 mt-5 max-w-3xl rounded-xl border border-line bg-surface/95 px-4 py-3 shadow-pop backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-muted">Tenés cambios sin guardar.</p>
            <div className="flex gap-2">
              <Button onClick={() => reset(toForm(settings))}>Descartar</Button>
              <Button variant="primary" type="submit" form="settings-form" disabled={formState.isSubmitting}>
                Guardar cambios
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
