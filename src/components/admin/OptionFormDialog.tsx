import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Button, Checkbox, Field, Input, Switch } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { Dec, parsePercentInput, toInputDecimal } from '@/domain/pricing/money'
import { GROUP_LABELS } from '@/domain/pricing/options'
import { useAction, useAppData, useFormat, useServices } from '@/hooks/useApp'
import { optionFormSchema, type OptionForm } from '@/schemas/forms'
import { PERCENT_LIMITS } from '@/services/catalogService'
import type { CommercialOption, OptionGroup } from '@/types'
import { TypeIcon } from '@/utils/icons'
import { Notice } from './AdminKit'

const PLACEHOLDER: Record<OptionGroup, string> = {
  profit: 'Ej.: Ganancia estándar',
  discount: 'Ej.: Descuento por volumen',
  tax: 'Ej.: IVA general',
  freight: 'Ej.: Flete Buenos Aires',
}

export function OptionFormDialog({
  group,
  option,
  onClose,
}: {
  group: OptionGroup
  option: CommercialOption | null
  onClose: () => void
}) {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const run = useAction()
  const limit = PERCENT_LIMITS[group]
  const label = GROUP_LABELS[group].singular
  const isNew = option === null

  const visibleTypes = data.productTypes.filter((t) => t.active || option?.productTypeIds.includes(t.id))
  const activeTypes = data.productTypes.filter((t) => t.active)

  const form = useForm<OptionForm>({
    resolver: zodResolver(optionFormSchema(limit)),
    mode: 'onTouched',
    defaultValues: option
      ? {
          name: option.name,
          percent: toInputDecimal(option.percent),
          productTypeIds: option.productTypeIds,
          defaultFor: option.defaultFor,
          active: option.active,
        }
      : {
          name: '',
          percent: '',
          productTypeIds: activeTypes.length === 1 && activeTypes[0] ? [activeTypes[0].id] : [],
          defaultFor: [],
          active: true,
        },
  })
  const { register, control, setValue, formState } = form
  const typeIds = useWatch({ control, name: 'productTypeIds' })
  const defaultFor = useWatch({ control, name: 'defaultFor' })
  const active = useWatch({ control, name: 'active' })
  const percentText = useWatch({ control, name: 'percent' })
  const parsed = percentText.trim() ? parsePercentInput(percentText) : null

  const toggleType = (id: string, checked: boolean) => {
    const next = checked ? [...typeIds, id] : typeIds.filter((t) => t !== id)
    setValue('productTypeIds', next, { shouldDirty: true, shouldValidate: formState.isSubmitted })
    if (!checked && defaultFor.includes(id)) {
      setValue(
        'defaultFor',
        defaultFor.filter((t) => t !== id),
        { shouldDirty: true },
      )
    }
  }
  const toggleDefault = (id: string, checked: boolean) => {
    setValue('defaultFor', checked ? [...defaultFor, id] : defaultFor.filter((t) => t !== id), { shouldDirty: true })
  }

  const currentDefault = (typeId: string) =>
    data.options.find((o) => o.group === group && o.id !== option?.id && o.defaultFor.includes(typeId))

  const onSubmit = form.handleSubmit(async (values) => {
    const ok = await run(
      () =>
        services.catalog.saveOption({
          id: option?.id,
          group,
          name: values.name,
          percent: values.percent,
          productTypeIds: values.productTypeIds,
          defaultFor: values.active ? values.defaultFor : [],
          active: values.active,
        }),
      isNew ? `Se creó "${values.name.trim()}".` : 'Cambios guardados.',
    )
    if (ok) onClose()
  })

  const selectedTypes = visibleTypes.filter((t) => typeIds.includes(t.id))

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? `Nueva opción de ${label}` : `Editar "${option.name}"`}
      description={`Los cambios se ven al instante en la calculadora y en los productos.`}
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form="option-form" disabled={formState.isSubmitting}>
            {isNew ? 'Crear opción' : 'Guardar cambios'}
          </Button>
        </>
      }
    >
      <form id="option-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <Field label="Nombre" htmlFor="opt-name" error={formState.errors.name?.message} hint="Cómo la vas a ver en la calculadora.">
            <Input
              id="opt-name"
              autoComplete="off"
              placeholder={PLACEHOLDER[group]}
              aria-invalid={formState.errors.name ? true : undefined}
              {...register('name')}
            />
          </Field>
          <Field
            label="Porcentaje"
            htmlFor="opt-percent"
            error={formState.errors.percent?.message}
            hint={`Con coma para decimales. Máximo ${limit}%.`}
          >
            <div className="relative">
              <Input
                id="opt-percent"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                className="tnum pr-8"
                aria-invalid={formState.errors.percent ? true : undefined}
                {...register('percent')}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted">%</span>
            </div>
          </Field>
        </div>

        {group === 'profit' && parsed?.ok && new Dec(parsed.value).lessThanOrEqualTo(limit) && (
          <Notice>
            Con un costo acumulado de <span className="tnum font-medium">{format.money(1000)}</span>, el precio de venta queda en{' '}
            <span className="tnum font-semibold">{format.money(new Dec(1000).times(new Dec(parsed.value).div(100).plus(1)))}</span>.
          </Notice>
        )}

        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-1 text-[13px] font-medium">Tipos de producto donde se puede usar</legend>
          {visibleTypes.length === 0 ? (
            <p className="text-[13px] text-muted">No hay tipos de producto activos. Creá uno en Tipos de productos.</p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {visibleTypes.map((t) => (
                <div key={t.id} className="rounded-lg border border-line px-3 py-2.5">
                  <Checkbox
                    checked={typeIds.includes(t.id)}
                    onChange={(checked) => toggleType(t.id, checked)}
                    label={
                      <span className="inline-flex items-center gap-1.5">
                        <TypeIcon icon={t.icon} className="size-3.5 text-brand" />
                        {t.name}
                      </span>
                    }
                    description={t.active ? undefined : 'Tipo desactivado'}
                  />
                </div>
              ))}
            </div>
          )}
          {formState.errors.productTypeIds?.message && (
            <p role="alert" className="text-[12.5px] text-danger">
              {formState.errors.productTypeIds.message}
            </p>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-2.5">
          <legend className="mb-1 text-[13px] font-medium">Predeterminada para</legend>
          <p className="-mt-1 text-[12.5px] text-muted">
            Se elige sola en la calculadora al empezar. Hay una sola predeterminada por tipo de producto en {GROUP_LABELS[group].plural.toLocaleLowerCase('es')}:
            si marcás esta, la anterior deja de serlo.
          </p>
          {!active ? (
            <p className="text-[13px] text-muted">Una opción inactiva no puede ser predeterminada.</p>
          ) : selectedTypes.length === 0 ? (
            <p className="text-[13px] text-muted">Primero elegí los tipos de producto.</p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {selectedTypes.map((t) => {
                const other = currentDefault(t.id)
                const checked = defaultFor.includes(t.id)
                return (
                  <Checkbox
                    key={t.id}
                    checked={checked}
                    onChange={(c) => toggleDefault(t.id, c)}
                    label={t.name}
                    description={
                      other
                        ? checked
                          ? `Reemplaza a "${other.name}".`
                          : `Hoy es "${other.name}".`
                        : 'Hoy no tiene predeterminada.'
                    }
                  />
                )
              })}
            </div>
          )}
        </fieldset>

        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-line px-3.5 py-3">
              <div>
                <p className="text-[13px] font-medium">Activa</p>
                <p className="text-[12.5px] text-muted">Si la desactivás, deja de ofrecerse en la calculadora.</p>
              </div>
              <Switch checked={field.value} onCheckedChange={field.onChange} label="Opción activa" />
            </div>
          )}
        />
      </form>
    </Dialog>
  )
}
