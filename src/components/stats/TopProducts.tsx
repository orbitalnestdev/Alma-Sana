import { Table, Td, Th, Tr } from '@/components/ui/table'
import { cantidad, conSigno } from '@/components/pos/cash/cashUtils'
import { useFormat } from '@/hooks/useApp'
import type { StatsProduct } from '@/types/pos'

/** Productos más vendidos: tabla en escritorio, lista en el celular. */
export function TopProducts({ products }: { products: StatsProduct[] }) {
  const format = useFormat()
  return (
    <>
      <Table className="hidden sm:block">
        <thead>
          <tr>
            <Th scope="col" className="w-10">
              <span className="sr-only">Puesto</span>
            </Th>
            <Th scope="col">Producto</Th>
            <Th scope="col" className="text-right">
              Cantidad
            </Th>
            <Th scope="col" className="text-right">
              Vendido
            </Th>
            <Th scope="col" className="text-right">
              Ganancia
            </Th>
          </tr>
        </thead>
        <tbody>
          {products.map((p, i) => (
            <Tr key={`${p.productId ?? p.name}-${i}`}>
              <Td className="tnum text-muted">{i + 1}</Td>
              <Td className="max-w-[260px] truncate font-medium">{p.name}</Td>
              <Td className="tnum text-right whitespace-nowrap">{cantidad(p.quantity, p.mode)}</Td>
              <Td className="tnum text-right font-semibold whitespace-nowrap">{format.money(p.total)}</Td>
              <Td className="tnum text-right whitespace-nowrap text-[#6b5310]">{conSigno(format.money, p.profit)}</Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <ol className="divide-y divide-line sm:hidden">
        {products.map((p, i) => (
          <li key={`${p.productId ?? p.name}-${i}`} className="flex items-start gap-3 px-4 py-3">
            <span className="tnum mt-0.5 w-5 text-[13px] text-muted">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[14px] font-medium">{p.name}</p>
              <p className="tnum text-[12.5px] text-muted">{cantidad(p.quantity, p.mode)}</p>
            </div>
            <div className="text-right">
              <p className="tnum text-[14px] font-semibold">{format.money(p.total)}</p>
              <p className="tnum text-[12.5px] text-[#6b5310]">Ganancia {conSigno(format.money, p.profit)}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}
