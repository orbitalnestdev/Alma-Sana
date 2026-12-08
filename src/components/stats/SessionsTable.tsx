import { fechaAR } from '@/api/pos'
import { Badge, cn } from '@/components/ui/primitives'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { diferenciaClase, diferenciaInfo } from '@/components/pos/cash/cashReportHtml'
import { fechaHoraAR, horaAR, conSigno } from '@/components/pos/cash/cashUtils'
import { useFormat } from '@/hooks/useApp'
import type { CashSession } from '@/types/pos'

/** Cierres de caja del período. Tocando uno se ve su detalle. */
export function SessionsTable({ sessions, onOpen }: { sessions: CashSession[]; onOpen: (s: CashSession) => void }) {
  const format = useFormat()
  const cierre = (s: CashSession) => (s.closedAt ? (fechaAR(new Date(s.closedAt)) === fechaAR(new Date(s.openedAt)) ? horaAR(s.closedAt) : fechaHoraAR(s.closedAt)) : null)
  return (
    <>
      <Table className="hidden md:block">
        <thead>
          <tr>
            <Th scope="col">N.º</Th>
            <Th scope="col">Apertura</Th>
            <Th scope="col">Cierre</Th>
            <Th scope="col" className="text-right">
              Total
            </Th>
            <Th scope="col" className="text-right">
              Diferencia
            </Th>
            <Th scope="col" className="text-right">
              Ganancia
            </Th>
          </tr>
        </thead>
        <tbody>
          {sessions.map((s) => {
            const dif = diferenciaInfo(s.difference, format.money)
            return (
              <Tr key={s.id} onClick={() => onOpen(s)}>
                <Td className="tnum">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpen(s)
                    }}
                    className="rounded font-medium text-brand-dark hover:underline max-lg:-my-2 max-lg:inline-flex max-lg:min-h-11 max-lg:min-w-11 max-lg:items-center pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center"
                    aria-label={`Ver el cierre de la caja N.º ${s.number}`}
                  >
                    {s.number}
                  </button>
                </Td>
                <Td className="tnum whitespace-nowrap text-muted">{fechaHoraAR(s.openedAt)}</Td>
                <Td className="tnum whitespace-nowrap text-muted">{cierre(s) ?? <Badge tone="green">Abierta</Badge>}</Td>
                <Td className="tnum text-right font-semibold whitespace-nowrap">{format.money(s.summary.total)}</Td>
                <Td className={cn('tnum text-right font-medium whitespace-nowrap', diferenciaClase[dif.tone])}>{s.status === 'open' ? '—' : dif.label}</Td>
                <Td className="tnum text-right whitespace-nowrap text-[#6b5310]">{s.summary.profit !== undefined ? conSigno(format.money, s.summary.profit) : '—'}</Td>
              </Tr>
            )
          })}
        </tbody>
      </Table>
      <ul className="divide-y divide-line md:hidden">
        {sessions.map((s) => {
          const dif = diferenciaInfo(s.difference, format.money)
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onOpen(s)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50/70">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium">Caja N.º {s.number}</p>
                  <p className="tnum text-[12.5px] text-muted">
                    {fechaHoraAR(s.openedAt)} → {cierre(s) ?? 'abierta'}
                  </p>
                  <p className={cn('tnum mt-0.5 text-[12.5px] font-medium', diferenciaClase[dif.tone])}>{s.status === 'open' ? 'Sin cerrar' : dif.label}</p>
                </div>
                <div className="text-right">
                  <p className="tnum text-[14px] font-semibold">{format.money(s.summary.total)}</p>
                  {s.summary.profit !== undefined && <p className="tnum text-[12.5px] text-[#6b5310]">Ganancia {conSigno(format.money, s.summary.profit)}</p>}
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
