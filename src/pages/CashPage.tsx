import { ArrowDownLeft, ArrowUpRight, Lock, RefreshCw, ShoppingCart } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { fechaAR, pos } from '@/api/pos'
import { useAuth } from '@/auth/AuthContext'
import { LinkButton } from '@/components/home/LinkButton'
import { CashSummaryCards } from '@/components/pos/cash/CashSummaryCards'
import { CloseCashDialog } from '@/components/pos/cash/CloseCashDialog'
import { esHoyAR, fechaLargaAR, horaAR } from '@/components/pos/cash/cashUtils'
import { MovementDialog } from '@/components/pos/cash/MovementDialog'
import { MovementsList } from '@/components/pos/cash/MovementsList'
import { OpenCashCard } from '@/components/pos/cash/OpenCashCard'
import { SaleDetailDialog } from '@/components/pos/cash/SaleDetailDialog'
import { SalesList } from '@/components/pos/cash/SalesList'
import { VoidMovementDialog } from '@/components/pos/cash/VoidMovementDialog'
import { useLiveRefresh } from '@/components/pos/cash/useLiveRefresh'
import { Button, Card, CardHeader, EmptyState, PageHeader } from '@/components/ui/primitives'
import { errorMessage } from '@/hooks/useApp'
import type { CashMovement, CashMovementKind, CashSession, Sale } from '@/types/pos'

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; session: CashSession | null }

export function CashPage() {
  const { isAdmin } = useAuth()
  const [load, setLoad] = useState<Load>({ status: 'loading' })
  const [sales, setSales] = useState<Sale[]>([])
  const [salesLoading, setSalesLoading] = useState(false)
  const [movement, setMovement] = useState<CashMovementKind | null>(null)
  const [closing, setClosing] = useState(false)
  const [selected, setSelected] = useState<Sale | null>(null)
  const [voidingMovement, setVoidingMovement] = useState<CashMovement | null>(null)
  const req = useRef(0)

  const loadSales = useCallback(async (id: string, n: number) => {
    setSalesLoading(true)
    try {
      const list = await pos.ventasDeCaja(id)
      if (n === req.current) setSales(list)
    } catch {
      /* el error de la caja ya se muestra arriba */
    } finally {
      if (n === req.current) setSalesLoading(false)
    }
  }, [])

  const refresh = useCallback(async () => {
    const n = ++req.current
    try {
      const session = await pos.caja()
      if (n !== req.current) return
      setLoad({ status: 'ready', session })
      if (session) await loadSales(session.id, n)
      else setSales([])
    } catch (err) {
      if (n === req.current) setLoad((prev) => (prev.status === 'ready' ? prev : { status: 'error', message: errorMessage(err) }))
    }
  }, [loadSales])

  // Al entrar y cuando cambia el modo (la ganancia y los costos solo llegan en administración).
  useEffect(() => {
    void refresh()
  }, [refresh, isAdmin])
  useLiveRefresh(() => {
    if (!closing && !movement && !voidingMovement) void refresh()
  })

  const setSession = (session: CashSession | null) => {
    setLoad({ status: 'ready', session })
    if (session) void loadSales(session.id, req.current)
  }

  if (load.status === 'loading') {
    return (
      <div>
        <PageHeader title="Caja" />
        <Card>
          <EmptyState icon={<RefreshCw className="animate-spin motion-reduce:animate-none" />} title="Cargando la caja…" />
        </Card>
      </div>
    )
  }
  if (load.status === 'error') {
    return (
      <div>
        <PageHeader title="Caja" />
        <Card>
          <EmptyState
            icon={<RefreshCw />}
            title="No se pudo cargar la caja"
            description={load.message}
            action={
              <Button size="sm" onClick={() => void refresh()}>
                Reintentar
              </Button>
            }
          />
        </Card>
      </div>
    )
  }

  const session = load.session
  if (!session) {
    return (
      <div>
        <PageHeader title="Caja" description="Abrí la caja al empezar el día y cerrala al terminar, con el arqueo del efectivo." />
        <OpenCashCard onOpened={setSession} />
      </div>
    )
  }

  const hoy = fechaAR()
  const abiertaHoy = esHoyAR(session.openedAt, hoy)
  const desde = abiertaHoy ? `hoy a las ${horaAR(session.openedAt)}` : `el ${fechaLargaAR(session.openedAt)} a las ${horaAR(session.openedAt)}`

  return (
    <div>
      <PageHeader
        title="Caja"
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-soft px-2 py-0.5 text-[12.5px] font-medium text-brand-dark">
              <span className="size-1.5 rounded-full bg-brand" aria-hidden /> Abierta
            </span>
            <span>
              Caja N.º {session.number} · abierta {desde}
            </span>
          </span>
        }
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button onClick={() => setMovement('in')} className="max-sm:min-h-11">
              <ArrowDownLeft aria-hidden /> Ingreso de efectivo
            </Button>
            <Button onClick={() => setMovement('out')} className="max-sm:min-h-11">
              <ArrowUpRight aria-hidden /> Retiro o pago
            </Button>
            <Button variant="primary" className="col-span-2 max-sm:min-h-11" onClick={() => setClosing(true)}>
              <Lock aria-hidden /> Cerrar caja
            </Button>
          </div>
        }
      />

      <CashSummaryCards session={session} totalLabel={abiertaHoy ? 'Cobrado hoy' : 'Cobrado en esta caja'} />

      <div className="mt-6 grid grid-cols-1 items-start gap-6 2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Ventas de la caja"
            description={sales.length > 0 ? 'Tocá una venta para ver el detalle.' : undefined}
            action={
              <LinkButton to="/vender" variant="ghost" size="sm" className="-my-1 -mr-2 max-sm:min-h-11">
                <ShoppingCart aria-hidden /> Vender
              </LinkButton>
            }
          />
          <SalesList sales={sales} onOpen={setSelected} loading={salesLoading && sales.length === 0} />
        </Card>
        <Card>
          <CardHeader
            title="Movimientos de efectivo"
            description={isAdmin ? 'Ingresos, retiros y pagos con su motivo. Si uno está mal, anulalo y cargalo de nuevo.' : 'Ingresos, retiros y pagos con su motivo.'}
          />
          <MovementsList session={session} onVoid={isAdmin ? setVoidingMovement : undefined} />
        </Card>
      </div>

      <MovementDialog kind={movement} onClose={() => setMovement(null)} onSaved={setSession} />
      <CloseCashDialog session={session} open={closing} onClose={() => setClosing(false)} onClosed={() => setSession(null)} />
      <VoidMovementDialog movement={voidingMovement} onClose={() => setVoidingMovement(null)} onVoided={setSession} />
      <SaleDetailDialog sale={selected} onClose={() => setSelected(null)} onVoided={() => void refresh()} />
    </div>
  )
}
