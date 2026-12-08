import { Percent, Plus, SearchX } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { FilterBar, MobileStat, Notice, PricingOrder, RowActions } from '@/components/admin/AdminKit'
import { OptionFormDialog } from '@/components/admin/OptionFormDialog'
import { useConfirm } from '@/components/ui/dialog'
import { Badge, Button, Card, EmptyState, PageHeader, SearchInput, Select, StatusBadge } from '@/components/ui/primitives'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { Dec, formatPercent } from '@/domain/pricing/money'
import { GROUP_LABELS } from '@/domain/pricing/options'
import { optionIdsOf } from '@/domain/products/pricing'
import { errorMessage, useAction, useAppData, useServices } from '@/hooks/useApp'
import { ServiceError } from '@/services'
import type { CommercialOption, OptionGroup, ProductType } from '@/types'

const DESCRIPTIONS: Record<OptionGroup, ReactNode> = {
  discount: (
    <>
      La rebaja que te hace el proveedor. Es lo <strong className="font-medium text-ink">primero</strong> que se aplica: se descuenta del
      precio de costo antes que todo lo demás.
    </>
  ),
  tax: (
    <>
      Las alícuotas de IVA que se suman cuando el costo no lo trae incluido. Se calculan sobre el{' '}
      <strong className="font-medium text-ink">costo ya con descuento</strong>.
    </>
  ),
  freight: (
    <>
      Lo que cuesta traer la mercadería, como porcentaje. Se suma sobre el <strong className="font-medium text-ink">costo con IVA</strong>.
    </>
  ),
  profit: (
    <>
      Lo que ganás en cada venta. Es un <strong className="font-medium text-ink">recargo sobre el costo acumulado</strong> (con descuento,
      IVA y flete), no un margen sobre el precio: 100% de ganancia duplica el costo.
    </>
  ),
}

type StatusFilter = 'all' | 'active' | 'inactive'

export function OptionsPage({ group }: { group: OptionGroup }) {
  const data = useAppData()
  const services = useServices()
  const confirm = useConfirm()
  const run = useAction()
  const labels = GROUP_LABELS[group]

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [editing, setEditing] = useState<{ option: CommercialOption | null } | null>(null)

  const typesById = useMemo(() => new Map(data.productTypes.map((t) => [t.id, t])), [data.productTypes])
  const usage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of data.products) for (const id of optionIdsOf(p)) counts.set(id, (counts.get(id) ?? 0) + 1)
    return counts
  }, [data.products])

  const all = useMemo(
    () =>
      data.options
        .filter((o) => o.group === group)
        .sort((a, b) => new Dec(a.percent).comparedTo(new Dec(b.percent)) || a.name.localeCompare(b.name, 'es')),
    [data.options, group],
  )
  const q = query.trim().toLocaleLowerCase('es')
  const rows = all.filter(
    (o) =>
      (!q || o.name.toLocaleLowerCase('es').includes(q) || formatPercent(o.percent).includes(q)) &&
      (!typeFilter || o.productTypeIds.includes(typeFilter)) &&
      (status === 'all' || (status === 'active' ? o.active : !o.active)),
  )
  const filtering = q !== '' || typeFilter !== '' || status !== 'all'

  const typesOf = (ids: string[]) => ids.map((id) => typesById.get(id)).filter((t): t is ProductType => t !== undefined)

  const onToggle = async (o: CommercialOption) => {
    const used = usage.get(o.id) ?? 0
    if (o.active) {
      const ok = await confirm({
        title: `¿Desactivar "${o.name}"?`,
        description: (
          <>
            Deja de ofrecerse en la calculadora{o.defaultFor.length > 0 && ' y pierde su lugar como predeterminada'}.
            {used > 0 && (
              <>
                {' '}
                <strong className="font-medium text-ink">{used} producto(s)</strong> la usan: van a quedar marcados para revisar su precio.
              </>
            )}
          </>
        ),
        confirmLabel: 'Desactivar',
        tone: used > 0 ? 'danger' : 'primary',
      })
      if (!ok) return
    }
    await run(() => services.catalog.setOptionActive(o.id, !o.active), o.active ? `"${o.name}" quedó inactiva.` : `"${o.name}" está activa.`)
  }

  const offerDeactivate = async (o: CommercialOption, message: string) => {
    if (!o.active) {
      await confirm({ title: `No se puede eliminar "${o.name}"`, description: message, confirmLabel: 'Entendido', tone: 'primary' })
      return
    }
    const ok = await confirm({
      title: `No se puede eliminar "${o.name}"`,
      description: (
        <>
          <p>{message}</p>
          <p className="mt-2">¿Querés desactivarla ahora? Los productos conservan su configuración.</p>
        </>
      ),
      confirmLabel: 'Desactivar',
      tone: 'primary',
    })
    if (ok) await run(() => services.catalog.setOptionActive(o.id, false), `"${o.name}" quedó inactiva.`)
  }

  const onDelete = async (o: CommercialOption) => {
    const used = usage.get(o.id) ?? 0
    if (used > 0) {
      await offerDeactivate(
        o,
        `Está asignada a ${used} producto(s). Para no cambiarles el precio, conviene desactivarla en lugar de eliminarla.`,
      )
      return
    }
    const ok = await confirm({
      title: `¿Eliminar "${o.name}"?`,
      description: 'Se borra para siempre. Los cálculos ya guardados en el historial no cambian.',
      confirmLabel: 'Eliminar',
    })
    if (!ok) return
    try {
      await services.catalog.deleteOption(o.id)
      toast.success(`Se eliminó "${o.name}".`)
    } catch (error) {
      if (error instanceof ServiceError && error.code === 'IN_USE') await offerDeactivate(o, error.message)
      else toast.error(errorMessage(error))
    }
  }

  const activeTypes = data.productTypes.filter((t) => t.active)

  return (
    <div>
      <PageHeader
        title={labels.plural}
        description={DESCRIPTIONS[group]}
        actions={
          <Button variant="primary" onClick={() => setEditing({ option: null })}>
            <Plus /> Nueva opción
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3">
        <PricingOrder current={group} />
        {group === 'tax' && (
          <Notice>
            "IVA incluido" y "No lleva IVA" no son alícuotas: se eligen en la calculadora según cómo te factura el proveedor. Acá solo van los
            porcentajes que se suman (por ejemplo 21% o 10,5%).
          </Notice>
        )}
      </div>

      <Card>
        <FilterBar>
          <SearchInput
            className="sm:max-w-xs sm:flex-1"
            placeholder="Buscar por nombre o porcentaje"
            aria-label={`Buscar en ${labels.plural.toLocaleLowerCase('es')}`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select aria-label="Filtrar por tipo de producto" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="sm:w-48">
              <option value="">Todos los tipos</option>
              {data.productTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.active ? '' : ' (inactivo)'}
                </option>
              ))}
            </Select>
            <Select aria-label="Filtrar por estado" value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)} className="sm:w-44">
              <option value="all">Estado: todas</option>
              <option value="active">Activas</option>
              <option value="inactive">Inactivas</option>
            </Select>
          </div>
          <p className="tnum text-[12.5px] text-muted sm:ml-auto" aria-live="polite">
            {rows.length} de {all.length}
          </p>
        </FilterBar>

        {rows.length === 0 ? (
          filtering ? (
            <EmptyState
              icon={<SearchX />}
              title="No hay opciones con esos filtros"
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setQuery('')
                    setTypeFilter('')
                    setStatus('all')
                  }}
                >
                  Limpiar filtros
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<Percent />}
              title={`Todavía no hay opciones de ${labels.singular}`}
              description="Creá la primera para poder elegirla en la calculadora."
              action={
                <Button variant="primary" size="sm" onClick={() => setEditing({ option: null })}>
                  <Plus /> Nueva opción
                </Button>
              }
            />
          )
        ) : (
          <>
            <Table className="hidden md:block">
              <thead>
                <tr>
                  <Th>Nombre</Th>
                  <Th className="text-right">Porcentaje</Th>
                  <Th>Tipos de producto</Th>
                  <Th>Predeterminada en</Th>
                  <Th className="text-right">Productos</Th>
                  <Th>Estado</Th>
                  <Th>
                    <span className="sr-only">Acciones</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <Tr key={o.id} className={o.active ? undefined : 'text-muted'}>
                    <Td className="font-medium">{o.name}</Td>
                    <Td className="tnum text-right font-semibold whitespace-nowrap">{formatPercent(o.percent)}</Td>
                    <Td>
                      <TypeBadges types={typesOf(o.productTypeIds)} />
                    </Td>
                    <Td>
                      <DefaultBadges types={typesOf(o.defaultFor)} />
                    </Td>
                    <Td className="tnum text-right">{usage.get(o.id) ?? 0}</Td>
                    <Td>
                      <StatusBadge active={o.active} />
                    </Td>
                    <Td className="py-2">
                      <RowActions
                        name={o.name}
                        active={o.active}
                        onEdit={() => setEditing({ option: o })}
                        onToggle={() => void onToggle(o)}
                        onDelete={() => void onDelete(o)}
                      />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>

            <ul className="divide-y divide-line md:hidden">
              {rows.map((o) => (
                <li key={o.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{o.name}</p>
                      <p className="tnum mt-0.5 text-[20px] leading-tight font-semibold">{formatPercent(o.percent)}</p>
                    </div>
                    <StatusBadge active={o.active} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3">
                    <MobileStat label="Tipos">
                      <TypeBadges types={typesOf(o.productTypeIds)} />
                    </MobileStat>
                    <MobileStat label="Predeterminada en">
                      <DefaultBadges types={typesOf(o.defaultFor)} />
                    </MobileStat>
                    <MobileStat label="Productos">
                      <span className="tnum">{usage.get(o.id) ?? 0}</span>
                    </MobileStat>
                  </dl>
                  <RowActions
                    className="mt-2 -mr-2"
                    name={o.name}
                    active={o.active}
                    onEdit={() => setEditing({ option: o })}
                    onToggle={() => void onToggle(o)}
                    onDelete={() => void onDelete(o)}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      {activeTypes.length > 0 && (
        <p className="mt-3 text-[12.5px] text-muted">
          Las opciones inactivas no aparecen en la calculadora, pero los productos que ya las tenían las conservan hasta que las cambies.
        </p>
      )}

      {editing && <OptionFormDialog group={group} option={editing.option} onClose={() => setEditing(null)} />}
    </div>
  )
}

function TypeBadges({ types }: { types: ProductType[] }) {
  if (types.length === 0) return <span className="text-muted">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {types.map((t) => (
        <Badge key={t.id} tone="neutral">
          {t.name}
        </Badge>
      ))}
    </div>
  )
}

function DefaultBadges({ types }: { types: ProductType[] }) {
  if (types.length === 0) return <span className="text-muted">—</span>
  return (
    <div className="flex flex-wrap gap-1">
      {types.map((t) => (
        <Badge key={t.id} tone="green">
          {t.name}
        </Badge>
      ))}
    </div>
  )
}
