import { BarChart3, CreditCard, Package, RefreshCw, Wallet } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { pos } from '@/api/pos'
import { Button, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/primitives'
import { DailyChart } from '@/components/stats/DailyChart'
import { KpiCards } from '@/components/stats/KpiCards'
import { PaymentBars } from '@/components/stats/PaymentBars'
import { PeriodPicker } from '@/components/stats/PeriodPicker'
import { loadPeriod, previousOf, rangeLabel, savePeriod, type Period } from '@/components/stats/periods'
import { SessionDialog } from '@/components/stats/SessionDialog'
import { SessionsTable } from '@/components/stats/SessionsTable'
import { TopProducts } from '@/components/stats/TopProducts'
import { errorMessage } from '@/hooks/useApp'
import type { CashSession, Stats } from '@/types/pos'

interface Data {
  key: string
  stats: Stats
  sessions: CashSession[]
}

export function StatsPage() {
  const [period, setPeriod] = useState<Period>(loadPeriod)
  const [data, setData] = useState<Data | null>(null)
  const [prev, setPrev] = useState<{ key: string; stats: Stats } | null>(null)
  const [error, setError] = useState<{ key: string; message: string } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const req = useRef(0)

  const key = `${period.from}_${period.to}`
  const previous = previousOf(period)

  const load = useCallback(async () => {
    const n = ++req.current
    const k = `${period.from}_${period.to}`
    const p = previousOf(period)
    // El período anterior se pide en paralelo; si falla, las tarjetas igual se muestran sin comparar.
    const prevPromise = pos.estadisticas(p.from, p.to).catch(() => null)
    const result = await Promise.all([pos.estadisticas(period.from, period.to), pos.cajas(period.from, period.to)]).then(
      ([stats, sessions]) => ({ ok: true as const, stats, sessions }),
      (err: unknown) => ({ ok: false as const, message: errorMessage(err) }),
    )
    if (n !== req.current) return
    if (result.ok) {
      setData({ key: k, stats: result.stats, sessions: result.sessions })
      setError(null)
    } else {
      setError({ key: k, message: result.message })
    }
    const prevStats = await prevPromise
    if (prevStats && n === req.current) setPrev({ key: k, stats: prevStats })
  }, [period])

  useEffect(() => {
    void load()
  }, [load])

  const refresh = async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }

  const change = (p: Period) => {
    savePeriod(p)
    setPeriod(p)
  }

  const current = data?.key === key ? data : null
  const stats = current?.stats ?? null
  const prevStats = prev?.key === key ? prev.stats : null
  const sessions = current?.sessions ?? []
  const selected = selectedId ? (sessions.find((s) => s.id === selectedId) ?? null) : null
  const loading = !current && error?.key !== key
  const errorMsg = error?.key === key ? error.message : null
  const hasSales = stats ? stats.salesCount > 0 || stats.voidedCount > 0 : false

  return (
    <div>
      <PageHeader
        title="Estadísticas"
        description="Cuánto se vendió y cuánto se ganó, con los cierres de caja. Las ventas anuladas no cuentan."
        actions={
          <Button size="sm" variant="ghost" onClick={() => void refresh()} disabled={refreshing || loading} aria-label="Actualizar estadísticas">
            <RefreshCw className={refreshing || loading ? 'animate-spin motion-reduce:animate-none' : undefined} aria-hidden /> Actualizar
          </Button>
        }
      />

      <div className="flex flex-col gap-4">
        <PeriodPicker value={period} onChange={change} />

        {errorMsg && !stats ? (
          <Card>
            <EmptyState
              icon={<RefreshCw />}
              title="No se pudieron cargar las estadísticas"
              description={errorMsg}
              action={
                <Button size="sm" onClick={() => void refresh()}>
                  Reintentar
                </Button>
              }
            />
          </Card>
        ) : !stats ? (
          <div role="status" className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy="true" aria-label="Cargando estadísticas">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[104px] animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />
            ))}
          </div>
        ) : (
          <>
            <KpiCards stats={stats} prev={prevStats} prevLabel={previous.label} />
            <p className="-mt-1 text-[12.5px] text-muted">
              Las variaciones comparan con {previous.label}: <span className="first-letter:lowercase">{rangeLabel(previous.from, previous.to).replace(/^Del/, 'del')}</span>.
            </p>

            {!hasSales ? (
              <Card>
                <EmptyState
                  icon={<BarChart3 />}
                  title="Todavía no hay ventas en este período"
                  description="Elegí otro período o, cuando se cobren ventas, las vas a ver acá con su ganancia."
                />
              </Card>
            ) : (
              <>
                {(() => {
                  const payments = (
                    <Card>
                      <CardHeader title="Medios de pago" description="Cómo pagaron los clientes." />
                      {stats.salesCount === 0 ? <EmptyState icon={<CreditCard />} title="Sin cobros en el período" /> : <PaymentBars byMethod={stats.byMethod} />}
                    </Card>
                  )
                  // Un solo día: el gráfico por día no aporta, se muestran solo los medios de pago.
                  if (stats.days.length <= 1) return payments
                  return (
                    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                      <Card>
                        <CardHeader title="Ventas por día" description="Tocá o pasá por una barra para ver el día." />
                        <DailyChart days={stats.days} showProfit />
                      </Card>
                      {payments}
                    </div>
                  )
                })()}

                <Card>
                  <CardHeader title="Productos más vendidos" description="Ordenados por lo vendido en pesos." />
                  {stats.topProducts.length === 0 ? (
                    <EmptyState icon={<Package />} title="No hay productos vendidos en el período" />
                  ) : (
                    <TopProducts products={stats.topProducts} />
                  )}
                </Card>
              </>
            )}

            <Card>
              <CardHeader title="Cierres de caja" description={sessions.length > 0 ? 'Tocá un cierre para ver su detalle.' : undefined} />
              {sessions.length === 0 ? (
                <EmptyState icon={<Wallet />} title="No hay cajas abiertas en este período" description="Acá aparecen las cajas que se abrieron en las fechas elegidas." />
              ) : (
                <SessionsTable sessions={sessions} onOpen={(s) => setSelectedId(s.id)} />
              )}
            </Card>
          </>
        )}
      </div>

      <SessionDialog session={selected} onClose={() => setSelectedId(null)} onChanged={() => void load()} />
    </div>
  )
}
