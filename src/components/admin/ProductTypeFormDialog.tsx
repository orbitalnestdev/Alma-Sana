import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { ChoiceGroup } from '@/components/ui/choice'
import { Dialog } from '@/components/ui/dialog'
import { Button, Field, Input, Select, Switch } from '@/components/ui/primitives'
import { useAction, useAppData, useServices } from '@/hooks/useApp'
import { productTypeFormSchema, type ProductTypeForm } from '@/schemas/forms'
import type { ProductType, ProductTypeIcon } from '@/types'
import { PRODUCT_TYPE_ICONS, TypeIcon } from '@/utils/icons'
import { Notice } from './AdminKit'

const ICONS = Object.keys(PRODUCT_TYPE_ICONS) as ProductTypeIcon[]

export function ProductTypeFormDialog({ type, onClose }: { type: ProductType | null; onClose: () => void }) {
  const data = useAppData()
  const services = useServices()
  const run = useAction()
  const isNew = type === null
  const presentationCount = type ? data.presentations.filter((p) => p.productTypeId === type.id).length : 0
  const modeLocked = presentationCount > 0

  const form = useForm<ProductTypeForm>({
    resolver: zodResolver(productTypeFormSchema),
    mode: 'onTouched',
    defaultValues: type
      ? { name: type.name, description: type.description, mode: type.mode, icon: type.icon, active: type.active, copyFromId: '' }
      : { name: '', description: '', mode: 'weight', icon: 'leaf', active: true, copyFromId: '' },
  })
  const { register, control, formState } = form
  const mode = useWatch({ control, name: 'mode' })
  const copyFromId = useWatch({ control, name: 'copyFromId' })
  const copySource = data.productTypes.find((t) => t.id === copyFromId)

  const onSubmit = form.handleSubmit(async (values) => {
    const ok = await run(
      () =>
        services.catalog.saveProductType({
          id: type?.id,
          name: values.name,
          description: values.description,
          mode: values.mode,
          icon: values.icon,
          active: values.active,
          copyFromId: isNew && values.copyFromId ? values.copyFromId : null,
        }),
      isNew ? `Se creó "${values.name.trim()}".` : 'Cambios guardados.',
    )
    if (ok) onClose()
  })

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? 'Nuevo tipo de producto' : `Editar "${type.name}"`}
      description="Cada tipo tiene sus propias opciones comerciales y presentaciones."
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" type="submit" form="type-form" disabled={formState.isSubmitting}>
            {isNew ? 'Crear tipo' : 'Guardar cambios'}
          </Button>
        </>
      }
    >
      <form id="type-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Field label="Nombre" htmlFor="type-name" error={formState.errors.name?.message}>
          <Input id="type-name" autoComplete="off" placeholder="Ej.: Hierbas sueltas" aria-invalid={formState.errors.name ? true : undefined} {...register('name')} />
        </Field>
        <Field label="Descripción" htmlFor="type-desc" optional error={formState.errors.description?.message}>
          <Input id="type-desc" autoComplete="off" placeholder="Ej.: Hierbas y yuyos que se fraccionan por peso" {...register('description')} />
        </Field>

        <div className="flex flex-col gap-1.5">
          <span id="type-mode-label" className="text-[13px] font-medium">
            ¿Cómo se vende?
          </span>
          <Controller
            control={control}
            name="mode"
            render={({ field }) => (
              <ChoiceGroup
                label="¿Cómo se vende?"
                value={field.value}
                onChange={field.onChange}
                choices={[
                  { value: 'weight', label: 'Por peso', description: 'El costo se carga por kilo (kg).', disabled: modeLocked && type?.mode !== 'weight' },
                  { value: 'unit', label: 'Por unidad', description: 'El costo se carga por unidad.', disabled: modeLocked && type?.mode !== 'unit' },
                ]}
              />
            )}
          />
          {modeLocked ? (
            <p className="text-[12.5px] text-muted">
              No se puede cambiar: este tipo tiene {presentationCount} presentación(es). Eliminalas o pasalas a otro tipo primero.
            </p>
          ) : (
            <p className="text-[12.5px] text-muted">Unidad base: {mode === 'weight' ? 'kilogramo (kg)' : 'unidad'}.</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">Ícono</span>
          <Controller
            control={control}
            name="icon"
            render={({ field }) => (
              <ChoiceGroup
                label="Ícono"
                variant="pill"
                value={field.value}
                onChange={field.onChange}
                choices={ICONS.map((icon) => ({
                  value: icon,
                  label: (
                    <>
                      <TypeIcon icon={icon} className="size-4" />
                      {PRODUCT_TYPE_ICONS[icon].label}
                    </>
                  ),
                }))}
              />
            )}
          />
        </div>

        {isNew && (
          <Field
            label="Copiar opciones y presentaciones de"
            htmlFor="type-copy"
            optional
            hint="Ahorra tiempo: el tipo nuevo queda con las mismas ganancias, descuentos, IVA, fletes y predeterminados."
          >
            <Select id="type-copy" {...register('copyFromId')}>
              <option value="">No copiar nada</option>
              {data.productTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.active ? '' : ' (inactivo)'}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {isNew && copySource && copySource.mode !== mode && (
          <Notice tone="warning">
            {copySource.name} se vende {copySource.mode === 'weight' ? 'por peso' : 'por unidad'}: se copian las opciones, pero no las
            presentaciones.
          </Notice>
        )}

        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-line px-3.5 py-3">
              <div>
                <p className="text-[13px] font-medium">Activo</p>
                <p className="text-[12.5px] text-muted">Los tipos inactivos no aparecen en la calculadora.</p>
              </div>
              <Switch checked={field.value} onCheckedChange={field.onChange} label="Tipo activo" />
            </div>
          )}
        />
      </form>
    </Dialog>
  )
}
