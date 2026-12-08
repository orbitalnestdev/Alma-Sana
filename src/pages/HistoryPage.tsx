import { Calculator, Copy, Download, Eye, History, Printer, SearchX, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { calculationPrintHtml } from '@/components/calculator/printCalculation'
import { HistoryDetailDialog } from '@/components/history/HistoryDetailDialog'
import { csvFilename, DATE_RANGE_LABELS, filterHistory, historyCsv, historyTypes, type DateRange } from '@/components/history/historyFilters'
import { LinkButton } from '@/components/home/LinkButton'
import { useConfirm } from '@/components/ui/dialog'
import { Button, Card, EmptyState, Field, PageHeader, SearchInput, Select, Tooltip } from '@/components/ui/primitives'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { useAction, useAppData, useFormat, useServices } from '@/hooks/useApp'
import type { CalculationRecord } from '@/types'
import { downloadFile, formatDateTime, printHtml } from '@/utils/browser'

const PAGE = 50

export function HistoryPage() {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const action = useAction()
  const { isAdmin } = useAuth()

  const [query, setQuery] = useState('')
  const [typeId, setTypeId] = useState('')
  const [range, setRange] = useState<DateRange>('all')
  const [limit, setLimit] = useState(PAGE)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const history = data.history
  const types = useMemo(() => historyTypes(history), [history])
  const filtered = useMemo(() => filterHistory(history, { query, typeId, range }), [history, query, typeId, range])
  const visible = filtered.slice(0, limit)
  const selected = selectedId ? (history.find((r) => r.id === selectedId) ?? null) : null
  const hasFilters = query.trim() !== '' || typeId !== '' || range !== 'all'

  const resetLimit = () => setLimit(PAGE)
  const clearFilters = () => {
    setQuery('')
    setTypeId('')
    setRange('all')
    resetLimit()
  }

  const duplicate = (r: CalculationRecord) => navigate(`/calculadora?calculo=${encodeURIComponent(r.id)}`)
  const print = (r: CalculationRecord) => printHtml(`Cálculo · ${r.productName || 'Sin nombre'}`, calculationPrintHtml(r, data.settings))

  const remove = async (r: CalculationRecord) => {
    const ok = await confirm({
      title: 'Eliminar cálculo',
      description: (
        <>
          Se va a borrar el cálculo de <strong className="text-ink">{r.productName || 'sin nombre'}</strong> ({formatDateTime(r.createdAt)}). No se puede deshacer.
        </>
      ),
      confirmLabel: 'Eliminar',
    })
    if (!ok) return
    const done = await action(() => services.history.remove(r.id), 'Cálculo eliminado')
    if (done && selectedId === r.id) setSelectedId(null)
  }

  const clearAll = async () => {
    const ok = await confirm({
      title: 'Vaciar historial',
      description: `Se van a borrar los ${history.length} cálculos guardados. No se puede deshacer. Si los querés conservar, exportalos antes a CSV.`,
      confirmLabel: 'Vaciar historial',
    })
    if (!ok) return
    const done = await action(() => services.history.clear(), 'Historial vaciado')
    if (done) {
      setSelectedId(null)
      clearFilters()
    }
  }

  const exportCsv = () => {
    downloadFile(csvFilename(), historyCsv(filtered, data.settings.decimals), 'text/csv;charset=utf-8')
  }

  const countLabel = hasFilters
    ? `${filtered.length} de ${history.length} ${history.length === 1 ? 'cálculo' : 'cálculos'}`
    : `${history.length} ${history.length === 1 ? 'cálculo guardado' : 'cálculos guardados'}`

  return (
    <div>
      <PageHeader
        title="Historial"
        description="Los cálculos guardados, con todo su desglose."
        actions={
          history.length > 0 && (
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <LinkButton to="/calculadora" variant="primary" className="col-span-2 sm:order-last">
                <Calculator aria-hidden /> Nuevo cálculo
              </LinkButton>
              {isAdmin && (
                <Button variant="danger-ghost" onClick={clearAll}>
                  <Trash2 aria-hidden /> Vaciar historial
                </Button>
              )}
              <Button onClick={exportCsv} disabled={filtered.length === 0} className={isAdmin ? undefined : 'col-span-2'}>
                <Download aria-hidden /> Exportar CSV
              </Button>
            </div>
          )
        }
      />

      {history.length === 0 ? (
        <Card>
          <EmptyState
            icon={<History />}
            title="El historial está vacío"
            description="Cuando guardes un cálculo desde la calculadora, va a aparecer acá con todo su desglose."
            action={
              <LinkButton to="/calculadora" variant="primary" size="sm">
                <Calculator aria-hidden /> Ir a la calculadora
              </LinkButton>
            }
          />
        </Card>
      ) : (
        <Card>
          <div className="grid gap-3 border-b border-line px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_200px_180px] sm:items-end">
            <Field label="Buscar" htmlFor="hist-search">
              <SearchInput
                id="hist-search"
                placeholder="Nombre del producto"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  resetLimit()
                }}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3 sm:contents">
              <Field label="Tipo de producto" htmlFor="hist-type">
                <Select
                  id="hist-type"
                  value={typeId}
                  onChange={(e) => {
                    setTypeId(e.target.value)
                    resetLimit()
                  }}
                >
                  <option value="">Todos los tipos</option>
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Fecha" htmlFor="hist-range">
                <Select
                  id="hist-range"
                  value={range}
                  onChange={(e) => {
                    setRange(e.target.value as DateRange)
                    resetLimit()
                  }}
                >
                  {(Object.keys(DATE_RANGE_LABELS) as DateRange[]).map((k) => (
                    <option key={k} value={k}>
                      {DATE_RANGE_LABELS[k]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-2 text-[12.5px] text-muted">
            <p aria-live="polite">{countLabel}</p>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="rounded font-medium text-brand-dark hover:underline">
                Limpiar filtros
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title="No hay cálculos con esos filtros"
              description="Probá con otro nombre, otro tipo o un rango de fechas más amplio."
              action={
                <Button size="sm" onClick={clearFilters}>
                  Limpiar filtros
                </Button>
              }
            />
          ) : (
            <>
              {/* Escritorio: tabla */}
              <Table className="hidden border-t border-line lg:block">
                <thead>
                  <tr>
                    <Th scope="col">Fecha</Th>
                    <Th scope="col">Producto</Th>
                    <Th scope="col">Tipo</Th>
                    <Th scope="col" className="text-right">
                      Costo
                    </Th>
                    <Th scope="col" className="text-right">
                      Precio final
                    </Th>
                    <Th scope="col" className="text-right">
                      <span className="sr-only">Acciones</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <Tr key={r.id} onClick={() => setSelectedId(r.id)}>
                      <Td className="tnum whitespace-nowrap text-muted">{formatDateTime(r.createdAt)}</Td>
                      <Td className="max-w-[280px]">
                        <button
                          type="button"
                          className="block max-w-full truncate rounded text-left font-medium hover:text-brand-dark"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedId(r.id)
                          }}
                        >
                          {r.productName || 'Sin nombre'}
                        </button>
                      </Td>
                      <Td className="whitespace-nowrap text-muted">{r.productTypeName}</Td>
                      <Td className="tnum text-right whitespace-nowrap text-muted">{format.money(r.cost)}</Td>
                      <Td className="tnum text-right whitespace-nowrap">
                        <span className="font-semibold">{format.money(r.finalPrice)}</span>
                        <span className="ml-1 text-[12px] text-muted">/{r.mode === 'weight' ? 'kg' : 'u'}</span>
                        {r.roundedPrice !== null && <span className="block text-[12px] text-muted">Redondeado {format.money(r.roundedPrice)}</span>}
                      </Td>
                      <Td className="py-2 text-right whitespace-nowrap">
                        <RowActions record={r} onView={() => setSelectedId(r.id)} onDuplicate={duplicate} onPrint={print} onDelete={remove} />
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>

              {/* Celular: tarjetas */}
              <ul className="divide-y divide-line border-t border-line lg:hidden">
                {visible.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(r.id)}
                      className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors duration-150 active:bg-slate-50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium">{r.productName || 'Sin nombre'}</p>
                        <p className="mt-0.5 truncate text-[12.5px] text-muted">
                          {r.productTypeName} · <span className="tnum">{formatDateTime(r.createdAt)}</span>
                        </p>
                        <p className="tnum mt-0.5 text-[12.5px] text-muted">Costo {format.money(r.cost)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="tnum text-[15px] font-semibold">{format.money(r.finalPrice)}</p>
                        <p className="text-[12px] text-muted">por {r.mode === 'weight' ? 'kg' : 'unidad'}</p>
                        {r.roundedPrice !== null && <p className="tnum text-[12px] text-muted">Red. {format.money(r.roundedPrice)}</p>}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>

              {filtered.length > visible.length && (
                <div className="flex justify-center border-t border-line px-4 py-3">
                  <Button size="sm" onClick={() => setLimit((l) => l + PAGE)}>
                    Mostrar más ({filtered.length - visible.length} restantes)
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      <HistoryDetailDialog
        record={selected}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onDuplicate={duplicate}
        onPrint={print}
        onDelete={remove}
      />
    </div>
  )
}

function RowActions({
  record,
  onView,
  onDuplicate,
  onPrint,
  onDelete,
}: {
  record: CalculationRecord
  onView: () => void
  onDuplicate: (r: CalculationRecord) => void
  onPrint: (r: CalculationRecord) => void
  onDelete: (r: CalculationRecord) => void
}) {
  const name = record.productName || 'sin nombre'
  const items = [
    { label: 'Ver detalle', aria: `Ver detalle de ${name}`, icon: <Eye />, run: onView },
    { label: 'Duplicar en la calculadora', aria: `Duplicar ${name} en la calculadora`, icon: <Copy />, run: () => onDuplicate(record) },
    { label: 'Imprimir', aria: `Imprimir ${name}`, icon: <Printer />, run: () => onPrint(record) },
    { label: 'Eliminar', aria: `Eliminar ${name}`, icon: <Trash2 />, run: () => onDelete(record), danger: true },
  ]
  return (
    <div className="inline-flex items-center gap-0.5">
      {items.map((it) => (
        <Tooltip key={it.label} content={it.label}>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={it.aria}
            className={it.danger ? 'text-muted! hover:bg-red-50 hover:text-danger!' : 'text-muted! hover:text-ink!'}
            onClick={(e) => {
              e.stopPropagation()
              it.run()
            }}
          >
            {it.icon}
          </Button>
        </Tooltip>
      ))}
    </div>
  )
}
