import { Bell, CheckCircle2, ChevronRight, CircleAlert, PackageX, RefreshCw, TriangleAlert, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { fechaAR, pos } from '@/api/pos'
import { LOCAL_DATA } from '@/components/pos/ServerOnly'
import { stockLevel } from '@/components/products/stock'
import { cn } from '@/components/ui/primitives'
import { computeProductPrice } from '@/domain/products/pricing'
import { useAppData } from '@/hooks/useApp'
import type { CashSession } from '@/types/pos'
import { iconButtonClass, panelClass, usePopover } from './usePopover'

interface Notice {
  id: string
  tone: 'red' | 'amber' | 'brand'
  icon: LucideIcon
  title: string
  detail: string
  to: string
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many.replace('#', String(n)))

/** "lunes 7/12" en hora de Argentina. */
const fechaLarga = (iso: string) => {
  const parts = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'numeric' }).formatToParts(new Date(iso))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('weekday')} ${get('day')}/${get('month')}`
}

/** Caja abierta (o null). Solo con servidor; se vuelve a consultar al cambiar de pantalla. */
function useOpenCash(): CashSession | null {
  const { pathname } = useLocation()
  const [session, setSession] = useState<CashSession | null>(null)
  useEffect(() => {
    if (LOCAL_DATA) return
    let alive = true
    pos
      .caja()
      .then((s) => alive && setSession(s && s.status === 'open' ? s : null))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [pathname])
  return session
}

/** Avisos armados con lo que ya está cargado: stock, precios y la caja. Nada estimado. */
function useNotices(): Notice[] {
  const data = useAppData()
  const cash = useOpenCash()
  const products = useMemo(() => {
    let out = 0
    let low = 0
    let outdated = 0
    let review = 0
    for (const p of data.products) {
      if (!p.active) continue
      const level = stockLevel(p)
      if (level === 'out') out++
      else if (level === 'low') low++
      const status = computeProductPrice(p, data)
      if (status.kind === 'invalid') review++
      else if (status.outdated) outdated++
    }
    return { out, low, outdated, review }
  }, [data])

  const list: Notice[] = []
  if (cash && fechaAR(new Date(cash.openedAt)) < fechaAR()) {
    list.push({
      id: 'caja',
      tone: 'red',
      icon: Wallet,
      title: `La caja sigue abierta desde el ${fechaLarga(cash.openedAt)}`,
      detail: 'Hacé el arqueo y cerrala antes de seguir vendiendo hoy.',
      to: '/caja',
    })
  }
  if (products.out > 0) {
    list.push({
      id: 'sin-stock',
      tone: 'red',
      icon: PackageX,
      title: plural(products.out, '1 producto sin stock', '# productos sin stock'),
      detail: 'Se pueden seguir vendiendo, pero conviene reponer.',
      to: '/productos?estado=stock-bajo',
    })
  }
  if (products.low > 0) {
    list.push({
      id: 'stock-bajo',
      tone: 'amber',
      icon: TriangleAlert,
      title: plural(products.low, '1 producto con stock bajo', '# productos con stock bajo'),
      detail: 'Llegaron al mínimo que cargaste.',
      to: '/productos?estado=stock-bajo',
    })
  }
  if (products.outdated > 0) {
    list.push({
      id: 'desactualizados',
      tone: 'amber',
      icon: RefreshCw,
      title: plural(products.outdated, '1 precio desactualizado', '# precios desactualizados'),
      detail: 'Cambió un costo o un porcentaje: revisá el precio de venta.',
      to: '/productos?estado=desactualizado',
    })
  }
  if (products.review > 0) {
    list.push({
      id: 'revisar',
      tone: 'brand',
      icon: CircleAlert,
      title: plural(products.review, '1 producto para revisar', '# productos para revisar'),
      detail: 'Les falta un dato para calcular el precio.',
      to: '/productos?estado=revisar',
    })
  }
  return list
}

const toneClass: Record<Notice['tone'], string> = {
  red: 'bg-red-50 text-red-700',
  amber: 'bg-amber-50 text-amber-800',
  brand: 'bg-brand-soft text-brand-dark',
}

/** Campanita con los avisos del local. */
export function Notifications() {
  const notices = useNotices()
  const { open, setOpen, close, triggerRef, panelRef } = usePopover()
  const panelId = useId()
  const headingId = useId()
  const count = notices.length
  const urgent = notices.some((n) => n.tone === 'red')
  const label = count === 0 ? 'Avisos: todo en orden' : `Avisos: ${plural(count, '1 pendiente', '# pendientes')}`

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        className={iconButtonClass}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell />
        {count > 0 && (
          <span
            aria-hidden
            className={cn(
              'tnum absolute top-1.5 right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] leading-none font-semibold ring-2 ring-surface',
              urgent ? 'bg-danger text-white' : 'bg-noche text-white',
            )}
          >
            {count}
          </span>
        )}
      </button>
      {open && (
        <div ref={panelRef} id={panelId} role="dialog" aria-labelledby={headingId} className={cn(panelClass, 'sm:w-[360px]')}>
          <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
            <h2 id={headingId} className="text-[14px] font-semibold tracking-tight">
              Avisos
            </h2>
            {count > 0 && <span className="text-[12.5px] text-muted">{plural(count, '1 pendiente', '# pendientes')}</span>}
          </div>
          {count === 0 ? (
            <div className="flex flex-col items-center px-6 py-8 text-center">
              <span className="mb-2 flex size-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="size-5" aria-hidden />
              </span>
              <p className="text-[14px] font-medium">Todo en orden</p>
              <p className="mt-1 text-[12.5px] text-muted">No hay productos sin stock, precios para actualizar ni cajas viejas abiertas.</p>
            </div>
          ) : (
            <ul className="scroll-fino overflow-y-auto p-1.5">
              {notices.map((n) => (
                <li key={n.id}>
                  <Link
                    to={n.to}
                    onClick={() => close(false)}
                    className="flex min-h-11 items-start gap-3 rounded-lg px-2.5 py-2.5 transition-colors duration-150 hover:bg-slate-50 focus-visible:bg-slate-50"
                  >
                    <span aria-hidden className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg', toneClass[n.tone])}>
                      <n.icon className="size-4" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium text-ink">{n.title}</span>
                      <span className="block text-[12.5px] text-muted">{n.detail}</span>
                    </span>
                    <ChevronRight className="mt-2 size-4 shrink-0 text-slate-400" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
