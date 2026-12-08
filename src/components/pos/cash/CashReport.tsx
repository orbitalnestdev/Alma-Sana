import { Badge, cn } from '@/components/ui/primitives'
import { useFormat } from '@/hooks/useApp'
import { PAYMENT_METHOD_LABELS, type CashSession } from '@/types/pos'
import { diferenciaClase, diferenciaInfo } from './cashReportHtml'
import { fechaHoraAR, margen, METHODS, conSigno } from './cashUtils'

/** Resumen de una caja cerrada (o abierta): lo que se ve al cerrar y en los cierres de estadísticas. */
export function CashReport({ session }: { session: CashSession }) {
  const format = useFormat()
  const s = session.summary
  const dif = diferenciaInfo(session.difference, format.money)
  const marg = margen(s.profit, s.total)

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl bg-noche px-4 py-4 text-crema">
        <p className="text-[12.5px] text-lavanda-claro">Cobrado en la caja N.º {session.number}</p>
        <p className="tnum mt-0.5 text-[30px] leading-tight font-semibold text-dorado">{format.money(s.total)}</p>
        <p className="mt-1 text-[12.5px] text-lavanda-claro">
          {s.salesCount} {s.salesCount === 1 ? 'venta' : 'ventas'}
          {s.voidedCount > 0 && ` · ${s.voidedCount} ${s.voidedCount === 1 ? 'anulada' : 'anuladas'}`}
        </p>
      </div>

      <dl className="divide-y divide-line rounded-xl border border-line text-[13.5px]">
        <Row label="Apertura" value={fechaHoraAR(session.openedAt)} />
        <Row label="Cierre" value={session.closedAt ? fechaHoraAR(session.closedAt) : 'Sigue abierta'} />
        {METHODS.map((m) => (
          <Row key={m} label={PAYMENT_METHOD_LABELS[m]} value={format.money(s.byMethod[m])} />
        ))}
      </dl>

      <dl className="divide-y divide-line rounded-xl border border-line text-[13.5px]">
        <Row label="Fondo inicial" value={format.money(session.openingCash)} />
        <Row label="Efectivo cobrado" value={`+ ${format.money(s.byMethod.cash)}`} />
        <Row label="Ingresos de efectivo" value={`+ ${format.money(s.movementsIn)}`} />
        <Row label="Retiros y pagos" value={`− ${format.money(s.movementsOut)}`} />
        <Row label="Efectivo esperado" value={format.money(s.expectedCash)} strong />
        {session.countedCash !== null && <Row label="Efectivo contado" value={format.money(session.countedCash)} strong />}
        {session.status === 'closed' && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <dt className="text-muted">Diferencia</dt>
            <dd className={cn('tnum font-semibold', diferenciaClase[dif.tone])}>{dif.label}</dd>
          </div>
        )}
      </dl>

      {s.profit !== undefined && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-crema/60 px-3.5 py-3 ring-1 ring-dorado ring-inset">
          <div>
            <p className="text-[13px] font-medium text-[#6b5310]">Ganancia de la caja</p>
            {marg && <p className="text-[12px] text-[#6b5310]">Margen {marg} sobre lo vendido</p>}
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="gold">Administración</Badge>
            <p className="tnum text-[18px] font-semibold text-ink">{conSigno(format.money, s.profit)}</p>
          </div>
        </div>
      )}

      {session.note && (
        <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-[13px] text-muted">
          <span className="font-medium text-ink">Nota: </span>
          {session.note}
        </p>
      )}
    </div>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
      <dt className={strong ? 'font-medium text-ink' : 'text-muted'}>{label}</dt>
      <dd className={cn('tnum text-right', strong && 'font-semibold')}>{value}</dd>
    </div>
  )
}
