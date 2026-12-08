import { List, Mail, MessageCircle, Pencil, Phone, Plus, Power, PowerOff, SearchX, Trash2, TrendingUp, Truck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RowMenu, type RowMenuItem } from '@/components/products/RowMenu'
import { normalizeText } from '@/components/products/productForm'
import { CostUpdateDialog } from '@/components/suppliers/CostUpdateDialog'
import { SupplierFormDialog } from '@/components/suppliers/SupplierFormDialog'
import { useConfirm } from '@/components/ui/dialog'
import { Button, Card, cn, EmptyState, PageHeader, SearchInput, Select, StatusBadge, Tooltip } from '@/components/ui/primitives'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { useAction, useAppData, useServices } from '@/hooks/useApp'
import { cuitDigits, formatCuit, whatsappNumber } from '@/services/supplierService'
import type { Supplier } from '@/types'

type StatusFilter = 'all' | 'active' | 'inactive'

export function SuppliersPage() {
  const data = useAppData()
  const services = useServices()
  const run = useAction()
  const confirm = useConfirm()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [editor, setEditor] = useState<{ open: boolean; supplier?: Supplier; key: number }>({ open: false, key: 0 })
  const [costs, setCosts] = useState<{ open: boolean; supplierId?: string; key: number }>({ open: false, key: 0 })
  // Cada apertura monta el diálogo de nuevo (key) para que arranque con datos frescos.
  const openEditor = (supplier?: Supplier) => setEditor((e) => ({ open: true, supplier, key: e.key + 1 }))
  const openCosts = (supplierId?: string) => setCosts((c) => ({ open: true, supplierId, key: c.key + 1 }))

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of data.products) if (p.supplierId) m.set(p.supplierId, (m.get(p.supplierId) ?? 0) + 1)
    return m
  }, [data.products])
  const countOf = (s: Supplier) => counts.get(s.id) ?? 0

  const sorted = useMemo(() => data.suppliers.slice().sort((a, b) => a.name.localeCompare(b.name, 'es')), [data.suppliers])
  const filtered = useMemo(() => {
    const q = normalizeText(query.trim())
    const qDigits = query.replace(/\D/g, '')
    return sorted.filter((s) => {
      if (statusFilter === 'active' && !s.active) return false
      if (statusFilter === 'inactive' && s.active) return false
      if (!q) return true
      if (normalizeText(`${s.name} ${s.contactName} ${s.cuit}`).includes(q)) return true
      return qDigits.length >= 3 && cuitDigits(s.cuit).includes(qDigits)
    })
  }, [sorted, query, statusFilter])

  const anyWithProducts = data.suppliers.some((s) => countOf(s) > 0)
  const filtersActive = query.trim() !== '' || statusFilter !== 'all'
  const clearFilters = () => {
    setQuery('')
    setStatusFilter('all')
  }

  const remove = async (s: Supplier) => {
    const n = countOf(s)
    if (n > 0) {
      // El servicio también lo impide; avisamos antes y ofrecemos la alternativa.
      const deactivate = await confirm({
        title: `No se puede eliminar "${s.name}"`,
        description: `${n === 1 ? '1 producto tiene' : `${n} productos tienen`} este proveedor. Desactivalo en lugar de eliminarlo para conservar el dato: deja de ofrecerse al cargar productos nuevos.`,
        confirmLabel: s.active ? 'Desactivar proveedor' : 'Entendido',
        tone: 'primary',
      })
      if (deactivate && s.active) await run(() => services.suppliers.setActive(s.id, false), `"${s.name}" desactivado`)
      return
    }
    const ok = await confirm({
      title: `¿Eliminar "${s.name}"?`,
      description: 'No tiene productos asignados. Se borran sus datos de contacto.',
      confirmLabel: 'Eliminar proveedor',
    })
    if (ok) await run(() => services.suppliers.remove(s.id), 'Proveedor eliminado')
  }

  const actionsFor = (s: Supplier): RowMenuItem[] => [
    { label: 'Editar', icon: <Pencil />, onSelect: () => openEditor(s) },
    { label: 'Ver productos', icon: <List />, onSelect: () => navigate(`/productos?proveedor=${encodeURIComponent(s.id)}`) },
    { label: 'Actualizar costos por lista', icon: <TrendingUp />, disabled: countOf(s) === 0, onSelect: () => openCosts(s.id) },
    s.active
      ? { label: 'Desactivar', icon: <PowerOff />, onSelect: () => void run(() => services.suppliers.setActive(s.id, false), `"${s.name}" desactivado`) }
      : { label: 'Activar', icon: <Power />, onSelect: () => void run(() => services.suppliers.setActive(s.id, true), `"${s.name}" activado`) },
    { label: 'Eliminar', icon: <Trash2 />, tone: 'danger', onSelect: () => void remove(s) },
  ]

  const openNew = () => openEditor()
  const productsLabel = (n: number) => (n === 1 ? '1 producto' : `${n} productos`)

  return (
    <div>
      <PageHeader
        title="Proveedores"
        description="A quién le comprás cada producto. Cuando llega una lista con aumento, actualizá todos sus costos de una vez."
        actions={
          data.suppliers.length > 0 && (
            <>
              <Button onClick={() => openCosts()} disabled={!anyWithProducts}>
                <TrendingUp /> Actualizar costos por lista
              </Button>
              <Button variant="primary" onClick={openNew}>
                <Plus /> Nuevo proveedor
              </Button>
            </>
          )
        }
      />

      {data.suppliers.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Truck />}
            title="Todavía no cargaste proveedores"
            description="Cargá a quién le comprás. Después asignalo a sus productos y, cuando te mande una lista nueva, actualizás todos los costos en un paso."
            action={
              <Button variant="primary" onClick={openNew}>
                <Plus /> Crear el primer proveedor
              </Button>
            }
          />
        </Card>
      ) : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
            <SearchInput
              className="flex-1"
              placeholder="Buscar por nombre, CUIT o contacto"
              aria-label="Buscar proveedores"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select aria-label="Filtrar por estado" className="sm:w-48" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}>
              <option value="all">Activos e inactivos</option>
              <option value="active">Solo activos</option>
              <option value="inactive">Solo inactivos</option>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title="No hay proveedores con estos filtros"
              description="Probá con otra búsqueda o limpiá los filtros."
              action={filtersActive && <Button onClick={clearFilters}>Limpiar filtros</Button>}
            />
          ) : (
            <>
              <Table className="hidden lg:block">
                <thead>
                  <tr>
                    <Th>Proveedor</Th>
                    <Th>Contacto</Th>
                    <Th>Teléfono</Th>
                    <Th>Correo</Th>
                    <Th className="text-right">Productos</Th>
                    <Th>Estado</Th>
                    <Th>
                      <span className="sr-only">Acciones</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s) => (
                    <Tr key={s.id} className={cn(!s.active && 'text-muted')}>
                      <Td className="max-w-60">
                        <button
                          type="button"
                          className="block max-w-full truncate rounded text-left font-medium text-ink hover:text-brand"
                          onClick={() => openEditor(s)}
                        >
                          {s.name}
                        </button>
                        {s.cuit && <p className="tnum text-[12.5px] text-muted">CUIT {formatCuit(s.cuit)}</p>}
                      </Td>
                      <Td className={cn('max-w-40 truncate', !s.contactName && 'text-muted')}>{s.contactName || '—'}</Td>
                      <Td>
                        <PhoneLinks supplier={s} />
                      </Td>
                      <Td className="max-w-56">
                        {s.email ? (
                          <a href={`mailto:${s.email}`} className="block truncate rounded text-brand hover:underline">
                            {s.email}
                          </a>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </Td>
                      <Td className="tnum text-right">
                        {countOf(s) > 0 ? (
                          <button
                            type="button"
                            className="rounded font-medium text-brand hover:underline"
                            onClick={() => navigate(`/productos?proveedor=${encodeURIComponent(s.id)}`)}
                            aria-label={`Ver los ${productsLabel(countOf(s))} de ${s.name}`}
                          >
                            {countOf(s)}
                          </button>
                        ) : (
                          <span className="text-muted">0</span>
                        )}
                      </Td>
                      <Td>
                        <StatusBadge active={s.active} />
                      </Td>
                      <Td className="pr-3">
                        <div className="flex items-center justify-end gap-1">
                          {countOf(s) > 0 && (
                            <Tooltip content="Actualizar costos por lista">
                              <Button variant="subtle" size="icon-sm" aria-label={`Actualizar costos de ${s.name}`} onClick={() => openCosts(s.id)}>
                                <TrendingUp />
                              </Button>
                            </Tooltip>
                          )}
                          <Tooltip content="Editar">
                            <Button variant="ghost" size="icon-sm" aria-label={`Editar ${s.name}`} onClick={() => openEditor(s)}>
                              <Pencil />
                            </Button>
                          </Tooltip>
                          <RowMenu label={`Más acciones para ${s.name}`} items={actionsFor(s)} />
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>

              <ul className="divide-y divide-line lg:hidden">
                {filtered.map((s) => (
                  <li key={s.id} className="flex flex-col gap-3 px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          className="-mx-1.5 -my-1 block min-h-11 w-[calc(100%+0.75rem)] rounded-lg px-1.5 py-1 text-left transition-colors active:bg-slate-100"
                          onClick={() => openEditor(s)}
                        >
                          <span className={cn('block truncate text-[14.5px] font-medium', s.active ? 'text-ink' : 'text-muted')}>{s.name}</span>
                          <span className="block truncate text-[12.5px] text-muted">
                            {[s.contactName, s.cuit && `CUIT ${formatCuit(s.cuit)}`].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
                          </span>
                        </button>
                      </div>
                      <div className="-mt-1 -mr-2 flex shrink-0 items-center">
                        {!s.active && <StatusBadge active={false} />}
                        <RowMenu label={`Acciones para ${s.name}`} items={actionsFor(s)} />
                      </div>
                    </div>
                    {(s.phone || s.email) && (
                      <div className="flex flex-col gap-1.5 text-[13px] max-lg:gap-0">
                        {s.phone && <PhoneLinks supplier={s} />}
                        {s.email && (
                          <a href={`mailto:${s.email}`} className="inline-flex min-w-0 items-center gap-1.5 text-brand hover:underline max-lg:min-h-11">
                            <Mail className="size-3.5 shrink-0" aria-hidden />
                            <span className="truncate">{s.email}</span>
                          </a>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" onClick={() => navigate(`/productos?proveedor=${encodeURIComponent(s.id)}`)}>
                        <List /> {productsLabel(countOf(s))}
                      </Button>
                      {countOf(s) > 0 && (
                        <Button size="sm" variant="subtle" onClick={() => openCosts(s.id)}>
                          <TrendingUp /> Actualizar costos
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      <SupplierFormDialog key={`editor-${editor.key}`} open={editor.open} supplier={editor.supplier} onOpenChange={(open) => setEditor((e) => ({ ...e, open }))} />
      <CostUpdateDialog key={`costs-${costs.key}`} open={costs.open} supplierId={costs.supplierId} onOpenChange={(open) => setCosts((c) => ({ ...c, open }))} />
    </div>
  )
}

function PhoneLinks({ supplier }: { supplier: Supplier }) {
  if (!supplier.phone) return <span className="text-muted">—</span>
  const wa = whatsappNumber(supplier.phone)
  const tel = supplier.phone.replace(/[^\d+]/g, '')
  return (
    <div className="flex items-center gap-1.5">
      <a href={`tel:${tel}`} className="tnum inline-flex items-center gap-1.5 rounded whitespace-nowrap text-ink hover:text-brand max-lg:min-h-11" aria-label={`Llamar a ${supplier.name}: ${supplier.phone}`}>
        <Phone className="size-3.5 text-muted" aria-hidden />
        {supplier.phone}
      </a>
      {wa && (
        <Tooltip content="Escribir por WhatsApp">
          <a
            href={`https://wa.me/${wa}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex size-7 items-center justify-center rounded-md text-brand transition-colors duration-150 hover:bg-brand-soft active:bg-brand-soft max-lg:size-11"
            aria-label={`Escribir por WhatsApp a ${supplier.name}`}
          >
            <MessageCircle className="size-4" aria-hidden />
          </a>
        </Tooltip>
      )}
    </div>
  )
}
