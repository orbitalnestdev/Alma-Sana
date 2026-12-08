import { Loader2, Pencil } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Product, SaleMode } from '@/types'
import { Badge, Button, cn } from '../ui/primitives'
import { formatStock, stockLevel, stockUnit, toQuantityInput } from './stock'
import { stockText, type InlineStock, type StockWhere, type Then } from './useInlineStock'

/**
 * Stock editable en la misma lista de productos (tabla de escritorio y tarjetas del celular).
 * "10" fija el stock (ajuste al conteo), "+10" suma (ingreso). Enter guarda, Esc cancela,
 * Tab guarda y pasa al producto siguiente de la lista visible. Solo administración.
 */

/** Región que anuncia el resultado a los lectores de pantalla. */
export function StockAnnouncer({ stock }: { stock: InlineStock }) {
  return (
    <p className="sr-only" role="status" aria-live="polite">
      {stock.announcement}
    </p>
  )
}

function StockBadges({ product }: { product: Pick<Product, 'stock' | 'stockMin'> }) {
  const level = stockLevel(product)
  if (level === 'out') return <Badge tone="red">Sin stock</Badge>
  if (level === 'low') return <Badge tone="amber">Stock bajo</Badge>
  return null
}

/** La cantidad como botón: un clic (o toque) abre la edición. Con "Stock bajo" / "Sin stock" debajo. */
export function StockCellButton({ stock, product, mode, where }: { stock: InlineStock; product: Product; mode: SaleMode | undefined; where: StockWhere }) {
  const pending = stock.saving[product.id]
  const isSaving = pending !== undefined
  const shown = isSaving ? pending : product.stock
  const expanded = stock.editing?.id === product.id && stock.editing.where === where
  const level = stockLevel({ stock: shown, stockMin: product.stockMin })
  const label = isSaving
    ? `Stock de ${product.name}: guardando ${stockText(shown, mode)}`
    : `Stock de ${product.name}: ${stockText(product.stock, mode).replace(/\.$/, '')}. Editar`

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        data-stock-button={`${where}:${product.id}`}
        aria-label={label}
        aria-busy={isSaving || undefined}
        aria-expanded={where === 'card' ? expanded : undefined}
        onClick={() => void stock.open(product, where)}
        className={cn(
          'group -mx-2 inline-flex items-center gap-1.5 rounded-lg px-2 text-left whitespace-nowrap transition-colors duration-150',
          'hover:bg-brand-soft focus-visible:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-lavanda',
          where === 'table' ? 'h-9 w-[5.5rem]' : 'h-11 min-w-[6.5rem]',
          expanded && 'bg-brand-soft ring-1 ring-lavanda ring-inset',
          isSaving && 'cursor-progress',
        )}
      >
        {shown === null ? (
          <span className="text-[17px] leading-none text-muted" aria-hidden>
            ∞
          </span>
        ) : (
          <span className={cn('tnum', level === 'out' && 'text-red-700', isSaving && 'opacity-60')}>{formatStock(shown, mode)}</span>
        )}
        <span className="grid size-4 shrink-0 place-items-center" aria-hidden>
          {isSaving ? (
            <Loader2 className="size-3.5 text-lavanda motion-safe:animate-spin" />
          ) : (
            <Pencil
              className={cn(
                'size-3.5 text-lavanda transition-opacity duration-150',
                'opacity-70 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:group-focus-visible:opacity-100',
              )}
              strokeWidth={1.75}
            />
          )}
        </span>
      </button>
      {shown === null && <span className="sr-only">No controla stock</span>}
      <StockBadges product={{ stock: shown, stockMin: product.stockMin }} />
    </span>
  )
}

/** Campo de edición. En la tabla ocupa el lugar de la cantidad; en el celular abre una franja debajo de los datos. */
export function StockEditor({ stock, product, mode, where }: { stock: InlineStock; product: Product; mode: SaleMode | undefined; where: StockWhere }) {
  const initial = toQuantityInput(product.stock)
  const [value, setValue] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const done = useRef(false)
  const uid = useId()
  const unit = stockUnit(mode)
  const isCard = where === 'card'

  useEffect(() => {
    // Después del pedido de PIN el diálogo devuelve el foco a quien lo abrió: se toma el foco un instante después.
    const t = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: false })
      inputRef.current?.select()
    }, 0)
    return () => window.clearTimeout(t)
  }, [])

  // En la tabla la ayuda flota debajo del campo para no mover las filas. En la última fila va arriba,
  // porque la tabla tiene desplazamiento propio y la cortaría.
  const helpRef = useRef<HTMLParagraphElement | null>(null)
  useLayoutEffect(() => {
    const el = inputRef.current
    const box = el?.closest('.overflow-x-auto')
    if (isCard || !el || !box || !helpRef.current) return
    helpRef.current.dataset.above = String(box.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom < 56)
  }, [isCard])

  const submit = (then: Then) => {
    const err = stock.commit(product, where, value, then)
    if (err) {
      setError(err)
      inputRef.current?.focus()
    } else done.current = true
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      submit('close')
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      done.current = true
      stock.cancel(product, where)
    } else if (e.key === 'Tab') {
      e.preventDefault()
      submit(e.shiftKey ? 'prev' : 'next')
    }
  }

  const onBlur = () => {
    if (done.current) return
    // Salir del campo: si cambió, se guarda; si quedó vacío o igual, se cierra sin mandar nada.
    if (value.trim() === '' || value.trim() === initial) {
      done.current = true
      stock.cancel(product, where, false)
      return
    }
    const err = stock.commit(product, where, value, 'blur')
    if (err) setError(err)
    else done.current = true
  }

  const adding = value.trimStart().startsWith('+')
  const toggleAdd = () => {
    setError(null)
    setValue((v) => {
      const t = v.trim()
      if (t.startsWith('+')) return t.slice(1).trim()
      return `+${t === initial ? '' : t}`
    })
    requestAnimationFrame(() => {
      const el = inputRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    })
  }
  // Los botones de la franja no se llevan el foco: así el campo no "sale" y no se guarda dos veces.
  const keepFocus = { onPointerDown: (e: PointerEvent) => e.preventDefault() }

  const helpId = `${uid}-help`
  const input = (
    <div className={cn('relative', isCard ? 'min-w-0 flex-1' : 'w-[5.5rem]')}>
      <label htmlFor={`${uid}-qty`} className="sr-only">
        Stock de {product.name} en {mode === 'unit' ? 'unidades' : 'kilos'}
      </label>
      <input
        ref={inputRef}
        id={`${uid}-qty`}
        type="text"
        inputMode="decimal"
        enterKeyHint="done"
        autoComplete="off"
        spellCheck={false}
        placeholder={product.stock === null ? '0' : undefined}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={helpId}
        onChange={(e) => {
          setValue(e.target.value)
          setError(null)
        }}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        className={cn(
          'tnum w-full rounded-lg border border-brand-hover bg-surface pr-7 pl-2 text-ink shadow-xs ring-3 ring-brand-hover/15 focus:outline-none',
          'aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/10',
          isCard ? 'h-11 text-[16px]' : 'h-9 text-[13.5px]',
        )}
      />
      <span className={cn('pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-muted', isCard ? 'text-[14px]' : 'text-[12.5px]')} aria-hidden>
        {unit}
      </span>
    </div>
  )

  const help = (
    <p
      ref={helpRef}
      id={helpId}
      className={cn(
        'text-[12px] leading-snug',
        error ? 'font-medium text-danger' : 'text-muted',
        !isCard &&
          'absolute top-10 right-0 z-20 w-max max-w-56 rounded-md bg-surface px-2 py-1 shadow-pop ring-1 ring-line data-[above=true]:top-auto data-[above=true]:bottom-[calc(100%+4px)]',
      )}
    >
      {error ?? (
        <>
          <span className="whitespace-nowrap">10 = queda en 10</span> · <span className="whitespace-nowrap">+10 = suma 10</span>
        </>
      )}
    </p>
  )

  if (!isCard) {
    return (
      <div className="relative -mx-2 inline-flex w-[5.5rem] flex-col items-start gap-1">
        {input}
        <StockBadges product={product} />
        {help}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-brand-soft/70 p-2.5 ring-1 ring-lavanda/40 ring-inset">
      <div className="flex items-center gap-2">
        {input}
        <Button
          type="button"
          className="h-11 shrink-0 px-3 aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white"
          aria-pressed={adding}
          {...keepFocus}
          onClick={toggleAdd}
        >
          + Sumar
        </Button>
        <Button type="button" variant="primary" className="h-11 shrink-0 px-3.5" {...keepFocus} onClick={() => submit('close')}>
          Guardar
        </Button>
      </div>
      <div className="flex items-center justify-between gap-2">
        {help}
        <Button
          type="button"
          variant="ghost"
          className="-my-1.5 h-11 shrink-0 px-2.5"
          {...keepFocus}
          onClick={() => {
            done.current = true
            stock.cancel(product, where)
          }}
        >
          Cancelar
        </Button>
      </div>
    </div>
  )
}
