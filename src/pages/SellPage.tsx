import { ChevronUp, CircleCheck, Loader2, Printer, RefreshCw, Search, ShoppingBasket, Store, Trash2, X } from 'lucide-react'
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { pos } from '@/api/pos'
import { horaAR } from '@/components/pos/cash/cashUtils'
import { ReceiptDialog } from '@/components/pos/Receipt'
import { lineSubtotal, matchesSearch, modeOf, normalize, parseDiscount, apiAmount, useCart, type PricedLine } from '@/components/pos/sell/cart'
import { CheckoutDialog, type CheckoutResult } from '@/components/pos/sell/CheckoutDialog'
import { ClosedCash } from '@/components/pos/sell/OpenCash'
import { ProductCard } from '@/components/pos/sell/ProductCard'
import { CheckoutButton, TicketExtras, TicketLines, TicketPanel, TicketTotals } from '@/components/pos/sell/Ticket'
import { loadPending, savePending, type PendingSale } from '@/components/pos/sell/pendingSale'
import { WeightPicker } from '@/components/pos/sell/WeightPicker'
import { Dialog } from '@/components/ui/dialog'
import { Button, cn, EmptyState, Kbd } from '@/components/ui/primitives'
import { Dec } from '@/domain/pricing/money'
import { errorMessage, useAppData, useFormat, useServices } from '@/hooks/useApp'
import { ServiceError } from '@/services/store'
import type { Product } from '@/types'
import type { CashSession, Sale } from '@/types/pos'
import { TypeIcon } from '@/utils/icons'

type CashState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'closed' } | { status: 'open'; session: CashSession }

const isNetworkError = (e: unknown) => e instanceof Error && e.name === 'NetworkError'

const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches

function messageOf(error: unknown): string {
  return error instanceof Error && error.name === 'NetworkError' ? error.message : errorMessage(error)
}

export function SellPage() {
  const [cash, setCash] = useState<CashState>({ status: 'loading' })

  const [attempt, setAttempt] = useState(0)
  const loadCash = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    let alive = true
    pos
      .caja()
      .then((session) => alive && setCash(session ? { status: 'open', session } : { status: 'closed' }))
      .catch((e: unknown) => alive && setCash({ status: 'error', message: messageOf(e) }))
    return () => {
      alive = false
    }
  }, [attempt])

  if (cash.status === 'loading') {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center gap-2 text-[14px] text-muted" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Preparando la caja…
      </div>
    )
  }
  if (cash.status === 'error') {
    return (
      <EmptyState
        icon={<Store />}
        title="No pudimos ver el estado de la caja"
        description={cash.message}
        action={
          <Button variant="primary" onClick={() => {
            setCash({ status: 'loading' })
            loadCash()
          }}>
            <RefreshCw /> Reintentar
          </Button>
        }
      />
    )
  }
  if (cash.status === 'closed') return <ClosedCash onOpened={(session) => setCash({ status: 'open', session })} />
  return <PointOfSale session={cash.session} onCashLost={loadCash} />
}

function PointOfSale({ session, onCashLost }: { session: CashSession; onCashLost: () => void }) {
  const data = useAppData()
  const services = useServices()
  const format = useFormat()
  const cart = useCart()
  const { add: cartAdd, prune: cartPrune } = cart
  const searchRef = useRef<HTMLInputElement | null>(null)

  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [typeFilter, setTypeFilter] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null)
  const [weighing, setWeighing] = useState<Product | null>(null)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)
  const [sale, setSale] = useState<Sale | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [announce, setAnnounce] = useState('')
  // Cobro que quedó sin respuesta y, si el servidor sí lo guardó, la venta encontrada.
  const [pending, setPending] = useState<PendingSale | null>(loadPending)
  const [recovered, setRecovered] = useState<Sale | null>(null)
  const [recoveredReceipt, setRecoveredReceipt] = useState(false)
  const verifying = useRef<Promise<'saved' | 'missing' | 'unknown'> | null>(null)
  const firstCheck = useRef(true)

  const typesById = useMemo(() => new Map(data.productTypes.map((t) => [t.id, t])), [data.productTypes])
  const products = useMemo(
    () => data.products.filter((p) => p.active).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })),
    [data.products],
  )
  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products])

  // Si un producto del ticket se borró, se desactivó o quedó sin precio, sale del ticket.
  useEffect(() => {
    const valid = new Set(products.filter((p) => p.finalPrice !== null).map((p) => p.id))
    cartPrune(valid)
  }, [products, cartPrune])

  // ── Ticket con precios ──
  const priced: PricedLine[] = useMemo(
    () =>
      cart.state.lines.flatMap((line) => {
        const product = productsById.get(line.productId)
        if (!product || product.finalPrice === null) return []
        const type = typesById.get(product.productTypeId)
        return [{ line, product, type, mode: type?.mode ?? 'unit', subtotal: lineSubtotal(product.finalPrice, line.quantity, data.settings.rounding) }]
      }),
    [cart.state.lines, productsById, typesById, data.settings.rounding],
  )
  const subtotal = priced.reduce((acc, l) => acc.plus(l.subtotal), new Dec(0))
  const discount = parseDiscount(cart.state.discount, subtotal)
  const total = discount.ok ? subtotal.minus(discount.value) : subtotal
  const canCheckout = priced.length > 0 && discount.ok
  const inCart = useMemo(() => new Map(cart.state.lines.map((l) => [l.productId, new Dec(l.quantity)])), [cart.state.lines])
  const countLabel = `${priced.length} ${priced.length === 1 ? 'producto' : 'productos'}`
  const saleItems = useMemo(() => priced.map((l) => ({ productId: l.product.id, quantity: l.line.quantity })), [priced])
  const discountStr = discount.ok ? apiAmount(discount.value) : null
  /** Lo que identifica al ticket para el id idempotente: líneas y descuento. */
  const ticketKey = JSON.stringify({ items: saleItems, discountStr })

  // ── Cobro sin respuesta: ¿el servidor lo guardó? ──
  const clearPending = useCallback(() => {
    savePending(null)
    setPending(null)
  }, [])

  /** Le pregunta al servidor por el id pendiente. Una sola consulta a la vez. */
  const verifyPending = useCallback(
    (p: PendingSale) => {
      if (verifying.current) return verifying.current
      const run = (async () => {
        try {
          const found = await pos.venta(p.id)
          clearPending()
          if (found.status !== 'completed') return 'missing' as const // la anularon desde Caja: no hay nada que avisar
          setRecovered(found)
          setAnnounce(`La venta número ${found.number} sí se guardó.`)
          return 'saved' as const
        } catch (e) {
          if (e instanceof ServiceError && e.code === 'NOT_FOUND') {
            clearPending()
            return 'missing' as const
          }
          return 'unknown' as const // sigue sin conexión: se vuelve a probar más tarde, sin avisar nada
        } finally {
          verifying.current = null
        }
      })()
      verifying.current = run
      return run
    },
    [clearPending],
  )

  // Al volver a Vender con un intento pendiente, y cada vez que el ticket cambia respecto de ese intento.
  useEffect(() => {
    const first = firstCheck.current
    firstCheck.current = false
    if (pending && (first || pending.key !== ticketKey)) void verifyPending(pending)
  }, [pending, ticketKey, verifyPending])

  // Si vuelve internet con un intento pendiente, se consulta enseguida.
  useEffect(() => {
    if (!pending) return
    const onOnline = () => void verifyPending(pending)
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [pending, verifyPending])

  // ── Filtros y búsqueda ──
  const chips = useMemo(() => {
    const typeIds = [...new Set(products.map((p) => p.productTypeId))].filter((id) => typesById.has(id))
    const categories = [...new Set(products.map((p) => p.category.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
    return { types: typeIds.map((id) => typesById.get(id)!), categories }
  }, [products, typesById])

  const filtered = useMemo(() => {
    const tokens = normalize(deferredQuery).split(/\s+/).filter(Boolean)
    const list = products.filter(
      (p) =>
        (!typeFilter || p.productTypeId === typeFilter) &&
        (!categoryFilter || p.category.trim() === categoryFilter) &&
        matchesSearch(p, typesById.get(p.productTypeId)?.name ?? '', tokens),
    )
    // Los que tienen precio primero; los "sin precio" quedan al final, deshabilitados.
    return [...list.filter((p) => p.finalPrice !== null), ...list.filter((p) => p.finalPrice === null)]
  }, [products, deferredQuery, typeFilter, categoryFilter, typesById])

  const focusSearch = useCallback((select = false) => {
    const el = searchRef.current
    if (!el) return
    el.focus()
    if (select) el.select()
  }, [])

  // ── Agregar al ticket ──
  const addUnit = useCallback(
    (p: Product) => {
      cartAdd(p.id, '1')
      setAnnounce(`${p.name} agregado al ticket`)
    },
    [cartAdd],
  )

  const pick = useCallback(
    (p: Product) => {
      if (p.finalPrice === null) return
      if (modeOf(p, data.productTypes) === 'weight') setWeighing(p)
      else addUnit(p)
    },
    [data.productTypes, addUnit],
  )

  const confirmWeight = (p: Product, kg: string) => {
    cart.add(p.id, kg)
    setAnnounce(`${p.name} agregado al ticket`)
    setWeighing(null)
  }

  const skuIndex = useMemo(() => {
    const m = new Map<string, Product>()
    for (const p of products) if (p.sku.trim() && p.finalPrice !== null) m.set(normalize(p.sku), p)
    return m
  }, [products])

  const onSearchChange = (text: string) => {
    setQuery(text)
    // Lector de códigos: si lo escrito es exactamente un código (con números, 4 o más caracteres) y ningún
    // otro código empieza igual, se agrega solo y se limpia el buscador.
    const norm = normalize(text)
    const exact = norm.length >= 4 && /\d/.test(norm) ? skuIndex.get(norm) : undefined
    if (exact && ![...skuIndex.keys()].some((k) => k !== norm && k.startsWith(norm))) {
      pick(exact)
      setQuery('')
    }
  }

  const onSearchEnter = () => {
    const norm = normalize(query)
    if (!norm) return
    const exact = skuIndex.get(norm)
    const first = exact ?? filtered.find((p) => p.finalPrice !== null)
    if (!first) return
    pick(first)
    setQuery('')
  }

  // ── Cobro ──
  const openCheckout = () => {
    if (!canCheckout) return
    setCheckoutError(null)
    setSheetOpen(false)
    setCheckoutOpen(true)
  }

  const confirmCheckout = async (result: CheckoutResult) => {
    if (busy || !discount.ok || discountStr === null) return
    const items = saleItems
    const id = cart.saleIdFor(ticketKey)
    setBusy(true)
    setCheckoutError(null)
    // Si hay un cobro anterior sin respuesta con otro ticket, primero se confirma que no se haya guardado.
    if (pending && pending.id !== id) {
      const r = await verifyPending(pending)
      if (r === 'saved') {
        setBusy(false)
        setCheckoutOpen(false)
        return
      }
    }
    try {
      const done = await pos.vender({
        id,
        items,
        payments: result.payments,
        discount: discountStr,
        cashReceived: result.cashReceived,
        note: cart.state.note.trim(),
      })
      if (pending) clearPending()
      cart.clear()
      setQuery('')
      setCheckoutOpen(false)
      setSale(done)
      setReceiptOpen(true)
      setAnnounce(`Venta registrada. Comprobante número ${done.number}.`)
      try {
        await services.products.reload()
      } catch {
        /* el stock en pantalla se actualiza en la próxima carga */
      }
    } catch (e) {
      if (isNetworkError(e)) {
        // No hubo respuesta: puede haberse guardado. Se anota para consultarlo y no duplicar la venta.
        const p: PendingSale = { id, key: ticketKey, total: apiAmount(total), at: new Date().toISOString() }
        savePending(p)
        setPending(p)
        setCheckoutError('Se cortó la conexión y no sabemos si la venta llegó a guardarse.')
        return
      }
      const msg = messageOf(e)
      setCheckoutError(msg)
      if (/caja/i.test(msg)) onCashLost()
    } finally {
      setBusy(false)
    }
  }

  const closeReceipt = (open: boolean) => {
    setReceiptOpen(open)
    if (!open && isDesktop()) setTimeout(() => focusSearch(), 0)
  }

  // ── Atajos de teclado ──
  const openCheckoutRef = useRef(openCheckout)
  useEffect(() => {
    openCheckoutRef.current = openCheckout
  })
  const anyDialog = checkoutOpen || weighing !== null || receiptOpen || sheetOpen || recovered !== null
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (anyDialog || e.defaultPrevented) return
      const t = e.target as HTMLElement | null
      const editable = !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (e.key === 'F2' || (e.key === '/' && !editable)) {
        e.preventDefault()
        focusSearch(true)
      } else if (e.key === 'F9') {
        e.preventDefault()
        openCheckoutRef.current()
      } else if (!editable && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // Escribir (o pasar el lector) en cualquier lado va al buscador.
        focusSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [anyDialog, focusSearch])

  // En escritorio el cursor arranca en el buscador; en el celular no, para no abrir el teclado.
  useEffect(() => {
    if (isDesktop()) focusSearch()
  }, [focusSearch])

  const ticketProps = {
    lines: priced,
    subtotal,
    discount,
    discountText: cart.state.discount,
    note: cart.state.note,
    total,
    onQuantity: cart.setQuantity,
    onRemove: cart.remove,
    onDiscount: cart.setDiscount,
    onNote: cart.setNote,
    onClear: cart.clear,
  }

  const weighingType = weighing ? typesById.get(weighing.productTypeId) : undefined
  const noProducts = products.length === 0

  return (
    <div className="pb-28 lg:pb-0">
      <h1 className="sr-only">Vender</h1>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section aria-label="Productos" className="min-w-0">
          <div className="sticky top-16 z-10 -mt-3 bg-canvas pt-3 pb-3 lg:-mt-4 lg:pt-4">
            <div className="flex items-center gap-3">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      onSearchEnter()
                    } else if (e.key === 'Escape' && query) {
                      e.preventDefault()
                      setQuery('')
                    }
                  }}
                  placeholder="Buscá un producto o código"
                  aria-label="Buscar producto"
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="search"
                  className="h-14 w-full rounded-xl border border-line bg-surface pr-12 pl-12 lg:pr-24 text-[17px] shadow-xs transition-colors placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                <div className="absolute top-1/2 right-3 flex -translate-y-1/2 items-center gap-1.5">
                  {query ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('')
                        focusSearch()
                      }}
                      aria-label="Borrar búsqueda"
                      className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-slate-100 hover:text-ink"
                    >
                      <X className="size-4.5" aria-hidden />
                    </button>
                  ) : (
                    <span className="hidden lg:inline">
                      <Kbd>F2</Kbd>
                    </span>
                  )}
                </div>
              </div>
              <Link
                to="/caja"
                className="hidden h-14 shrink-0 flex-col justify-center rounded-xl border border-line bg-surface px-3.5 text-[12.5px] leading-tight shadow-xs transition-colors hover:border-slate-300 xl:flex"
                title="Ir a Caja"
              >
                <span className="flex items-center gap-1.5 font-medium text-ink">
                  <span className="size-2 rounded-full bg-brand" aria-hidden /> Caja N.º {session.number}
                </span>
                <span className="text-muted">abierta</span>
              </Link>
            </div>

            {(chips.types.length > 1 || chips.categories.length > 0) && (
              <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]" role="group" aria-label="Filtrar productos">
                <Chip selected={!typeFilter && !categoryFilter} onClick={() => (setTypeFilter(null), setCategoryFilter(null))}>
                  Todos
                </Chip>
                {chips.types.length > 1 &&
                  chips.types.map((t) => (
                    <Chip key={t.id} selected={typeFilter === t.id} onClick={() => setTypeFilter((v) => (v === t.id ? null : t.id))}>
                      <TypeIcon icon={t.icon} className="size-4" />
                      {t.name}
                    </Chip>
                  ))}
                {chips.types.length > 1 && chips.categories.length > 0 && <span className="my-1.5 w-px shrink-0 bg-line" aria-hidden />}
                {chips.categories.map((c) => (
                  <Chip key={c} selected={categoryFilter === c} onClick={() => setCategoryFilter((v) => (v === c ? null : c))}>
                    {c}
                  </Chip>
                ))}
              </div>
            )}
          </div>

          {noProducts ? (
            <div className="rounded-xl border border-dashed border-line bg-surface">
              <EmptyState
                icon={<ShoppingBasket />}
                title="Todavía no hay productos para vender"
                description="Cargalos en Productos con su precio y aparecen acá."
                action={
                  <Link to="/productos" className="inline-flex h-9 items-center rounded-lg bg-brand px-3.5 text-[13.5px] font-medium text-white hover:bg-brand-hover">
                    Ir a Productos
                  </Link>
                }
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface">
              <EmptyState
                icon={<Search />}
                title={deferredQuery ? `No encontramos “${deferredQuery.trim()}”` : 'No hay productos con ese filtro'}
                description="Probá con otra palabra, el código del producto o sacá los filtros."
                action={
                  <Button
                    onClick={() => {
                      setQuery('')
                      setTypeFilter(null)
                      setCategoryFilter(null)
                      focusSearch()
                    }}
                  >
                    Ver todos
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(170px,1fr))] sm:gap-3">
              {filtered.map((p) => (
                <ProductCard key={p.id} product={p} type={typesById.get(p.productTypeId)} inCart={inCart.get(p.id) ?? null} onPick={pick} />
              ))}
            </div>
          )}
        </section>

        <aside aria-label="Ticket en curso" className="hidden lg:sticky lg:top-20 lg:block lg:h-[calc(100dvh-6rem)]">
          <TicketPanel {...ticketProps} canCheckout={canCheckout} onCheckout={openCheckout} />
        </aside>
      </div>

      {/* Celular y tablet: barra fija con el ticket */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-noche-borde bg-noche px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-label={priced.length ? `Ver el ticket: ${countLabel}, total ${format.money(total)}` : 'Ver el ticket (vacío)'}
            className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-noche-alto"
          >
            <span className="relative flex size-10 shrink-0 items-center justify-center rounded-lg bg-noche-alto text-lavanda-claro">
              <ShoppingBasket className="size-5" aria-hidden />
              {priced.length > 0 && (
                <span className="tnum absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-dorado px-1 text-[11.5px] font-bold text-noche">
                  {priced.length}
                </span>
              )}
            </span>
            {priced.length ? (
              <span className="tnum flex min-w-0 flex-1 flex-col leading-tight">
                <span className="truncate text-[12.5px] text-lavanda-claro">{countLabel} · ver ticket</span>
                <span className="text-[20px] font-semibold tracking-tight text-crema">{format.money(total)}</span>
              </span>
            ) : (
              <span className="min-w-0 flex-1 text-[13.5px] text-lavanda-claro">Tocá un producto para empezar</span>
            )}
            {priced.length > 0 && <ChevronUp className="size-5 shrink-0 text-lavanda-medio" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={openCheckout}
            disabled={!canCheckout}
            className="h-12 shrink-0 rounded-xl bg-dorado px-5 text-[16px] font-semibold text-noche shadow-xs transition-colors hover:bg-crema disabled:cursor-not-allowed disabled:bg-noche-alto disabled:text-lavanda-medio disabled:shadow-none"
          >
            Cobrar
          </button>
        </div>
      </div>

      <Dialog
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Ticket"
        description={priced.length ? countLabel : 'Todavía no agregaste productos.'}
        footer={
          <div className="flex w-full flex-col gap-3">
            <TicketTotals subtotal={subtotal} discount={discount} total={total} size="md" />
            <CheckoutButton disabled={!canCheckout} onClick={openCheckout} showKbd={false} />
          </div>
        }
      >
        <div className="-mx-5 -my-4">
          <TicketLines lines={priced} onQuantity={cart.setQuantity} onRemove={cart.remove} />
          {priced.length > 0 && (
            <div className="border-t border-line px-5 py-3">
              <TicketExtras {...ticketProps} />
              <button type="button" onClick={cart.clear} className="mt-2 inline-flex min-h-11 items-center rounded px-1 py-1 text-[13px] text-muted hover:text-danger hover:underline">
                Vaciar ticket
              </button>
            </div>
          )}
        </div>
      </Dialog>

      <WeightPicker
        product={weighing}
        type={weighingType}
        inCartKg={weighing ? (cart.state.lines.find((l) => l.productId === weighing.id)?.quantity ?? null) : null}
        onOpenChange={(o) => {
          if (!o) setWeighing(null)
        }}
        onConfirm={confirmWeight}
      />

      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        total={total}
        itemsLabel={countLabel}
        busy={busy}
        error={checkoutError}
        onConfirm={(r) => void confirmCheckout(r)}
      />

      <ReceiptDialog sale={sale} open={receiptOpen} onOpenChange={closeReceipt} justSold />

      <Dialog
        open={recovered !== null}
        onOpenChange={(o) => {
          if (!o) setRecovered(null)
        }}
        size="sm"
        title={recovered ? `La venta N.º ${recovered.number} sí se guardó` : 'La venta sí se guardó'}
        description="Se había cortado la conexión al cobrar, pero la venta quedó registrada. No la cobres de nuevo."
        footer={
          <div className="flex w-full flex-col gap-2">
            <Button
              variant="primary"
              className="h-12 text-[15px] font-semibold"
              onClick={() => {
                cart.clear()
                setRecovered(null)
                setAnnounce('Ticket vacío.')
                if (isDesktop()) setTimeout(() => focusSearch(), 0)
              }}
            >
              <Trash2 aria-hidden /> Vaciar ticket
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button className="h-11" onClick={() => setRecoveredReceipt(true)}>
                <Printer aria-hidden /> Ver comprobante
              </Button>
              <Button variant="ghost" className="h-11" onClick={() => setRecovered(null)}>
                Es otra venta
              </Button>
            </div>
          </div>
        }
      >
        {recovered && (
          <div className="flex items-center gap-3 rounded-xl bg-brand-soft px-4 py-3 text-brand-dark">
            <CircleCheck className="size-6 shrink-0" aria-hidden />
            <div className="tnum min-w-0">
              <p className="text-[20px] leading-tight font-semibold">{format.money(recovered.total)}</p>
              <p className="text-[13px]">
                Comprobante N.º {recovered.number} · guardada a las {horaAR(recovered.createdAt)}
              </p>
            </div>
          </div>
        )}
      </Dialog>
      <ReceiptDialog sale={recovered} open={recoveredReceipt && recovered !== null} onOpenChange={setRecoveredReceipt} primaryLabel="Cerrar" justSold={false} />
    </div>
  )
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full lg:h-10 border px-4 text-[13.5px] font-medium whitespace-nowrap transition-colors duration-150',
        selected ? 'border-noche bg-noche text-crema' : 'border-line bg-surface text-ink hover:border-slate-300 hover:bg-slate-50',
      )}
    >
      {children}
    </button>
  )
}
