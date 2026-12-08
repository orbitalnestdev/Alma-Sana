import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowLeft, CornerDownLeft, Search, X } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ProductThumb } from '@/components/pos/ProductThumb'
import { formatStock, stockLevel } from '@/components/products/stock'
import { useSupport } from '@/components/support/SupportProvider'
import { cn, Kbd } from '@/components/ui/primitives'
import { useAppData, useFormat } from '@/hooks/useApp'
import type { Product } from '@/types'
import { searchCommands, type CommandItem } from './commands'
import { iconButtonClass } from './usePopover'

const DESKTOP = '(min-width: 768px)'
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

const isEditable = (el: EventTarget | null) => {
  const t = el as HTMLElement | null
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
}
const dialogOpen = () => !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')

/** Estado compartido por el campo de escritorio y la búsqueda a pantalla completa del celular. */
function useCommandSearch(onDone: () => void) {
  const data = useAppData()
  const navigate = useNavigate()
  const support = useSupport()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const groups = useMemo(() => searchCommands(query, data), [query, data])
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups])
  const current = Math.min(active, Math.max(flat.length - 1, 0))

  const choose = useCallback(
    (item: CommandItem) => {
      onDone()
      setQuery('')
      setActive(0)
      if (item.kind === 'product') navigate(`/productos?editar=${encodeURIComponent(item.product.id)}`)
      else if (item.kind === 'screen') navigate(item.to)
      else if (item.id === 'vender') navigate('/vender')
      else if (item.id === 'nuevo-producto') navigate('/productos?editar=nuevo')
      else if (item.id === 'caja') navigate('/caja')
      else support.open()
    },
    [navigate, onDone, support],
  )

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive(flat.length ? (current + 1) % flat.length : 0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(flat.length ? (current - 1 + flat.length) % flat.length : 0)
    } else if (e.key === 'Enter') {
      const item = flat[current]
      if (item) {
        e.preventDefault()
        choose(item)
      }
    }
  }

  return {
    query,
    setQuery: (q: string) => {
      setQuery(q)
      setActive(0)
    },
    groups,
    flat,
    active: current,
    setActive,
    choose,
    onKeyDown,
  }
}

type Search = ReturnType<typeof useCommandSearch>

function ProductOption({ product }: { product: Product }) {
  const { productTypes } = useAppData()
  const format = useFormat()
  const type = productTypes.find((t) => t.id === product.productTypeId)
  const mode = type?.mode
  const level = stockLevel(product)
  return (
    <>
      <span aria-hidden className="contents">
        <ProductThumb product={product} type={type} className="size-9 rounded-md" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-ink">{product.name}</span>
        <span className="block truncate text-[12.5px] text-muted">
          {product.finalPrice ? (
            <>
              <span className="tnum font-medium text-brand-dark">{format.money(product.finalPrice)}</span> {mode === 'weight' ? 'por kg' : 'c/u'}
            </>
          ) : (
            'Sin precio guardado'
          )}
          {type && ` · ${type.name}`}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end text-[12px] leading-tight">
        {level === 'untracked' || product.stock === null ? (
          <span className="text-muted">Sin control de stock</span>
        ) : (
          <>
            <span className={cn('tnum', level === 'out' ? 'font-medium text-red-700' : 'text-slate-700')}>{formatStock(product.stock, mode)}</span>
            {level === 'out' && <span className="font-medium text-red-700">Sin stock</span>}
            {level === 'low' && <span className="font-medium text-amber-800">Stock bajo</span>}
          </>
        )}
      </span>
    </>
  )
}

/** Lista de resultados (listbox con grupos). */
function Results({ search, listId, className }: { search: Search; listId: string; className?: string }) {
  const { groups, flat, active, setActive, choose, query } = search
  const activeRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const offsets = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.items.length, 0))
  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {query.trim() ? (flat.length === 0 ? 'Sin resultados' : flat.length === 1 ? '1 resultado' : `${flat.length} resultados`) : ''}
      </p>
      {flat.length === 0 ? (
        <div className={cn('px-4 py-8 text-center', className)}>
          <p className="text-[13.5px] font-medium">No encontramos “{query.trim()}”</p>
          <p className="mt-1 text-[12.5px] text-muted">Probá con otra palabra, el SKU o la categoría.</p>
        </div>
      ) : (
        <div id={listId} role="listbox" aria-label="Resultados de la búsqueda" className={cn('scroll-fino overflow-y-auto p-1.5', className)}>
          {groups.map((g, gi) => (
            <div key={g.id} role="group" aria-labelledby={`${listId}-${g.id}`} className="pb-1">
              <div id={`${listId}-${g.id}`} role="presentation" className="px-2.5 pt-2 pb-1 text-[11px] font-medium tracking-[0.08em] text-muted uppercase">
                {g.label}
              </div>
              {g.items.map((item, ii) => {
                const i = (offsets[gi] ?? 0) + ii
                const selected = i === active
                return (
                  <div
                    key={item.key}
                    id={`${listId}-o${i}`}
                    ref={selected ? activeRef : undefined}
                    role="option"
                    aria-selected={selected}
                    onMouseMove={() => !selected && setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(item)}
                    className={cn(
                      'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5',
                      selected ? 'bg-brand-soft' : 'hover:bg-slate-50',
                    )}
                  >
                    {item.kind === 'product' ? (
                      <ProductOption product={item.product} />
                    ) : (
                      <>
                        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-lavanda">
                          <item.icon className="size-[18px]" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium text-ink">{item.label}</span>
                          <span className="block truncate text-[12.5px] text-muted">{item.kind === 'screen' ? item.section : item.hint}</span>
                        </span>
                      </>
                    )}
                    {selected && <CornerDownLeft className="hidden size-4 shrink-0 text-brand-dark md:block" aria-hidden />}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function comboboxProps(search: Search, listId: string, open: boolean) {
  // Sin resultados no hay lista: el combobox queda cerrado y el aviso "Sin resultados" se anuncia aparte.
  const expanded = open && search.flat.length > 0
  return {
    role: 'combobox' as const,
    'aria-expanded': expanded,
    'aria-controls': expanded ? listId : undefined,
    'aria-autocomplete': 'list' as const,
    'aria-activedescendant': expanded ? `${listId}-o${search.active}` : undefined,
    autoComplete: 'off',
    autoCorrect: 'off',
    spellCheck: false,
    enterKeyHint: 'go' as const,
    value: search.query,
  }
}

/**
 * Buscador de la barra superior (paleta de comandos): productos, pantallas y acciones.
 * Escritorio: campo centrado con resultados desplegables. Celular: lupa que abre la búsqueda a pantalla completa.
 * Se abre con Ctrl+K / Cmd+K o con "/" fuera de un campo.
 */
export function CommandSearch() {
  const [open, setOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const listId = useId()
  const sheetListId = useId()
  const closeInline = useCallback(() => {
    setOpen(false)
    inputRef.current?.blur()
  }, [])
  const closeSheet = useCallback(() => setSheetOpen(false), [])
  const inline = useCommandSearch(closeInline)
  const sheet = useCommandSearch(closeSheet)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const combo = (e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey
      const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditable(e.target)
      if (!combo && !slash) return
      if (e.defaultPrevented || (dialogOpen() && !sheetOpen)) return
      e.preventDefault()
      if (window.matchMedia(DESKTOP).matches) {
        inputRef.current?.focus()
        inputRef.current?.select()
        setOpen(true)
      } else {
        setSheetOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheetOpen])

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [open])

  return (
    <>
      {/* Escritorio */}
      <div ref={wrapRef} className="relative hidden w-full max-w-[440px] min-w-[200px] flex-[0_1_440px] md:block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          ref={inputRef}
          type="text"
          aria-label="Buscar productos, pantallas o acciones"
          placeholder="Buscar productos, pantallas…"
          {...comboboxProps(inline, listId, open)}
          onChange={(e) => {
            inline.setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={(e) => {
            if (!wrapRef.current?.contains(e.relatedTarget as Node)) setOpen(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              if (inline.query) inline.setQuery('')
              else closeInline()
              return
            }
            if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) setOpen(true)
            inline.onKeyDown(e)
          }}
          className="h-10 w-full rounded-lg border border-line bg-slate-50 pr-16 pl-9 text-[13.5px] text-ink max-lg:h-11 max-lg:text-base pointer-coarse:h-11 pointer-coarse:text-base transition-colors duration-150 placeholder:text-muted hover:border-slate-300 focus:border-brand-hover focus:bg-surface focus:ring-3 focus:ring-brand-hover/15 focus:outline-none"
        />
        <span className="pointer-events-none absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-0.5" aria-hidden>
          <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
          <Kbd>K</Kbd>
        </span>
        {open && (
          <div className="anim-overlay absolute inset-x-0 top-full z-40 mt-2 flex max-h-[min(560px,calc(100dvh-96px))] min-w-[380px] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
            <Results search={inline} listId={listId} className="min-h-0 flex-1" />
            <div className="flex items-center gap-3 border-t border-line bg-slate-50 px-3 py-2 text-[12px] text-muted" aria-hidden>
              <span>
                <Kbd>↑</Kbd> <Kbd>↓</Kbd> moverse
              </span>
              <span>
                <Kbd>Enter</Kbd> abrir
              </span>
              <span>
                <Kbd>Esc</Kbd> cerrar
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Celular: lupa y búsqueda a pantalla completa */}
      <button type="button" className={cn(iconButtonClass, 'md:hidden')} aria-label="Buscar" aria-haspopup="dialog" onClick={() => setSheetOpen(true)}>
        <Search />
      </button>
      <DialogPrimitive.Root open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Content
            className="anim-overlay fixed inset-0 z-50 flex flex-col bg-surface focus:outline-none"
            onOpenAutoFocus={(e) => {
              e.preventDefault()
              document.getElementById(`${sheetListId}-input`)?.focus()
            }}
          >
            <DialogPrimitive.Title className="sr-only">Buscar</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Buscá productos, pantallas o acciones.</DialogPrimitive.Description>
            <div className="flex h-16 shrink-0 items-center gap-1 border-b border-line px-2">
              <DialogPrimitive.Close asChild>
                <button type="button" className={iconButtonClass} aria-label="Volver">
                  <ArrowLeft />
                </button>
              </DialogPrimitive.Close>
              <div className="relative min-w-0 flex-1">
                <input
                  id={`${sheetListId}-input`}
                  type="search"
                  aria-label="Buscar productos, pantallas o acciones"
                  placeholder="Buscar productos, pantallas…"
                  {...comboboxProps(sheet, sheetListId, true)}
                  onChange={(e) => sheet.setQuery(e.target.value)}
                  onKeyDown={sheet.onKeyDown}
                  className="h-11 w-full rounded-lg border border-line bg-slate-50 pr-11 pl-3 text-[16px] text-ink placeholder:text-muted focus:border-brand-hover focus:bg-surface focus:ring-3 focus:ring-brand-hover/15 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {sheet.query && (
                  <button
                    type="button"
                    aria-label="Borrar búsqueda"
                    onClick={() => {
                      sheet.setQuery('')
                      document.getElementById(`${sheetListId}-input`)?.focus()
                    }}
                    className="absolute top-0 right-0 flex size-11 items-center justify-center rounded-lg text-slate-500 hover:text-ink"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            </div>
            <Results search={sheet} listId={sheetListId} className="min-h-0 flex-1 pb-[env(safe-area-inset-bottom)]" />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  )
}
