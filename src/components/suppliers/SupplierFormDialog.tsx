import { zodResolver } from '@hookform/resolvers/zod'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { Dialog } from '@/components/ui/dialog'
import { Button, Field, Input, Switch } from '@/components/ui/primitives'
import { useAction, useServices } from '@/hooks/useApp'
import { formatCuit, isValidCuit } from '@/services/supplierService'
import type { Supplier } from '@/types'
import { supplierEditorSchema, supplierToValues, type SupplierEditorValues } from './supplierForm'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  supplier?: Supplier
}

/** Montalo con una key nueva en cada apertura para que arranque con los datos del proveedor. */
export function SupplierFormDialog({ open, onOpenChange, supplier }: Props) {
  const services = useServices()
  const run = useAction()
  const uid = useId()
  const id = (name: string) => `${uid}-${name}`

  const form = useForm<SupplierEditorValues>({
    resolver: zodResolver(supplierEditorSchema),
    defaultValues: supplierToValues(supplier),
    mode: 'onTouched',
  })
  const { register, handleSubmit, formState, watch, setValue } = form
  const { errors, isSubmitting } = formState

  const onSubmit = handleSubmit(async (v) => {
    const ok = await run(
      () => services.suppliers.save({ id: supplier?.id, ...v }),
      supplier ? 'Proveedor actualizado' : 'Proveedor creado',
    )
    if (ok) onOpenChange(false)
  })

  const active = watch('active')
  const cuit = watch('cuit')
  const cuitHint = cuit.trim() && isValidCuit(cuit) ? `Se guarda como ${formatCuit(cuit)}` : 'Con o sin guiones. Lo validamos al guardar.'
  const err = (k: keyof SupplierEditorValues) => (errors[k] ? true : undefined)

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={supplier ? 'Editar proveedor' : 'Nuevo proveedor'}
      description="Solo el nombre es obligatorio. El resto te sirve para contactarlo rápido."
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" form={id('form')} variant="primary" disabled={isSubmitting}>
            {supplier ? 'Guardar cambios' : 'Crear proveedor'}
          </Button>
        </>
      }
    >
      <form id={id('form')} onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" htmlFor={id('name')} error={errors.name?.message}>
          <Input id={id('name')} autoComplete="organization" aria-invalid={err('name')} {...register('name')} />
        </Field>
        <Field label="CUIT" htmlFor={id('cuit')} optional error={errors.cuit?.message} hint={cuitHint}>
          <Input id={id('cuit')} inputMode="numeric" autoComplete="off" placeholder="30-12345678-9" className="tnum" aria-invalid={err('cuit')} {...register('cuit')} />
        </Field>
        <Field label="Persona de contacto" htmlFor={id('contact')} optional error={errors.contactName?.message}>
          <Input id={id('contact')} autoComplete="name" aria-invalid={err('contactName')} {...register('contactName')} />
        </Field>
        <Field label="Teléfono o WhatsApp" htmlFor={id('phone')} optional error={errors.phone?.message} hint="Con código de área, por ejemplo 11 5555-1234.">
          <Input id={id('phone')} type="tel" inputMode="tel" autoComplete="tel" className="tnum" aria-invalid={err('phone')} {...register('phone')} />
        </Field>
        <Field label="Correo" htmlFor={id('email')} optional error={errors.email?.message}>
          <Input id={id('email')} type="email" inputMode="email" autoComplete="email" aria-invalid={err('email')} {...register('email')} />
        </Field>
        <Field label="Dirección" htmlFor={id('address')} optional error={errors.address?.message}>
          <Input id={id('address')} autoComplete="street-address" aria-invalid={err('address')} {...register('address')} />
        </Field>
        <Field label="Notas" htmlFor={id('notes')} optional error={errors.notes?.message} hint="Días de entrega, forma de pago, pedido mínimo…" className="sm:col-span-2">
          <textarea
            id={id('notes')}
            rows={3}
            aria-invalid={err('notes')}
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink shadow-xs transition-colors duration-150 placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none aria-[invalid=true]:border-danger"
            {...register('notes')}
          />
        </Field>
        <div className="flex items-center justify-between gap-4 rounded-lg border border-line px-4 py-3 sm:col-span-2">
          <div>
            <p className="text-[13.5px] font-medium">Proveedor activo</p>
            <p className="text-[12.5px] text-muted">Los inactivos no se ofrecen al cargar productos nuevos.</p>
          </div>
          <Switch checked={active} onCheckedChange={(v) => setValue('active', v, { shouldDirty: true })} label="Proveedor activo" />
        </div>
      </form>
    </Dialog>
  )
}
