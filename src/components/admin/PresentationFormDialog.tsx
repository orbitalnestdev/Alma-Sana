import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Dialog } from '@/components/ui/dialog'
import { Button, Field, Input, Select, Switch } from '@/components/ui/primitives'
import { parsePercentInput, toInputDecimal } from '@/domain/pricing/money'
import { useAction, useAppData, useFormat, useServices } from '@/hooks/useApp'
import { presentationFormSchema, type PresentationForm } from '@/schemas/forms'
import type { Presentation, PresentationUnit, SaleMode } from '@/types'
import { Notice } from './AdminKit'
import { examplePresentationPrice, EXAMPLE_BASE_PRICE, UNIT_LABELS } from './presentationExample'

const unitsFor = (mode: SaleMode | undefined): PresentationUnit[] => (mode === 'unit' ? ['unidad'] : ['g', 'kg'])

export function PresentationFormDialog({
  presentation,
  initialTypeId,
  onClose,
}: {
  presentation: Presentation | null
  initialTypeId: string
  onClose: () => void
}) {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const run = useAction()
  const isNew = presentation === null
  const types = data.productTypes.filter((t) => t.active || t.id === presentation?.productTypeId || t.id === initialTypeId)
  const startType = data.productTypes.find((t) => t.id === (presentation?.productTypeId ?? initialTypeId))

  const form = useForm<PresentationForm>({
    resolver: zodResolver(presentationFormSchema),
    mode: 'onTouched',
    defaultValues: presentation
      ? {
          name: presentation.name,
          quantity: toInputDecimal(presentation.quantity),
          unit: presentation.unit,
          productTypeId: presentation.productTypeId,
          active: presentation.active,
        }
      : { name: '', quantity: '', unit: unitsFor(startType?.mode)[0] ?? 'g', productTypeId: startType?.id ?? '', active: true },
  })
  const { register, control, setValue, formState } = form
  const typeId = useWatch({ control, name: 'productTypeId' })
  const unit = useWatch({ control, name: 'unit' })
  const quantityText = useWatch({ control, name: 'quantity' })
  const type = data.productTypes.find((t) => t.id === typeId)
  const units = unitsFor(type?.mode)
  const qty = quantityText.trim() ? parsePercentInput(quantityText) : null
  const example = qty?.ok && Number(qty.value) > 0 && units.includes(unit) ? examplePresentationPrice(qty.value, unit) : null

  const typeField = register('productTypeId')

  const onSubmit = form.handleSubmit(async (values) => {
    const ok = await run(
      () =>
        services.catalog.savePresentation({
          id: presentation?.id,
          name: values.name,
          quantity: values.quantity,
          unit: values.unit,
          productTypeId: values.productTypeId,
          active: values.active,
        }),
      isNew ? `Se creó "${values.name.trim()}".` : 'Cambios guardados.',
    )
    if (ok) onClose()
  })

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? 'Nueva presentación' : `Editar "${presentation.name}"`}
      description="La calculadora muestra el precio de cada presentación activa del tipo elegido."
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form="presentation-form" disabled={formState.isSubmitting}>
            {isNew ? 'Crear presentación' : 'Guardar cambios'}
          </Button>
        </>
      }
    >
      <form id="presentation-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Field label="Tipo de producto" htmlFor="pres-type" error={formState.errors.productTypeId?.message}>
          <Select
            id="pres-type"
            aria-invalid={formState.errors.productTypeId ? true : undefined}
            {...typeField}
            onChange={(e) => {
              void typeField.onChange(e)
              const next = data.productTypes.find((t) => t.id === e.target.value)
              const valid = unitsFor(next?.mode)
              if (!valid.includes(unit)) setValue('unit', valid[0] ?? 'g', { shouldDirty: true })
            }}
          >
            <option value="">Elegí un tipo</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.mode === 'weight' ? 'por peso' : 'por unidad'}
                {t.active ? '' : ' (inactivo)'}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Nombre" htmlFor="pres-name" error={formState.errors.name?.message} hint="Cómo aparece en la calculadora.">
          <Input
            id="pres-name"
            autoComplete="off"
            placeholder={type?.mode === 'unit' ? 'Ej.: Pack x 6' : 'Ej.: 250 g'}
            aria-invalid={formState.errors.name ? true : undefined}
            {...register('name')}
          />
        </Field>

        <div className="grid grid-cols-[minmax(0,1fr)_140px] gap-3">
          <Field label="Cantidad" htmlFor="pres-qty" error={formState.errors.quantity?.message}>
            <Input
              id="pres-qty"
              inputMode="decimal"
              autoComplete="off"
              placeholder={type?.mode === 'unit' ? '6' : '250'}
              className="tnum"
              aria-invalid={formState.errors.quantity ? true : undefined}
              {...register('quantity')}
            />
          </Field>
          <Field label="Unidad" htmlFor="pres-unit">
            <Select id="pres-unit" {...register('unit')}>
              {units.map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Notice>
          {example ? (
            <>
              Ejemplo: si el precio {type?.mode === 'unit' ? 'por unidad' : 'por kilo'} es{' '}
              <span className="tnum font-medium">{format.money(EXAMPLE_BASE_PRICE)}</span>, esta presentación sale{' '}
              <span className="tnum font-semibold">{format.money(example)}</span>.
            </>
          ) : (
            <>Cargá la cantidad para ver un ejemplo de precio sobre {format.money(EXAMPLE_BASE_PRICE)} {type?.mode === 'unit' ? 'por unidad' : 'el kilo'}.</>
          )}
        </Notice>

        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-line px-3.5 py-3">
              <div>
                <p className="text-[13px] font-medium">Activa</p>
                <p className="text-[12.5px] text-muted">Las inactivas no se muestran en la calculadora.</p>
              </div>
              <Switch checked={field.value} onCheckedChange={field.onChange} label="Presentación activa" />
            </div>
          )}
        />
      </form>
    </Dialog>
  )
}
