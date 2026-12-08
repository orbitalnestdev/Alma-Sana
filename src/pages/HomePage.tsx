import { AlertTriangle, ArrowRight, Calculator, ChevronRight, History, Package, PackageMinus, RefreshCw, Shapes } from 'lucide-react'
import type { ReactNode } from 'react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { computeHomeStats } from '@/components/home/homeStats'
import { LinkButton } from '@/components/home/LinkButton'
import { Card, CardHeader, cn, EmptyState, PageHeader } from '@/components/ui/primitives'
import { useAppData, useFormat } from '@/hooks/useApp'
import { formatRelative } from '@/utils/browser'
import { TypeIcon } from '@/utils/icons'

export function HomePage() {
  const data = useAppData()
  const format = useFormat()
  const stats = useMemo(() => computeHomeStats(data), [data])
  const typeName = (id: string) => data.productTypes.find((t) => t.id === id)?.name ?? 'Sin tipo'
  const toReview = stats.outdated + stats.needsReview
  const maxTypeCount = Math.max(1, ...stats.byType.map((t) => t.count))

  return (
    <div>
      <PageHeader
        title="Inicio"
        description={`Resumen de ${data.settings.businessName}: productos, precios para revisar y últimos cálculos.`}
        actions={
          <nav aria-label="Accesos rápidos" className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <LinkButton to="/calculadora" variant="primary" className="col-span-2 sm:order-last">
              <Calculator aria-hidden /> Nuevo cálculo
            </LinkButton>
            <LinkButton to="/productos">
              <Package aria-hidden /> Productos
            </LinkButton>
            <LinkButton to="/historial">
              <History aria-hidden /> Historial
            </LinkButton>
          </nav>
        }
      />

      <section aria-label="Resumen" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile to="/productos" label="Productos activos" value={stats.activeProducts} hint={inactiveLabel(data.products.length - stats.activeProducts)} />
        <StatTile
          to="/productos"
          label="Precios desactualizados"
          value={stats.outdated}
          tone={stats.outdated > 0 ? 'amber' : 'neutral'}
          hint={stats.outdated > 0 ? 'No coinciden con el precio de hoy' : 'Todos al día'}
        />
        <StatTile
          to="/productos"
          label="Necesitan revisión"
          value={stats.needsReview}
          tone={stats.needsReview > 0 ? 'red' : 'neutral'}
          hint={stats.needsReview > 0 ? 'Les falta una condición o quedó desactivada' : 'Sin problemas'}
        />
        <StatTile to="/historial" label="Cálculos guardados" value={stats.calculations} hint="En el historial" />
      </section>

      {toReview > 0 && (
        <div role="status" className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900 ring-1 ring-amber-200 ring-inset">
          <AlertTriangle className="size-4 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            {toReview === 1 ? 'Hay 1 producto' : `Hay ${toReview} productos`} con el precio para revisar.
          </p>
          <Link to="/productos" className="inline-flex items-center gap-1 rounded font-medium text-amber-900 underline underline-offset-2 hover:text-amber-950 max-lg:-my-3 max-lg:min-h-11">
            Ver productos <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}

      {stats.lowStock > 0 && (
        <div role="status" className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900 ring-1 ring-amber-200 ring-inset">
          <PackageMinus className="size-4 shrink-0" aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-medium">Stock bajo:</span> {stats.lowStock === 1 ? '1 producto' : `${stats.lowStock} productos`} para reponer.
          </p>
          <Link
            to="/productos?estado=stock-bajo"
            className="inline-flex items-center gap-1 rounded font-medium text-amber-900 underline underline-offset-2 hover:text-amber-950 max-lg:-my-3 max-lg:min-h-11"
          >
            Ver cuáles <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader
            title="Últimos cálculos"
            description="Los 5 más recientes del historial."
            action={
              stats.calculations > 0 && (
                <LinkButton to="/historial" variant="ghost" size="sm" className="-my-1 -mr-2">
                  Ver todo <ChevronRight aria-hidden />
                </LinkButton>
              )
            }
          />
          {stats.latestCalculations.length === 0 ? (
            <EmptyState
              icon={<Calculator />}
              title="Todavía no guardaste cálculos"
              description="Cuando calcules un precio y lo guardes, aparece acá."
              action={
                <LinkButton to="/calculadora" variant="primary" size="sm">
                  <Calculator aria-hidden /> Hacer un cálculo
                </LinkButton>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {stats.latestCalculations.map((r) => (
                <li key={r.id}>
                  <Link to="/historial" className="flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-slate-50/70">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium">{r.productName || 'Sin nombre'}</p>
                      <p className="truncate text-[12.5px] text-muted">
                        {r.productTypeName} · {formatRelative(r.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="tnum text-[14px] font-semibold">{format.money(r.roundedPrice ?? r.finalPrice)}</p>
                      <p className="text-[12px] text-muted">por {r.mode === 'weight' ? 'kg' : 'unidad'}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Productos por tipo" description="Solo productos activos." />
            {stats.byType.length === 0 ? (
              <EmptyState
                icon={<Shapes />}
                title="No hay tipos de producto"
                description="Creá un tipo (por ejemplo, sueltos o paquetes) para empezar a cargar productos."
                action={
                  <LinkButton to="/admin/tipos" size="sm">
                    Ir a Tipos de productos
                  </LinkButton>
                }
              />
            ) : (
              <ul className="flex flex-col gap-3 px-5 py-4">
                {stats.byType.map((t) => (
                  <li key={t.id}>
                    <div className="flex items-center gap-2 text-[13.5px]">
                      <span className="flex size-6 items-center justify-center rounded-md bg-brand-soft text-brand-dark">
                        {t.type ? <TypeIcon icon={t.type.icon} className="size-3.5" /> : <Package className="size-3.5" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {t.name}
                        {t.type && !t.type.active && <span className="ml-1.5 text-[12px] text-muted">(inactivo)</span>}
                      </span>
                      <span className="tnum font-semibold">{t.count}</span>
                    </div>
                    <div className="mt-1.5 ml-8 h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                      <div className="h-full rounded-full bg-lavanda" style={{ width: `${(t.count / maxTypeCount) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Actualizados recientemente"
              description="Productos activos modificados por última vez."
              action={
                stats.recentProducts.length > 0 && (
                  <LinkButton to="/productos" variant="ghost" size="sm" className="-my-1 -mr-2">
                    Ver todo <ChevronRight aria-hidden />
                  </LinkButton>
                )
              }
            />
            {stats.recentProducts.length === 0 ? (
              <EmptyState
                icon={<Package />}
                title="Todavía no hay productos"
                description="Cargá tus productos para tener sus precios a mano y saber cuándo hay que actualizarlos."
                action={
                  <LinkButton to="/productos" size="sm">
                    Ir a Productos
                  </LinkButton>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {stats.recentProducts.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                    <RefreshCw className="size-3.5 shrink-0 text-lavanda" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium">{p.name}</p>
                      <p className="truncate text-[12.5px] text-muted">
                        {typeName(p.productTypeId)} · {formatRelative(p.updatedAt)}
                      </p>
                    </div>
                    <p className="tnum text-[13.5px] font-medium">
                      {p.finalPrice ? format.money(p.finalPrice) : <span className="text-[12.5px] font-normal text-muted">Sin precio</span>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

function inactiveLabel(n: number): string {
  if (n === 0) return 'Ninguno inactivo'
  return n === 1 ? '1 inactivo' : `${n} inactivos`
}

function StatTile({
  to,
  label,
  value,
  hint,
  tone = 'neutral',
}: {
  to: string
  label: string
  value: number
  hint: ReactNode
  tone?: 'neutral' | 'amber' | 'red'
}) {
  return (
    <Link
      to={to}
      className="group rounded-xl border border-line bg-surface px-4 py-3.5 shadow-xs transition-colors duration-150 hover:border-slate-300"
    >
      <p className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-muted">
        {label}
        <ChevronRight className="size-3.5 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </p>
      <p
        className={cn(
          'tnum mt-1 text-[26px] leading-tight font-semibold tracking-tight',
          tone === 'amber' && 'text-amber-700',
          tone === 'red' && 'text-red-700',
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-[12px] leading-snug text-muted sm:truncate">{hint}</p>
    </Link>
  )
}
