import { Package, Plus } from 'lucide-react'
import { useState } from 'react'
import { RowActions } from '@/components/admin/AdminKit'
import { PresentationFormDialog } from '@/components/admin/PresentationFormDialog'
import { EXAMPLE_BASE_PRICE, examplePresentationPrice, UNIT_SHORT } from '@/components/admin/presentationExample'
import { useConfirm } from '@/components/ui/dialog'
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, StatusBadge } from '@/components/ui/primitives'
import { Dec, formatNumber } from '@/domain/pricing/money'
import { useAction, useAppData, useFormat, useServices } from '@/hooks/useApp'
import type { Presentation, ProductType } from '@/types'
import { TypeIcon } from '@/utils/icons'

const grams = (p: Presentation) => (p.unit === 'kg' ? new Dec(p.quantity).times(1000) : new Dec(p.quantity))

export function PresentationsPage() {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const confirm = useConfirm()
  const run = useAction()
  const [editing, setEditing] = useState<{ presentation: Presentation | null; typeId: string } | null>(null)

  const types = [...data.productTypes].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'es'))
  const firstActive = types.find((t) => t.active)?.id ?? types[0]?.id ?? ''

  const onToggle = async (p: Presentation) => {
    await run(() => services.catalog.setPresentationActive(p.id, !p.active), p.active ? `"${p.name}" quedó inactiva.` : `"${p.name}" está activa.`)
  }

  const onDelete = async (p: Presentation) => {
    const ok = await confirm({
      title: `¿Eliminar "${p.name}"?`,
      description: 'Deja de mostrarse en la calculadora. Los cálculos ya guardados en el historial no cambian.',
      confirmLabel: 'Eliminar',
    })
    if (!ok) return
    await run(() => services.catalog.deletePresentation(p.id), `Se eliminó "${p.name}".`)
  }

  return (
    <div>
      <PageHeader
        title="Presentaciones"
        description="Los tamaños en que vendés cada tipo de producto (por ejemplo 100 g, 250 g o un pack). La calculadora muestra el precio de cada una a partir del precio por kilo o por unidad."
        actions={
          types.length > 0 && (
            <Button variant="primary" onClick={() => setEditing({ presentation: null, typeId: firstActive })}>
              <Plus /> Nueva presentación
            </Button>
          )
        }
      />

      {types.length === 0 ? (
        <Card>
          <EmptyState icon={<Package />} title="No hay tipos de producto" description="Creá un tipo de producto antes de cargar sus presentaciones." />
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {types.map((t) => (
            <TypeSection
              key={t.id}
              type={t}
              presentations={data.presentations.filter((p) => p.productTypeId === t.id).sort((a, b) => grams(a).comparedTo(grams(b)))}
              isDefault={(id) => data.settings.defaultPresentationId === id}
              money={format.money}
              onAdd={() => setEditing({ presentation: null, typeId: t.id })}
              onEdit={(p) => setEditing({ presentation: p, typeId: t.id })}
              onToggle={(p) => void onToggle(p)}
              onDelete={(p) => void onDelete(p)}
            />
          ))}
        </div>
      )}

      {editing && <PresentationFormDialog presentation={editing.presentation} initialTypeId={editing.typeId} onClose={() => setEditing(null)} />}
    </div>
  )
}

function TypeSection({
  type,
  presentations,
  isDefault,
  money,
  onAdd,
  onEdit,
  onToggle,
  onDelete,
}: {
  type: ProductType
  presentations: Presentation[]
  isDefault: (id: string) => boolean
  money: (v: Dec | number) => string
  onAdd: () => void
  onEdit: (p: Presentation) => void
  onToggle: (p: Presentation) => void
  onDelete: (p: Presentation) => void
}) {
  const per = type.mode === 'weight' ? 'el kilo' : 'la unidad'
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <TypeIcon icon={type.icon} className="size-4 text-brand" />
            {type.name}
            {!type.active && <Badge tone="neutral">Tipo inactivo</Badge>}
          </span>
        }
        description={`${type.mode === 'weight' ? 'Por peso' : 'Por unidad'} · ejemplo con ${money(EXAMPLE_BASE_PRICE)} ${per}`}
        action={
          <Button size="sm" onClick={onAdd} aria-label={`Agregar presentación a ${type.name}`}>
            <Plus /> Agregar
          </Button>
        }
      />
      {presentations.length === 0 ? (
        <p className="px-5 py-4 text-[13px] text-muted">Sin presentaciones. La calculadora muestra solo el precio {type.mode === 'weight' ? 'por kilo' : 'por unidad'}.</p>
      ) : (
        <ul className="divide-y divide-line">
          {presentations.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-5 py-2.5 sm:flex-nowrap">
              <div className="min-w-0 flex-1 basis-40">
                <p className={p.active ? 'font-medium' : 'font-medium text-muted'}>
                  {p.name}
                  {isDefault(p.id) && (
                    <Badge tone="green" className="ml-2 align-middle">
                      Predeterminada
                    </Badge>
                  )}
                </p>
                <p className="tnum text-[12.5px] text-muted">
                  {formatNumber(p.quantity, new Dec(p.quantity).decimalPlaces())} {UNIT_SHORT[p.unit]}
                </p>
              </div>
              <div className="text-right">
                <p className="tnum font-semibold">{money(examplePresentationPrice(p.quantity, p.unit))}</p>
                <p className="text-[11.5px] text-muted">ejemplo</p>
              </div>
              <div className="w-24">
                <StatusBadge active={p.active} />
              </div>
              <RowActions
                className="-mr-2 ml-auto"
                name={p.name}
                active={p.active}
                onEdit={() => onEdit(p)}
                onToggle={() => onToggle(p)}
                onDelete={() => onDelete(p)}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
