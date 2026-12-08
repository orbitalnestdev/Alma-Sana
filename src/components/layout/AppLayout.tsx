import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronDown, ChevronsLeft, ChevronsRight, Lock, X } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { SupportProvider } from '@/components/support/SupportProvider'
import { useAuth } from '@/auth/AuthContext'
import { useAppData } from '@/hooks/useApp'
import { cn, Tooltip } from '../ui/primitives'
import { MobileTabBar, TAB_BAR_HEIGHT } from './MobileTabBar'
import { NAV_SECTIONS, titleForPath } from './navigation'
import { TopBar } from './topbar/TopBar'

const COLLAPSE_KEY = 'almasana:ui:sidebar-collapsed'

function Brand({ collapsed }: { collapsed: boolean }) {
  const { settings } = useAppData()
  return (
    <Link to="/vender" className={cn('flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg', collapsed && 'justify-center')}>
      {/* Isotipo blanco sobre la lavanda de la marca, como en el logo */}
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lavanda shadow-xs">
        <img src="/marca/isotipo-blanco.png" alt="" width={26} height={26} className="size-[26px]" />
      </span>
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block text-[15px] font-semibold tracking-tight text-brand-dark">Alma Sana</span>
          <span className="block truncate text-[12px] text-muted">
            {settings.businessName === 'Alma Sana Holística' ? 'Gestión del local' : settings.businessName}
          </span>
          <span className="sr-only">, ir a Vender</span>
        </span>
      )}
      {collapsed && <span className="sr-only">Alma Sana, ir a Vender</span>}
    </Link>
  )
}

const ADMIN_OPEN_KEY = 'almasana:ui:admin-abierto'

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { isAdmin } = useAuth()
  const location = useLocation()
  const enAdmin = location.pathname.startsWith('/admin')
  // "Administración" se pliega: son pantallas de uso ocasional y así el menú entra sin barra de desplazamiento.
  const [adminOpen, setAdminOpen] = useState(() => localStorage.getItem(ADMIN_OPEN_KEY) === '1')
  const showAdmin = collapsed || adminOpen || enAdmin
  const toggleAdmin = () =>
    setAdminOpen((o) => {
      localStorage.setItem(ADMIN_OPEN_KEY, o ? '0' : '1')
      return !o
    })

  return (
    <nav className="scroll-fino flex-1 overflow-y-auto px-3 pb-3" aria-label="Navegación principal">
      {NAV_SECTIONS.map((section) => {
        const plegable = section.title === 'Administración'
        const listId = `menu-${section.title.toLowerCase()}`
        const visible = !plegable || showAdmin
        return (
          <div key={section.title} className="mt-4 first:mt-1">
            {collapsed ? (
              <div className="mx-2 mb-2 h-px bg-line" aria-hidden />
            ) : plegable ? (
              <button
                type="button"
                onClick={toggleAdmin}
                disabled={enAdmin}
                aria-expanded={showAdmin}
                aria-controls={listId}
                className="mb-1 flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-medium tracking-[0.08em] text-muted uppercase transition-colors hover:text-brand-dark active:text-brand-dark disabled:cursor-default disabled:hover:text-muted max-lg:min-h-11"
              >
                {section.title}
                {!enAdmin && <ChevronDown className={cn('size-3.5 transition-transform duration-200', showAdmin && 'rotate-180')} aria-hidden />}
              </button>
            ) : (
              <p className="mb-1 px-2.5 text-[11px] font-medium tracking-[0.08em] text-muted uppercase">{section.title}</p>
            )}
            {visible && (
              <ul id={listId} className="flex flex-col gap-0.5">
                {section.items.map((item) => {
                  const link = (
                    <NavLink
                      to={item.to}
                      onClick={onNavigate}
                      aria-label={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors duration-150 max-lg:h-11 max-lg:text-[14.5px]',
                          collapsed && 'justify-center px-0',
                          isActive
                            ? 'bg-brand-soft font-medium text-brand-dark before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-lavanda'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-ink active:bg-slate-200/70',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon className={cn('size-[18px] shrink-0', isActive ? 'text-brand-dark' : 'text-lavanda')} strokeWidth={1.75} aria-hidden />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                          {!collapsed && !isAdmin && item.to.startsWith('/admin') && (
                            <Lock className="ml-auto size-3.5 shrink-0 text-slate-400" aria-label="Necesita PIN de administración" />
                          )}
                        </>
                      )}
                    </NavLink>
                  )
                  return (
                    <li key={item.to}>
                      {collapsed ? (
                        <Tooltip content={item.label} side="right">
                          {link}
                        </Tooltip>
                      ) : (
                        link
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      })}
    </nav>
  )
}

const KAPTATIVA = 'https://kaptativa.com'

/** Firma de Kaptativa al pie del contenido. */
function Footer() {
  return (
    <footer className="no-print mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-2 gap-y-1 border-t border-line px-4 py-5 text-[12.5px] text-muted sm:px-6 lg:px-8">
      <span>Alma Sana · Gestión del local</span>
      <span aria-hidden>·</span>
      <span>
        Desarrollado por{' '}
        <a href={KAPTATIVA} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-dark underline-offset-2 hover:underline">
          kaptativa
        </a>{' '}
        <span role="img" aria-label="con amor" className="text-[#e5383b]">
          ❤️
        </span>
      </span>
    </footer>
  )
}

function SideFooter() {
  return (
    <a href={KAPTATIVA} target="_blank" rel="noopener noreferrer" className="block px-2.5 pt-1 text-[11.5px] text-muted transition-colors hover:text-brand-dark max-lg:py-3.5">
      Desarrollado por <span className="font-medium">kaptativa</span>{' '}
      <span role="img" aria-label="con amor" className="text-[#e5383b]">
        ❤️
      </span>
    </a>
  )
}

export function AppLayout() {
  return (
    <SupportProvider>
      <Layout />
    </SupportProvider>
  )
}

function Layout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { label } = titleForPath(location.pathname)
  // La pantalla de venta usa todo el ancho y no lleva pie: la vendedora necesita el espacio.
  const enVenta = location.pathname.startsWith('/vender')
  // Celular y tablet: navegación inferior en todas las pantallas salvo Vender, que tiene su barra de cobro.
  const conBarraInferior = !enVenta

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  useEffect(() => {
    document.title = `${label} · Alma Sana`
  }, [label])

  return (
    <div className="min-h-dvh">
      <a
        href="#contenido"
        className="sr-only z-50 rounded-lg bg-brand px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Saltar al contenido
      </a>

      {/* Sidebar de escritorio */}
      <aside
        className={cn(
          'no-print fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[68px]' : 'w-60',
        )}
      >
        <div className={cn('flex h-16 shrink-0 items-center gap-1 px-4', collapsed ? 'justify-center px-2' : 'justify-between')}>
          {!collapsed && <Brand collapsed={false} />}
          <Tooltip content={collapsed ? 'Expandir menú' : 'Contraer menú'} side="right">
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-brand-dark [&_svg]:size-[18px]"
            >
              {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
            </button>
          </Tooltip>
        </div>
        <NavList collapsed={collapsed} />
        {!collapsed && (
          <div className="border-t border-line p-3">
            <SideFooter />
          </div>
        )}
      </aside>

      {/* Menú lateral móvil */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="anim-overlay fixed inset-0 z-40 bg-slate-900/40 lg:hidden" />
          <DialogPrimitive.Content className="anim-drawer fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] shadow-pop focus:outline-none lg:hidden">
            <DialogPrimitive.Title className="sr-only">Menú</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Navegación principal de Alma Sana</DialogPrimitive.Description>
            <div className="flex h-16 shrink-0 items-center justify-between pr-3 pl-4">
              <Brand collapsed={false} />
              <DialogPrimitive.Close asChild>
                <button type="button" aria-label="Cerrar menú" className="flex size-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink active:bg-slate-200/70">
                  <X className="size-5" />
                </button>
              </DialogPrimitive.Close>
            </div>
            <NavList collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <div className="border-t border-line p-3">
              <SideFooter />
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <div
        className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[68px]' : 'lg:pl-60', conBarraInferior && 'max-lg:pb-[var(--tab-bar)]')}
        style={{ '--tab-bar': `calc(${TAB_BAR_HEIGHT} + env(safe-area-inset-bottom))` } as CSSProperties}
      >
        <TopBar onOpenMenu={() => setMobileOpen(true)} showMenuButton={!conBarraInferior} />
        <main
          id="contenido"
          className={cn('mx-auto w-full', enVenta ? 'max-w-[1600px] px-3 py-3 sm:px-4 lg:px-5 lg:py-4' : 'max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8')}
        >
          <Outlet />
        </main>
        {!enVenta && <Footer />}
      </div>

      {conBarraInferior && <MobileTabBar onOpenMenu={() => setMobileOpen(true)} menuOpen={mobileOpen} />}
    </div>
  )
}
