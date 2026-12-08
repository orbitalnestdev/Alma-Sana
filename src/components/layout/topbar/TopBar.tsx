import { CircleHelp, Menu, ShoppingBag } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useSupport } from '@/components/support/SupportProvider'
import { cn, Tooltip } from '@/components/ui/primitives'
import { titleForPath } from '../navigation'
import { CommandSearch } from './CommandSearch'
import { ModeMenu } from './ModeMenu'
import { Notifications } from './Notifications'
import { iconButtonClass } from './usePopover'

/**
 * Barra superior: [☰] Sección / Pantalla · buscador centrado · avisos, ayuda, modo y Vender.
 * En Vender no hay buscador (la pantalla tiene el suyo) ni botón Vender.
 */
export function TopBar({ onOpenMenu, showMenuButton }: { onOpenMenu: () => void; showMenuButton: boolean }) {
  const { pathname } = useLocation()
  const { section, label } = titleForPath(pathname)
  const { open: openSupport } = useSupport()
  const enVenta = pathname.startsWith('/vender')

  return (
    <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-1 border-b border-line bg-surface/85 px-2 backdrop-blur-md sm:gap-3 sm:px-6">
      {/* En el celular el menú está en "Más" de la barra inferior; en Vender (sin esa barra), acá. */}
      {showMenuButton && (
        <button type="button" className={`${iconButtonClass} lg:hidden`} onClick={onOpenMenu} aria-label="Abrir menú">
          <Menu />
        </button>
      )}
      <div className={cn('min-w-0 flex-1 basis-0 sm:pl-0', showMenuButton ? 'pl-1' : 'pl-2 lg:pl-0')}>
        <p className="flex min-w-0 items-center gap-1.5 text-[13.5px]">
          <span className="hidden shrink-0 text-muted xl:inline">{section}</span>
          <span className="hidden text-slate-300 xl:inline" aria-hidden>
            /
          </span>
          <span className="truncate font-medium max-lg:text-[15px]">{label}</span>
        </p>
      </div>

      {!enVenta && <CommandSearch />}

      <div className="flex flex-1 basis-0 items-center justify-end gap-1 sm:gap-1.5">
        <Notifications />
        <Tooltip content="Ayuda y soporte" side="bottom">
          <button type="button" className={iconButtonClass} aria-label="Ayuda y soporte" onClick={() => openSupport()}>
            <CircleHelp />
          </button>
        </Tooltip>
        <ModeMenu />
        {!enVenta && (
          <Link
            to="/vender"
            className="ml-1.5 hidden h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-[13.5px] font-medium text-white shadow-xs transition-colors hover:bg-brand-hover active:bg-brand-dark lg:inline-flex"
          >
            <ShoppingBag className="size-4" aria-hidden />
            Vender
          </Link>
        )}
      </div>
    </header>
  )
}
