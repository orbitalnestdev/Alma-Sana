import { Calculator, Menu, Package, ShoppingBag, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { cn } from '../ui/primitives'

const TABS: Array<{ to: string; label: string; icon: LucideIcon }> = [
  { to: '/vender', label: 'Vender', icon: ShoppingBag },
  { to: '/caja', label: 'Caja', icon: Wallet },
  { to: '/calculadora', label: 'Calculadora', icon: Calculator },
  { to: '/productos', label: 'Productos', icon: Package },
]

/** Alto de la barra sin el borde inferior del teléfono. El contenido deja este espacio libre abajo. */
export const TAB_BAR_HEIGHT = '3.5rem'

const TEXT_INPUT = /^(text|search|email|tel|url|number|password|date|datetime-local|month|time|week)$/

/** ¿Hay un campo de texto con el foco? Entonces el teclado del teléfono está abierto. */
function useTyping() {
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const check = () => {
      const el = document.activeElement
      setTyping(
        !!el &&
          ((el instanceof HTMLInputElement && TEXT_INPUT.test(el.type) && !el.classList.contains('sr-only')) ||
            el instanceof HTMLTextAreaElement ||
            (el instanceof HTMLElement && el.isContentEditable)),
      )
    }
    // Al salir de un campo el foco pasa un instante por <body>: se mira en el próximo ciclo.
    const later = () => setTimeout(check, 0)
    document.addEventListener('focusin', check)
    document.addEventListener('focusout', later)
    return () => {
      document.removeEventListener('focusin', check)
      document.removeEventListener('focusout', later)
    }
  }, [])
  return typing
}

/**
 * Navegación inferior del celular y la tablet: lo que más usa la vendedora, al alcance del pulgar.
 * "Más" abre el menú completo. Se oculta mientras se escribe (el teclado la empujaría sobre el campo).
 * En Vender no se muestra: esa pantalla tiene su propia barra con el total y Cobrar.
 */
export function MobileTabBar({ onOpenMenu, menuOpen }: { onOpenMenu: () => void; menuOpen: boolean }) {
  const { pathname } = useLocation()
  const typing = useTyping()
  const inTabs = TABS.some((t) => pathname.startsWith(t.to))

  return (
    <nav
      aria-label="Navegación inferior"
      className={cn(
        'no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur-md lg:hidden',
        typing && 'hidden',
      )}
    >
      <ul className="mx-auto grid h-14 max-w-xl grid-cols-5">
        {TABS.map((tab) => (
          <li key={tab.to}>
            <NavLink to={tab.to} className="group flex h-full flex-col items-center justify-center gap-0.5 text-[11.5px] font-medium text-slate-600 aria-[current=page]:text-brand-dark">
              <TabIcon icon={tab.icon} />
              <span className="max-w-full truncate px-0.5">{tab.label}</span>
            </NavLink>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onOpenMenu}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            data-current={!inTabs || undefined}
            className="group flex h-full w-full flex-col items-center justify-center gap-0.5 text-[11.5px] font-medium text-slate-600 data-current:text-brand-dark"
          >
            <TabIcon icon={Menu} />
            <span>Más</span>
          </button>
        </li>
      </ul>
    </nav>
  )
}

function TabIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span
      className={cn(
        'flex h-7 w-14 items-center justify-center rounded-full text-lavanda transition-colors duration-150',
        'group-active:bg-slate-200/70 group-aria-[current=page]:bg-brand-soft group-aria-[current=page]:text-brand-dark group-data-current:bg-brand-soft group-data-current:text-brand-dark',
      )}
    >
      <Icon className="size-[22px]" strokeWidth={1.75} aria-hidden />
    </span>
  )
}
