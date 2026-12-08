import { Calculator, Camera, ChevronDown, Copy, PackagePlus, Pencil, Plus, Power, PowerOff, RefreshCw, SearchX, ShoppingBasket, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ProductThumb } from '@/components/pos/ProductThumb'
import { LOCAL_DATA } from '@/components/pos/ServerOnly'
import { PriceStatusBadge, UpdatePriceButton } from '@/components/products/PriceStatus'
import { imageErrorMessage, uploadProductImage } from '@/components/products/image'
import { ProductFormDialog } from '@/components/products/ProductFormDialog'
import { StockAnnouncer, StockCellButton, StockEditor } from '@/components/products/InlineStock'
import { useInlineStock } from '@/components/products/useInlineStock'
import { normalizeText } from '@/components/products/productForm'
import { RowMenu, type RowMenuItem } from '@/components/products/RowMenu'
import { needsRestock } from '@/components/products/stock'
import { StockDialog } from '@/components/products/StockDialog'
import { useAdminGate } from '@/components/products/useAdminGate'
import { StockStatus } from '@/components/products/StockStatus'
import { useConfirm } from '@/components/ui/dialog'
import { Badge, Button, Card, Checkbox, cn, EmptyState, PageHeader, SearchInput, Select, StatusBadge, Tooltip } from '@/components/ui/primitives'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { computeProductPrice, type ProductPriceStatus } from '@/domain/products/pricing'
import { errorMessage, useAction, useAppData, useFormat, useServices } from '@/hooks/useApp'
import type { Product, ProductType, Supplier } from '@/types'
import { formatDate } from '@/utils/browser'

const shortDate = (iso: string) => new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date(iso))

type StatusFilter = 'all' | 'active' | 'inactive'
type PriceFilter = 'all' | 'outdated' | 'review' | 'lowStock'

const ESTADO_PARAM: Record<Exclude<PriceFilter, 'all'>, string> = { outdated: 'desactualizado', review: 'revisar', lowStock: 'stock-bajo' }

interface Row {
  product: Product
  type: ProductType | undefined
  supplier: Supplier | undefined
  status: ProductPriceStatus
}

export function ProductsPage() {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const run = useAction()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  // Celular y tablet: los filtros se pliegan para que la lista aparezca enseguida.
  const [showFilters, setShowFilters] = useState(false)
  const [narrow] = useState(() => window.matchMedia('(max-width: 1023.98px)').matches)
  const [editor, setEditor] = useState<{ open: boolean; product?: Product; key: number }>({ open: false, key: 0 })
  const openEditor = (product?: Product) => setEditor((e) => ({ open: true, product, key: e.key + 1 }))
  const [busy, setBusy] = useState<string | null>(null)
  const adminGate = useAdminGate()
  const [stockFor, setStockFor] = useState<string | null>(null)
  const photoInput = useRef<HTMLInputElement | null>(null)
  const photoTarget = useRef<Product | null>(null)

  // Proveedor y estado del precio viven en la URL para poder llegar ya filtrado desde otras pantallas:
  // ?proveedor=<id> | ?proveedor=ninguno · ?estado=desactualizado | ?estado=revisar | ?estado=stock-bajo
  const setParam = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value === null) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true },
    )
  const supplierParam = params.get('proveedor')
  const supplierFilter = supplierParam === 'ninguno' ? 'none' : supplierParam ?? 'all'
  const setSupplierFilter = (value: string) => setParam('proveedor', value === 'all' ? null : value === 'none' ? 'ninguno' : value)
  const estadoParam = params.get('estado')
  const priceFilter: PriceFilter = (Object.keys(ESTADO_PARAM) as Array<keyof typeof ESTADO_PARAM>).find((k) => ESTADO_PARAM[k] === estadoParam) ?? 'all'
  const setPriceFilter = (value: PriceFilter) => setParam('estado', value === 'all' ? null : ESTADO_PARAM[value])

  // Llegada desde el buscador de la barra superior: ?buscar=<texto> llena la búsqueda, ?editar=<id> abre la ficha
  // de ese producto y ?editar=nuevo el formulario vacío. Se aplican una vez (al renderizar) y se quitan de la URL.
  const buscarParam = params.get('buscar')
  const editarParam = params.get('editar')
  const urlRequest = buscarParam === null && editarParam === null ? null : `${buscarParam ?? ''}\n${editarParam ?? ''}`
  const [handledRequest, setHandledRequest] = useState<string | null>(null)
  if (urlRequest !== handledRequest) {
    setHandledRequest(urlRequest)
    if (buscarParam !== null) setQuery(buscarParam)
    if (editarParam === 'nuevo') openEditor()
    else if (editarParam) {
      const product = data.products.find((p) => p.id === editarParam)
      if (product) openEditor(product)
    }
  }
  useEffect(() => {
    if (urlRequest === null) return
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('buscar')
        next.delete('editar')
        return next
      },
      { replace: true },
    )
  }, [urlRequest, setParams])

  const rows: Row[] = useMemo(
    () =>
      data.products
        .map((product) => ({
          product,
          type: data.productTypes.find((t) => t.id === product.productTypeId),
          supplier: product.supplierId ? data.suppliers.find((s) => s.id === product.supplierId) : undefined,
          status: computeProductPrice(product, data),
        }))
        .sort((a, b) => a.product.name.localeCompare(b.product.name, 'es')),
    [data],
  )

  const pendingCount = rows.filter((r) => r.status.kind === 'ok' && r.status.outdated).length
  const reviewCount = rows.filter((r) => r.status.kind === 'invalid').length
  const lowStockCount = rows.filter((r) => r.product.active && needsRestock(r.product)).length

  const filtered = useMemo(() => {
    const q = normalizeText(query.trim())
    return rows.filter(({ product, supplier, status }) => {
      if (q && !normalizeText(`${product.name} ${product.sku} ${product.category} ${supplier?.name ?? ''}`).includes(q)) return false
      if (typeFilter !== 'all' && product.productTypeId !== typeFilter) return false
      if (supplierFilter === 'none' && product.supplierId !== null) return false
      if (supplierFilter !== 'all' && supplierFilter !== 'none' && product.supplierId !== supplierFilter) return false
      if (statusFilter === 'active' && !product.active) return false
      if (statusFilter === 'inactive' && product.active) return false
      if (priceFilter === 'outdated' && !(status.kind === 'ok' && status.outdated)) return false
      if (priceFilter === 'review' && status.kind !== 'invalid') return false
      if (priceFilter === 'lowStock' && !needsRestock(product)) return false
      return true
    })
  }, [rows, query, typeFilter, supplierFilter, statusFilter, priceFilter])

  // Stock editable en la lista: Tab pasa al producto siguiente en el orden en que se ve.
  const visibleProducts = useMemo(() => filtered.map((r) => r.product), [filtered])
  const modeOf = (p: Product) => data.productTypes.find((t) => t.id === p.productTypeId)?.mode
  const inlineStock = useInlineStock(visibleProducts, modeOf)
  const isEditingStock = (id: string, where: 'table' | 'card') => inlineStock.editing?.id === id && inlineStock.editing.where === where

  const filtersActive = query.trim() !== '' || typeFilter !== 'all' || supplierFilter !== 'all' || statusFilter !== 'all' || priceFilter !== 'all'
  /** Filtros que quedan plegados en el celular (todo menos la búsqueda): se cuentan en el botón Filtros. */
  const extraFilterCount = [typeFilter !== 'all', supplierFilter !== 'all', statusFilter !== 'all', priceFilter !== 'all'].filter(Boolean).length
  const clearFilters = () => {
    setQuery('')
    setTypeFilter('all')
    setStatusFilter('all')
    setParams(new URLSearchParams(), { replace: true })
  }

  const filteredSupplier = supplierFilter !== 'all' && supplierFilter !== 'none' ? data.suppliers.find((s) => s.id === supplierFilter) : undefined
  const supplierOptions = data.suppliers.slice().sort((a, b) => a.name.localeCompare(b.name, 'es'))

  const updatePrice = async (p: Product) => {
    setBusy(p.id)
    await run(() => services.products.updatePrice(p.id), `Precio de "${p.name}" actualizado`)
    setBusy(null)
  }

  const updateAll = async () => {
    setBusy('all')
    try {
      const r = await services.products.updateAllPrices()
      const parts: string[] = []
      if (r.updated > 0) parts.push(r.updated === 1 ? 'Se actualizó 1 precio.' : `Se actualizaron ${r.updated} precios.`)
      else parts.push('No había precios para actualizar.')
      if (r.needsReview > 0) {
        parts.push(r.needsReview === 1 ? '1 producto necesita revisión.' : `${r.needsReview} productos necesitan revisión.`)
        toast.warning(parts.join(' '))
      } else toast.success(parts.join(' '))
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setBusy(null)
    }
  }

  const remove = async (p: Product) => {
    const ok = await confirm({
      title: `¿Eliminar "${p.name}"?`,
      description: 'Se borra del catálogo. Los cálculos guardados en el historial no se modifican. Si solo querés dejar de usarlo, desactivalo.',
      confirmLabel: 'Eliminar producto',
    })
    if (ok) await run(() => services.products.remove(p.id), 'Producto eliminado')
  }

  // Cambiar la foto desde el menú: abre el selector de archivos directo y guarda, sin abrir el formulario.
  const pickPhoto = (p: Product) => {
    photoTarget.current = p
    photoInput.current?.click()
  }
  const changePhoto = async (file: File | undefined) => {
    const p = photoTarget.current
    photoTarget.current = null
    if (!file || !p) return
    setBusy(p.id)
    const toastId = toast.loading(`Subiendo la foto de "${p.name}"…`)
    try {
      const imageId = await uploadProductImage(file)
      await services.products.setImage(p.id, imageId)
      toast.success(`Foto de "${p.name}" actualizada`, { id: toastId })
    } catch (error) {
      toast.error(imageErrorMessage(error), { id: toastId })
    } finally {
      setBusy(null)
    }
  }

  const actionsFor = (p: Product): RowMenuItem[] => [
    { label: 'Editar', icon: <Pencil />, onSelect: () => openEditor(p) },
    ...(LOCAL_DATA
      ? []
      : [
          { label: p.imageId ? 'Cambiar foto' : 'Agregar foto', icon: <Camera />, onSelect: () => pickPhoto(p), disabled: busy !== null },
          { label: 'Cargar o ajustar stock', icon: <PackagePlus />, onSelect: () => void adminGate(() => setStockFor(p.id)) },
        ]),
    { label: 'Abrir en la calculadora', icon: <Calculator />, onSelect: () => navigate(`/calculadora?producto=${encodeURIComponent(p.id)}`) },
    { label: 'Duplicar', icon: <Copy />, onSelect: () => void run(() => services.products.duplicate(p.id), `Se creó una copia de "${p.name}"`) },
    p.active
      ? { label: 'Desactivar', icon: <PowerOff />, onSelect: () => void run(() => services.products.setActive(p.id, false), `"${p.name}" desactivado`) }
      : { label: 'Activar', icon: <Power />, onSelect: () => void run(() => services.products.setActive(p.id, true), `"${p.name}" activado`) },
    { label: 'Eliminar', icon: <Trash2 />, tone: 'danger', onSelect: () => void remove(p) },
  ]

  const openNew = () => openEditor()
  const supplierName = (r: Row) => (r.supplier ? r.supplier.name : r.product.supplierId ? 'Proveedor eliminado' : 'Sin proveedor')
  const perUnit = (r: Row) => (r.type?.mode === 'unit' ? 'por unidad' : 'por kg')
  const canUpdate = (r: Row) => r.status.kind === 'ok' && r.status.outdated

  return (
    <div>
      <PageHeader
        title="Productos"
        description="Tu catálogo con el precio de venta guardado. Acá ves qué precios quedaron viejos."
        actions={
          data.products.length > 0 && (
            <>
              <Button onClick={() => void updateAll()} disabled={busy !== null || pendingCount === 0}>
                <RefreshCw className={cn(busy === 'all' && 'motion-safe:animate-spin')} />
                <span className="sm:hidden">Actualizar precios</span>
                <span className="max-sm:hidden">Actualizar todos los precios</span>
              </Button>
              <Button variant="primary" onClick={openNew}>
                <Plus /> Nuevo producto
              </Button>
            </>
          )
        }
      />

      {data.products.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShoppingBasket />}
            title="Todavía no cargaste productos"
            description="Cargá cada producto con su costo y condiciones. El precio de venta queda guardado y te avisamos cuando haya que actualizarlo."
            action={
              <Button variant="primary" onClick={openNew}>
                <Plus /> Crear el primer producto
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {(pendingCount > 0 || reviewCount > 0 || lowStockCount > 0) && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px] max-lg:gap-y-0" aria-live="polite">
              {pendingCount > 0 && (
                <button type="button" className="group inline-flex rounded-md max-lg:min-h-11 max-lg:items-center" onClick={() => setPriceFilter('outdated')} aria-pressed={priceFilter === 'outdated'}>
                  <Badge tone="amber" className={cn('group-active:bg-amber-100 hover:bg-amber-100 max-lg:px-2.5 max-lg:py-1.5 max-lg:text-[13px]', priceFilter === 'outdated' && 'ring-2')}>
                    {pendingCount === 1 ? '1 precio desactualizado' : `${pendingCount} precios desactualizados`}
                  </Badge>
                </button>
              )}
              {reviewCount > 0 && (
                <button type="button" className="group inline-flex rounded-md max-lg:min-h-11 max-lg:items-center" onClick={() => setPriceFilter('review')} aria-pressed={priceFilter === 'review'}>
                  <Badge tone="red" className={cn('group-active:bg-red-100 hover:bg-red-100 max-lg:px-2.5 max-lg:py-1.5 max-lg:text-[13px]', priceFilter === 'review' && 'ring-2')}>
                    {reviewCount === 1 ? '1 producto necesita revisión' : `${reviewCount} productos necesitan revisión`}
                  </Badge>
                </button>
              )}
              {lowStockCount > 0 && (
                <button type="button" className="group inline-flex rounded-md max-lg:min-h-11 max-lg:items-center" onClick={() => setPriceFilter('lowStock')} aria-pressed={priceFilter === 'lowStock'}>
                  <Badge tone="amber" className={cn('group-active:bg-amber-100 hover:bg-amber-100 max-lg:px-2.5 max-lg:py-1.5 max-lg:text-[13px]', priceFilter === 'lowStock' && 'ring-2')}>
                    {lowStockCount === 1 ? '1 producto con stock bajo' : `${lowStockCount} productos con stock bajo`}
                  </Badge>
                </button>
              )}
              <span className="text-[12.5px] text-muted">Tocá un aviso para ver solo esos productos.</span>
            </div>
          )}

          <Card>
            <div className="flex flex-col gap-3 border-b border-line p-4">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_160px_190px_180px]">
                <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
                  <SearchInput
                    className="min-w-0 flex-1"
                    placeholder={narrow ? 'Buscar producto' : 'Buscar por nombre, SKU, categoría o proveedor'}
                    aria-label="Buscar productos"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <Button
                    className="lg:hidden"
                    aria-expanded={showFilters}
                    aria-controls="filtros-productos"
                    onClick={() => setShowFilters((v) => !v)}
                  >
                    <SlidersHorizontal aria-hidden />
                    Filtros
                    {extraFilterCount > 0 && (
                      <span className="tnum flex size-5 items-center justify-center rounded-full bg-brand text-[11.5px] font-semibold text-white">{extraFilterCount}</span>
                    )}
                    <ChevronDown className={cn('transition-transform duration-200', showFilters && 'rotate-180')} aria-hidden />
                  </Button>
                </div>
                <div id="filtros-productos" className={cn('contents', !showFilters && 'max-lg:hidden')}>
                <Select aria-label="Filtrar por tipo de producto" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="all">Todos los tipos</option>
                  {data.productTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
                <Select aria-label="Filtrar por proveedor" value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)}>
                  <option value="all">Todos los proveedores</option>
                  <option value="none">Sin proveedor</option>
                  {supplierOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {!s.active ? ' (desactivado)' : ''}
                    </option>
                  ))}
                  {supplierFilter !== 'all' && supplierFilter !== 'none' && !filteredSupplier && <option value={supplierFilter}>Proveedor no encontrado</option>}
                </Select>
                <Select aria-label="Filtrar por estado" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}>
                  <option value="all">Activos e inactivos</option>
                  <option value="active">Solo activos</option>
                  <option value="inactive">Solo inactivos</option>
                </Select>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 max-lg:gap-1">
                <div className={cn('flex flex-wrap gap-x-5 gap-y-2 max-lg:gap-y-0', !showFilters && 'max-lg:hidden')}>
                  <Checkbox checked={priceFilter === 'outdated'} onChange={(v) => setPriceFilter(v ? 'outdated' : 'all')} label="Solo precios desactualizados" />
                  <Checkbox checked={priceFilter === 'review'} onChange={(v) => setPriceFilter(v ? 'review' : 'all')} label="Solo los que necesitan revisión" />
                  <Checkbox checked={priceFilter === 'lowStock'} onChange={(v) => setPriceFilter(v ? 'lowStock' : 'all')} label="Stock bajo" />
                </div>
                <p className="tnum text-[12.5px] text-muted" aria-live="polite">
                  {filtered.length === rows.length ? `${rows.length} productos` : `${filtered.length} de ${rows.length} productos`}
                  {filtersActive && (
                    <>
                      {' · '}
                      <button type="button" className="rounded font-medium text-brand hover:underline max-lg:-my-3 max-lg:inline-flex max-lg:min-h-11 max-lg:items-center max-lg:px-1" onClick={clearFilters}>
                        Limpiar filtros
                      </button>
                    </>
                  )}
                </p>
              </div>
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                icon={<SearchX />}
                title={filteredSupplier && !filtersActiveExceptSupplier() ? `${filteredSupplier.name} no tiene productos` : 'No hay productos con estos filtros'}
                description={filteredSupplier && !filtersActiveExceptSupplier() ? 'Podés crear uno ya asignado a este proveedor.' : 'Probá con otra búsqueda o limpiá los filtros.'}
                action={
                  filteredSupplier && !filtersActiveExceptSupplier() ? (
                    <Button variant="primary" onClick={openNew}>
                      <Plus /> Nuevo producto de {filteredSupplier.name}
                    </Button>
                  ) : (
                    <Button onClick={clearFilters}>Limpiar filtros</Button>
                  )
                }
              />
            ) : (
              <>
                {/* Escritorio: tabla */}
                <Table className="hidden lg:block">
                  <thead>
                    <tr>
                      <Th className="px-3!">Producto</Th>
                      <Th className="px-3!">Tipo y proveedor</Th>
                      <Th className="px-3! text-right">Costo</Th>
                      <Th className="px-3! text-right">Precio guardado</Th>
                      <Th className="px-3!">Estado del precio</Th>
                      <Th className="px-3!">Stock</Th>
                      <Th className="px-3!">
                        <span className="sr-only">Acciones</span>
                      </Th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => (
                      <Tr key={r.product.id} className={cn(!r.product.active && 'text-muted')}>
                        <Td className="px-3! max-w-60">
                          <div className="flex items-center gap-3">
                            <ProductThumb product={r.product} type={r.type} className={cn('size-10 rounded-lg', !r.product.active && 'opacity-60')} />
                            <div className="min-w-0">
                              <button
                                type="button"
                                className="block max-w-full truncate rounded text-left font-medium text-ink hover:text-brand"
                                onClick={() => openEditor(r.product)}
                              >
                                {r.product.name}
                              </button>
                              {(r.product.sku || r.product.category) && (
                                <p className="truncate text-[12.5px] text-muted">{[r.product.sku, r.product.category].filter(Boolean).join(' · ')}</p>
                              )}
                              {!r.product.active && <StatusBadge active={false} />}
                            </div>
                          </div>
                        </Td>
                        <Td className="max-w-40 px-3!">
                          <span className="block truncate whitespace-nowrap">{r.type?.name ?? 'Tipo eliminado'}</span>
                          <span className={cn('block truncate text-[12.5px]', r.supplier ? 'text-ink/80' : 'text-muted')}>{supplierName(r)}</span>
                        </Td>
                        <Td className="px-3! tnum text-right whitespace-nowrap">
                          {format.money(r.product.cost)}
                          <span className="block text-[12px] text-muted">{perUnit(r)}</span>
                        </Td>
                        <Td className="px-3! tnum text-right whitespace-nowrap">
                          <span className="font-medium">{r.product.finalPrice ? format.money(r.product.finalPrice) : '—'}</span>
                          {r.product.priceUpdatedAt && (
                            <span className="block text-[12px] text-muted">
                              <span className="sr-only">Actualizado el </span>
                              {shortDate(r.product.priceUpdatedAt)}
                            </span>
                          )}
                        </Td>
                        <Td className="px-3!">
                          <PriceStatusBadge status={r.status} />
                        </Td>
                        <Td className="px-3!">
                          {LOCAL_DATA ? (
                            <StockStatus product={r.product} mode={r.type?.mode} />
                          ) : isEditingStock(r.product.id, 'table') ? (
                            <StockEditor stock={inlineStock} product={r.product} mode={r.type?.mode} where="table" />
                          ) : (
                            <StockCellButton stock={inlineStock} product={r.product} mode={r.type?.mode} where="table" />
                          )}
                        </Td>
                        <Td className="py-3! pr-2! pl-0!">
                          <div className="flex items-center justify-end gap-0.5">
                            {canUpdate(r) && <UpdatePriceButton compact productName={r.product.name} disabled={busy !== null} onClick={() => void updatePrice(r.product)} />}
                            <Tooltip content="Editar">
                              <Button variant="ghost" size="icon-sm" aria-label={`Editar ${r.product.name}`} onClick={() => openEditor(r.product)}>
                                <Pencil />
                              </Button>
                            </Tooltip>
                            <RowMenu label={`Más acciones para ${r.product.name}`} items={actionsFor(r.product)} />
                          </div>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>

                {/* Celular y tablet: tarjetas */}
                <ul className="divide-y divide-line lg:hidden">
                  {filtered.map((r) => (
                    <li key={r.product.id} className="flex flex-col gap-3 px-4 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <ProductThumb product={r.product} type={r.type} className={cn('size-12 rounded-lg', !r.product.active && 'opacity-60')} />
                        <div className="min-w-0 flex-1">
                          {/* Nombre y datos forman un solo blanco de toque (44 px) que abre la edición. */}
                          <button
                            type="button"
                            className="-mx-1.5 -my-1 block min-h-11 w-[calc(100%+0.75rem)] rounded-lg px-1.5 py-1 text-left transition-colors active:bg-slate-100"
                            onClick={() => openEditor(r.product)}
                          >
                            <span className={cn('block truncate text-[14.5px] font-medium', r.product.active ? 'text-ink' : 'text-muted')}>{r.product.name}</span>
                            <span className="block truncate text-[12.5px] text-muted">
                              {[r.type?.name ?? 'Tipo eliminado', supplierName(r), r.product.sku, r.product.category].filter(Boolean).join(' · ')}
                            </span>
                          </button>
                        </div>
                        <div className="-mt-1 -mr-2 flex shrink-0 items-center">
                          {!r.product.active && <StatusBadge active={false} />}
                          <RowMenu label={`Acciones para ${r.product.name}`} items={actionsFor(r.product)} />
                        </div>
                      </div>
                      <dl className="grid grid-cols-3 gap-3 text-[13px]">
                        <div>
                          <dt className="text-[12px] text-muted">Costo {perUnit(r)}</dt>
                          <dd className="tnum">{format.money(r.product.cost)}</dd>
                        </div>
                        <div>
                          <dt className="text-[12px] text-muted">Precio guardado</dt>
                          <dd className="tnum font-semibold">{r.product.finalPrice ? format.money(r.product.finalPrice) : '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-[12px] text-muted">Stock</dt>
                          <dd>
                            {LOCAL_DATA ? (
                              <StockStatus product={r.product} mode={r.type?.mode} />
                            ) : (
                              <StockCellButton stock={inlineStock} product={r.product} mode={r.type?.mode} where="card" />
                            )}
                          </dd>
                        </div>
                      </dl>
                      {!LOCAL_DATA && isEditingStock(r.product.id, 'card') && (
                        <StockEditor stock={inlineStock} product={r.product} mode={r.type?.mode} where="card" />
                      )}
                      <div className="flex flex-wrap items-end justify-between gap-2">
                        <div>
                          <PriceStatusBadge status={r.status} />
                          {r.product.priceUpdatedAt && <p className="tnum mt-1 text-[12px] text-muted">Precio del {formatDate(r.product.priceUpdatedAt)}</p>}
                        </div>
                        {canUpdate(r) && <UpdatePriceButton productName={r.product.name} disabled={busy !== null} onClick={() => void updatePrice(r.product)} />}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </>
      )}

      <ProductFormDialog
        key={editor.key}
        open={editor.open}
        product={editor.product}
        defaultSupplierId={filteredSupplier?.id}
        onOpenChange={(open) => setEditor((e) => ({ ...e, open }))}
      />
      {!LOCAL_DATA && <StockAnnouncer stock={inlineStock} />}
      {stockFor && <StockDialog key={stockFor} productId={stockFor} open onOpenChange={(open) => !open && setStockFor(null)} />}
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void changePhoto(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )

  function filtersActiveExceptSupplier() {
    return query.trim() !== '' || typeFilter !== 'all' || statusFilter !== 'all' || priceFilter !== 'all'
  }
}
