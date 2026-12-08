import { ChevronRight, Receipt } from 'lucide-react'
import { Badge, cn, EmptyState } from '@/components/ui/primitives'
import { Table, Td, Th, Tr } from '@/components/ui/table'
import { useFormat } from '@/hooks/useApp'
import { PAYMENT_METHOD_LABELS, type Sale } from '@/types/pos'
import { horaAR, resumenProductos } from './cashUtils'

function Pagos({ sale }: { sale: Sale }) {
  return (
    <span className="flex flex-wrap gap-1">
      {sale.payments.map((p) => (
        <Badge key={p.method} tone={p.method === 'cash' ? 'neutral' : 'blue'}>
          {PAYMENT_METHOD_LABELS[p.method]}
        </Badge>
      ))}
    </span>
  )
}

/** Ventas de una caja: tabla en escritorio, tarjetas en el celular. */
export function SalesList({ sales, onOpen, loading }: { sales: Sale[]; onOpen: (s: Sale) => void; loading?: boolean }) {
  const format = useFormat()
  if (sales.length === 0) {
    return (
      <EmptyState
        icon={<Receipt />}
        title={loading ? 'Cargando ventas…' : 'Todavía no hay ventas en esta caja'}
        description={loading ? undefined : 'Cada venta que se cobre aparece acá, con su detalle.'}
      />
    )
  }
  return (
    <>
      <Table className="hidden md:block">
        <thead>
          <tr>
            <Th scope="col">N.º</Th>
            <Th scope="col">Hora</Th>
            <Th scope="col">Productos</Th>
            <Th scope="col">Pago</Th>
            <Th scope="col" className="text-right">
              Total
            </Th>
            <Th scope="col">
              <span className="sr-only">Estado</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {sales.map((s) => {
            const voided = s.status === 'voided'
            return (
              <Tr key={s.id} onClick={() => onOpen(s)} className={cn(voided && 'text-muted')}>
                <Td className="tnum w-20">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpen(s)
                    }}
                    className="rounded font-medium text-brand-dark hover:underline max-lg:-my-2 max-lg:inline-flex max-lg:min-h-11 max-lg:min-w-11 max-lg:items-center pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center"
                    aria-label={`Ver la venta N.º ${s.number}`}
                  >
                    {s.number}
                  </button>
                </Td>
                <Td className="tnum w-20 text-muted">{horaAR(s.createdAt)}</Td>
                <Td className="max-w-[320px]">
                  <span className={cn('block truncate', voided && 'line-through')}>{resumenProductos(s.items)}</span>
                </Td>
                <Td>
                  <Pagos sale={s} />
                </Td>
                <Td className={cn('tnum text-right font-semibold whitespace-nowrap', voided && 'font-normal line-through')}>{format.money(s.total)}</Td>
                <Td className="w-28 text-right">{voided ? <Badge tone="red">Anulada</Badge> : <ChevronRight className="ml-auto size-4 text-slate-400" aria-hidden />}</Td>
              </Tr>
            )
          })}
        </tbody>
      </Table>

      <ul className="divide-y divide-line md:hidden">
        {sales.map((s) => {
          const voided = s.status === 'voided'
          return (
            <li key={s.id}>
              <button type="button" onClick={() => onOpen(s)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/70" aria-label={`Venta N.º ${s.number}, ${format.money(s.total)}${voided ? ', anulada' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className={cn('truncate text-[14px] font-medium', voided && 'text-muted line-through')}>{resumenProductos(s.items)}</p>
                  <p className="tnum mt-0.5 text-[12.5px] text-muted">
                    N.º {s.number} · {horaAR(s.createdAt)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <Pagos sale={s} />
                    {voided && <Badge tone="red">Anulada</Badge>}
                  </div>
                </div>
                <p className={cn('tnum text-[15px] font-semibold whitespace-nowrap', voided && 'font-normal text-muted line-through')}>{format.money(s.total)}</p>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
