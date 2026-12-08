import { Search } from 'lucide-react'
import { useId, useMemo, useRef, useState } from 'react'
import { useAppData, useFormat } from '@/hooks/useApp'
import type { Product } from '@/types'
import { ProductThumb } from '../pos/ProductThumb'
import { cn, Input } from '../ui/primitives'

interface Props {
  id: string
  value: string
  onChange: (text: string) => void
  onSelect: (product: Product) => void
  invalid?: boolean
}

const normalize = (s: string) =>
  s
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')

/** Campo de nombre que también busca en el catálogo (combobox accesible). */
export function ProductCombobox({ id, value, onChange, onSelect, invalid }: Props) {
  const { products, productTypes, suppliers } = useAppData()
  const format = useFormat()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()
  const blurTimer = useRef<number | undefined>(undefined)

  const matches = useMemo(() => {
    const q = normalize(value.trim())
    const list = products.filter((p) => p.active)
    if (!q) return list.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6)
    const supplierName = (id: string | null) => (id ? (suppliers.find((s) => s.id === id)?.name ?? '') : '')
    return list
      .filter((p) => normalize(`${p.name} ${p.sku} ${p.category} ${supplierName(p.supplierId)}`).includes(q))
      .slice(0, 8)
  }, [products, suppliers, value])

  const choose = (p: Product) => {
    onSelect(p)
    setOpen(false)
  }

  const typeOf = (id: string) => productTypes.find((t) => t.id === id)
  const typeName = (id: string) => typeOf(id)?.name ?? ''
  const showList = open && matches.length > 0

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <Input
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        placeholder={products.length > 0 ? 'Escribí un nombre o buscá en el catálogo' : 'Por ejemplo: Manzanilla'}
        className="pl-9"
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          blurTimer.current = window.setTimeout(() => setOpen(false), 120)
        }}
        onKeyDown={(e) => {
          if (!showList) {
            if (e.key === 'ArrowDown') setOpen(true)
            return
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(a + 1, matches.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter') {
            const p = matches[active]
            if (p) {
              e.preventDefault()
              choose(p)
            }
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label={value.trim() ? 'Productos del catálogo' : 'Productos recientes'}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-pop"
          onMouseDown={() => window.clearTimeout(blurTimer.current)}
        >
          {!value.trim() && <li role="presentation" aria-hidden className="px-2.5 pt-1.5 pb-1 text-[11.5px] font-medium tracking-wide text-muted uppercase">Recientes</li>}
          {matches.map((p, i) => (
            <li
              key={p.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(p)}
              className={cn('flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5', i === active && 'bg-slate-100')}
            >
              <span aria-hidden className="contents">
                <ProductThumb product={p} type={typeOf(p.productTypeId)} className="size-8 rounded-md" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium">{p.name}</span>
                <span className="block truncate text-[12px] text-muted">
                  {typeName(p.productTypeId)}
                  {p.sku && ` · ${p.sku}`}
                  {p.category && ` · ${p.category}`}
                </span>
              </span>
              {p.finalPrice && <span className="tnum text-[12.5px] text-muted">{format.money(p.finalPrice)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
