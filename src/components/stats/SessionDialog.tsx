import { Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { pos } from '@/api/pos'
import { CashReport } from '@/components/pos/cash/CashReport'
import { cashReportHtml } from '@/components/pos/cash/cashReportHtml'
import { SaleDetailDialog } from '@/components/pos/cash/SaleDetailDialog'
import { SalesList } from '@/components/pos/cash/SalesList'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/primitives'
import { errorMessage, useAppData, useFormat } from '@/hooks/useApp'
import type { CashSession, Sale } from '@/types/pos'
import { printHtml } from '@/utils/browser'

/** Detalle de un cierre de caja: resumen, ventas e impresión. */
export function SessionDialog({ session, onClose, onChanged }: { session: CashSession | null; onClose: () => void; onChanged: () => void }) {
  const format = useFormat()
  const { settings } = useAppData()
  return (
    <Dialog
      open={session !== null}
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title={session ? `Caja N.º ${session.number}` : 'Caja'}
      description={session?.status === 'open' ? 'Esta caja sigue abierta.' : 'Resumen del cierre y sus ventas.'}
      footer={
        session && (
          <>
            <Button onClick={() => printHtml(`Cierre de caja N.º ${session.number}`, cashReportHtml(session, settings.businessName, format.money, settings.receipt?.address))}>
              <Printer aria-hidden /> Imprimir cierre
            </Button>
            <Button variant="primary" onClick={onClose}>
              Listo
            </Button>
          </>
        )
      }
    >
      {session && <SessionBody key={session.id} session={session} onChanged={onChanged} />}
    </Dialog>
  )
}

function SessionBody({ session, onChanged }: { session: CashSession; onChanged: () => void }) {
  const [sales, setSales] = useState<Sale[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Sale | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let alive = true
    pos
      .ventasDeCaja(session.id)
      .then((list) => alive && setSales(list))
      .catch((err: unknown) => alive && setError(errorMessage(err)))
    return () => {
      alive = false
    }
  }, [session.id, version])

  return (
    <div className="flex flex-col gap-5">
      <CashReport session={session} />
      <div>
        <h3 className="mb-2 text-[13px] font-semibold">Ventas de esta caja</h3>
        <div className="overflow-hidden rounded-xl border border-line">
          {error ? <p className="px-4 py-3 text-[13px] text-red-700">{error}</p> : <SalesList sales={sales ?? []} loading={sales === null} onOpen={setSelected} />}
        </div>
      </div>
      <SaleDetailDialog
        sale={selected}
        onClose={() => setSelected(null)}
        onVoided={() => {
          setVersion((v) => v + 1)
          onChanged()
        }}
      />
    </div>
  )
}
