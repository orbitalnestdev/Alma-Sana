import { Layers, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MobileStat, RowActions } from '@/components/admin/AdminKit'
import { ProductTypeFormDialog } from '@/components/admin/ProductTypeFormDialog'
import { useConfirm } from '@/components/ui/dialog'
import { Badge, Button, Card, EmptyState, PageHeader, StatusBadge, Tooltip } from '@/components/ui/primitives'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { useAction, useAppData, useServices } from '@/hooks/useApp'
import type { OptionGroup, ProductType } from '@/types'
import { TypeIcon } from '@/utils/icons'

const GROUP_SHORT: Array<{ group: OptionGroup; short: string; label: string; path: string }> = [
  { group: 'discount', short: 'Desc.', label: 'Descuentos', path: '/admin/descuentos' },
  { group: 'tax', short: 'IVA', label: 'Alícuotas de IVA', path: '/admin/impuestos' },
  { group: 'freight', short: 'Flete', label: 'Fletes', path: '/admin/fletes' },
  { group: 'profit', short: 'Gan.', label: 'Ganancias', path: '/admin/ganancias' },
]

export function ProductTypesPage() {
  const data = useAppData()
  const services = useServices()
  const confirm = useConfirm()
  const run = useAction()
  const [editing, setEditing] = useState<{ type: ProductType | null } | null>(null)

  const stats = useMemo(() => {
    const map = new Map<string, { products: number; presentations: number; options: Record<OptionGroup, number> }>()
    for (const t of data.productTypes) {
      map.set(t.id, {
        products: data.products.filter((p) => p.productTypeId === t.id).length,
        presentations: data.presentations.filter((p) => p.productTypeId === t.id).length,
        options: {
          discount: data.options.filter((o) => o.group === 'discount' && o.productTypeIds.includes(t.id)).length,
          tax: data.options.filter((o) => o.group === 'tax' && o.productTypeIds.includes(t.id)).length,
          freight: data.options.filter((o) => o.group === 'freight' && o.productTypeIds.includes(t.id)).length,
          profit: data.options.filter((o) => o.group === 'profit' && o.productTypeIds.includes(t.id)).length,
        },
      })
    }
    return map
  }, [data.productTypes, data.products, data.presentations, data.options])

  const types = [...data.productTypes].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'es'))
  const statsOf = (id: string) => stats.get(id) ?? { products: 0, presentations: 0, options: { discount: 0, tax: 0, freight: 0, profit: 0 } }

  const onToggle = async (t: ProductType) => {
    if (t.active) {
      const ok = await confirm({
        title: `¿Desactivar "${t.name}"?`,
        description: 'Deja de aparecer en la calculadora. Sus productos, opciones y presentaciones se conservan y podés volver a activarlo cuando quieras.',
        confirmLabel: 'Desactivar',
        tone: 'primary',
      })
      if (!ok) return
    }
    await run(() => services.catalog.setProductTypeActive(t.id, !t.active), t.active ? `"${t.name}" quedó inactivo.` : `"${t.name}" está activo.`)
  }

  const onDelete = async (t: ProductType) => {
    const s = statsOf(t.id)
    const ok = await confirm({
      title: `¿Eliminar "${t.name}"?`,
      description: (
        <>
          <p>Se borra para siempre.</p>
          {s.presentations > 0 && <p className="mt-1">También se eliminan sus {s.presentations} presentación(es).</p>}
          <p className="mt-1">Las opciones comerciales se conservan, pero dejan de estar asociadas a este tipo.</p>
          {s.products > 0 && (
            <p className="mt-2 font-medium text-ink">
              Tiene {s.products} producto(s): no se va a poder eliminar. Te conviene desactivarlo.
            </p>
          )}
        </>
      ),
      confirmLabel: 'Eliminar',
    })
    if (!ok) return
    await run(() => services.catalog.deleteProductType(t.id), `Se eliminó "${t.name}".`)
  }

  return (
    <div>
      <PageHeader
        title="Tipos de productos"
        description="Agrupan productos que se venden igual: por peso (el costo es por kilo) o por unidad. Cada tipo tiene sus propias opciones comerciales y presentaciones."
        actions={
          <Button variant="primary" onClick={() => setEditing({ type: null })}>
            <Plus /> Nuevo tipo
          </Button>
        }
      />

      <Card>
        {types.length === 0 ? (
          <EmptyState
            icon={<Layers />}
            title="Todavía no hay tipos de producto"
            description="Creá el primero para empezar a calcular precios."
            action={
              <Button variant="primary" size="sm" onClick={() => setEditing({ type: null })}>
                <Plus /> Nuevo tipo
              </Button>
            }
          />
        ) : (
          <>
            <Table className="hidden lg:block">
              <thead>
                <tr>
                  <Th>Tipo</Th>
                  <Th>Se vende</Th>
                  <Th className="text-right">Productos</Th>
                  <Th>Opciones asociadas</Th>
                  <Th className="text-right">Presentaciones</Th>
                  <Th>Estado</Th>
                  <Th>
                    <span className="sr-only">Acciones</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {types.map((t) => {
                  const s = statsOf(t.id)
                  return (
                    <Tr key={t.id}>
                      <Td className="min-w-64">
                        <TypeName type={t} />
                      </Td>
                      <Td className="whitespace-nowrap">
                        <ModeLabel type={t} />
                      </Td>
                      <Td className="tnum text-right">{s.products}</Td>
                      <Td>
                        <OptionCounts counts={s.options} />
                      </Td>
                      <Td className="tnum text-right">{s.presentations}</Td>
                      <Td>
                        <StatusBadge active={t.active} />
                      </Td>
                      <Td className="py-2">
                        <RowActions
                          name={t.name}
                          active={t.active}
                          onEdit={() => setEditing({ type: t })}
                          onToggle={() => void onToggle(t)}
                          onDelete={() => void onDelete(t)}
                        />
                      </Td>
                    </Tr>
                  )
                })}
              </tbody>
            </Table>

            <ul className="divide-y divide-line lg:hidden">
              {types.map((t) => {
                const s = statsOf(t.id)
                return (
                  <li key={t.id} className="px-4 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <TypeName type={t} />
                      <StatusBadge active={t.active} />
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-3">
                      <MobileStat label="Se vende">
                        <ModeLabel type={t} />
                      </MobileStat>
                      <MobileStat label="Productos">
                        <span className="tnum">{s.products}</span>
                      </MobileStat>
                      <MobileStat label="Presentac.">
                        <span className="tnum">{s.presentations}</span>
                      </MobileStat>
                    </dl>
                    <div className="mt-3">
                      <OptionCounts counts={s.options} />
                    </div>
                    <RowActions
                      className="mt-2 -mr-2"
                      name={t.name}
                      active={t.active}
                      onEdit={() => setEditing({ type: t })}
                      onToggle={() => void onToggle(t)}
                      onDelete={() => void onDelete(t)}
                    />
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Card>

      <p className="mt-3 text-[12.5px] text-muted">
        Las presentaciones de cada tipo se administran en <Link to="/admin/presentaciones" className="font-medium text-brand-dark underline underline-offset-2">Presentaciones</Link>.
      </p>

      {editing && <ProductTypeFormDialog type={editing.type} onClose={() => setEditing(null)} />}
    </div>
  )
}

function TypeName({ type }: { type: ProductType }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand [&_svg]:size-[18px]">
        <TypeIcon icon={type.icon} />
      </span>
      <div className="min-w-0">
        <p className="font-medium">{type.name}</p>
        {type.description && <p className="mt-0.5 text-[12.5px] text-muted">{type.description}</p>}
      </div>
    </div>
  )
}

function ModeLabel({ type }: { type: ProductType }) {
  return (
    <span>
      {type.mode === 'weight' ? 'Por peso' : 'Por unidad'} <span className="text-muted">· {type.baseUnit}</span>
    </span>
  )
}

function OptionCounts({ counts }: { counts: Record<OptionGroup, number> }) {
  return (
    <div className="flex flex-wrap gap-1">
      {GROUP_SHORT.map((g) => (
        <Tooltip key={g.group} content={`${g.label}: ${counts[g.group]}`}>
          <Link to={g.path} className="inline-flex items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-brand max-lg:min-h-11 max-lg:min-w-11" aria-label={`${g.label}: ${counts[g.group]}`}>
            <Badge tone={counts[g.group] === 0 && g.group === 'profit' ? 'amber' : 'neutral'}>
              {g.short} <span className="tnum font-semibold">{counts[g.group]}</span>
            </Badge>
          </Link>
        </Tooltip>
      ))}
    </div>
  )
}
