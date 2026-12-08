import { ChevronDown, LockKeyhole, ShieldCheck, ShieldOff, Store } from 'lucide-react'
import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useAuth } from '@/auth/AuthContext'
import { cn } from '@/components/ui/primitives'
import { panelClass, usePopover } from './usePopover'

/**
 * Chip del modo (Mostrador / Administración) con su menú: entrar o salir de administración y bloquear.
 * Patrón "menu button" de ARIA: flechas, Inicio/Fin, Esc devuelve el foco al chip.
 */
export function ModeMenu() {
  const { isAdmin, requestAdmin, dropAdmin, logout } = useAuth()
  const { open, setOpen, close, triggerRef, panelRef } = usePopover()
  const menuId = useId()
  const items = useRef<Array<HTMLButtonElement | null>>([])
  const focusOnOpen = useRef<'first' | 'last'>('first')

  useEffect(() => {
    if (!open) return
    const list = items.current.filter(Boolean)
    ;(focusOnOpen.current === 'last' ? list[list.length - 1] : list[0])?.focus()
  }, [open])

  const openWith = (where: 'first' | 'last') => {
    focusOnOpen.current = where
    setOpen(true)
  }

  const onMenuKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const list = items.current.filter((x): x is HTMLButtonElement => !!x)
    const i = list.indexOf(document.activeElement as HTMLButtonElement)
    let next: number | null = null
    if (e.key === 'ArrowDown') next = (i + 1) % list.length
    else if (e.key === 'ArrowUp') next = (i - 1 + list.length) % list.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = list.length - 1
    else if (e.key === 'Tab') close(false)
    if (next !== null) {
      e.preventDefault()
      list[next]?.focus()
    }
  }

  const act = (fn: () => unknown) => () => {
    close()
    void fn()
  }

  const label = isAdmin ? 'Administración' : 'Mostrador'
  const actions = [
    isAdmin
      ? { key: 'salir', label: 'Salir de administración', hint: 'Vuelve al modo mostrador', icon: ShieldOff, run: dropAdmin }
      : { key: 'entrar', label: 'Entrar a administración', hint: 'Pide el PIN de administración', icon: ShieldCheck, run: requestAdmin },
    { key: 'bloquear', label: 'Bloquear', hint: 'Pide el PIN para volver a entrar', icon: LockKeyhole, run: logout },
  ]

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close(false) : openWith('first'))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            openWith(e.key === 'ArrowUp' ? 'last' : 'first')
          }
        }}
        className={cn(
          'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium transition-colors duration-150',
          // Celular: solo el ícono, 44 px. Desde sm: chip con punto y texto.
          'size-11 sm:size-auto sm:h-9 sm:pr-2.5 sm:pl-3 sm:text-[13px] max-lg:sm:h-11 pointer-coarse:sm:h-11',
          isAdmin ? 'bg-dorado text-noche hover:bg-crema active:bg-crema' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 active:bg-slate-200',
          open && 'ring-2 ring-lavanda/50',
        )}
      >
        {isAdmin ? <ShieldCheck className="size-5 sm:hidden" aria-hidden /> : <Store className="size-5 sm:hidden" aria-hidden />}
        <span className={cn('hidden size-2 rounded-full sm:block', isAdmin ? 'bg-noche' : 'bg-slate-400')} aria-hidden />
        <span className="sr-only sm:not-sr-only">
          <span className="sr-only">Modo </span>
          {label}
        </span>
        <ChevronDown className={cn('hidden size-3.5 transition-transform duration-200 sm:block', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div ref={panelRef} className={cn(panelClass, 'sm:w-[280px]')}>
          <div className="border-b border-line px-4 py-3">
            <p className="flex items-center gap-2 text-[13.5px] font-semibold">
              <span className={cn('size-2 rounded-full', isAdmin ? 'bg-noche' : 'bg-slate-400')} aria-hidden />
              Modo {label.toLowerCase()}
            </p>
            <p className="mt-0.5 text-[12.5px] text-muted">
              {isAdmin ? 'Podés cambiar precios y porcentajes. Se cierra sola a los 30 minutos sin uso.' : 'Vender, caja y consultar precios. Para cambiar precios, entrá a administración.'}
            </p>
          </div>
          <div id={menuId} role="menu" aria-label={`Modo ${label.toLowerCase()}`} className="p-1.5" onKeyDown={onMenuKey}>
            {actions.map((a, i) => (
              <button
                key={a.key}
                ref={(el) => {
                  items.current[i] = el
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={act(a.run)}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-slate-50 focus:bg-brand-soft focus:outline-none"
              >
                <a.icon className="size-[18px] shrink-0 text-lavanda" strokeWidth={1.75} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-medium text-ink">{a.label}</span>
                  <span className="block text-[12px] text-muted">{a.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
