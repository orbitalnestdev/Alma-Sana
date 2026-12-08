import { ChevronRight, Pencil, Power, PowerOff, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, cn, Tooltip } from '@/components/ui/primitives'
import type { OptionGroup } from '@/types'

/** Acciones de una fila: editar, activar/desactivar y eliminar, con nombre accesible. */
export function RowActions({
  name,
  active,
  onEdit,
  onToggle,
  onDelete,
  className,
}: {
  name: string
  active: boolean
  onEdit: () => void
  onToggle: () => void
  onDelete: () => void
  className?: string
}) {
  const toggleLabel = active ? `Desactivar ${name}` : `Activar ${name}`
  return (
    <div className={cn('flex items-center justify-end gap-0.5', className)}>
      <Tooltip content="Editar">
        <Button variant="ghost" size="icon-sm" aria-label={`Editar ${name}`} onClick={onEdit}>
          <Pencil />
        </Button>
      </Tooltip>
      <Tooltip content={active ? 'Desactivar' : 'Activar'}>
        <Button variant="ghost" size="icon-sm" aria-label={toggleLabel} onClick={onToggle}>
          {active ? <PowerOff /> : <Power />}
        </Button>
      </Tooltip>
      <Tooltip content="Eliminar">
        <Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${name}`} onClick={onDelete} className="text-danger hover:bg-red-50">
          <Trash2 />
        </Button>
      </Tooltip>
    </div>
  )
}

const ORDER: Array<{ group: OptionGroup; label: string; base: string }> = [
  { group: 'discount', label: 'Descuento', base: 'sobre el costo' },
  { group: 'tax', label: 'IVA', base: 'sobre el costo con descuento' },
  { group: 'freight', label: 'Flete', base: 'sobre el costo con IVA' },
  { group: 'profit', label: 'Ganancia', base: 'recargo sobre el costo acumulado' },
]

/** Muestra en qué paso del cálculo entra cada grupo, destacando el actual. */
export function PricingOrder({ current }: { current: OptionGroup }) {
  return (
    <ol aria-label="Orden en que se aplica cada paso del precio" className="flex flex-wrap items-stretch gap-1.5">
      {ORDER.map((step, i) => {
        const isCurrent = step.group === current
        return (
          <li key={step.group} className="flex items-center gap-1.5">
            <div
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'rounded-lg border px-2.5 py-1.5',
                isCurrent ? 'border-brand bg-brand-soft text-brand-dark ring-1 ring-brand' : 'border-line bg-surface text-muted',
              )}
            >
              <span className="block text-[12.5px] font-semibold">
                <span className="tnum mr-1 opacity-70">{i + 1}.</span>
                {step.label}
              </span>
              <span className="block text-[11.5px] leading-tight">{step.base}</span>
            </div>
            {i < ORDER.length - 1 && <ChevronRight className="size-3.5 shrink-0 text-slate-400" aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}

/** Barra de búsqueda y filtros sobre una tabla. */
export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center">{children}</div>
}

/** Aviso dentro de un formulario o tarjeta. */
export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'warning'; children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'rounded-lg px-3.5 py-2.5 text-[13px] ring-1 ring-inset',
        tone === 'warning' ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-brand-soft/60 text-brand-dark ring-brand/15',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Dato con etiqueta en las tarjetas de celular. */
export function MobileStat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11.5px] font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-0.5 text-[13px]">{children}</dd>
    </div>
  )
}
