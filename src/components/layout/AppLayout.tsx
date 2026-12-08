import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronsLeft, ChevronsRight, Lock, LockKeyhole, Menu, ShieldCheck, ShieldOff, ShoppingBag, X, LifeBuoy, ChevronDown } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { SupportBubble, SupportProvider, useSupport } from '@/components/support/SupportProvider'
import { useAuth } from '@/auth/AuthContext'
import { useAppData } from '@/hooks/useApp'
import { Button, cn, Tooltip } from '../ui/primitives'
import { NAV_SECTIONS, titleForPath } from './navigation'

const COLLAPSE_KEY = 'almasana:ui:sidebar-collapsed'

function Brand({ collapsed }: { collapsed: boolean }) {
  const { settings } = useAppData()
  return (
    <Link to="/vender" className={cn('flex min-w-0 items-center gap-2.5', collapsed && 'justify-center')} aria-label="Alma Sana, ir a vender">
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
        </span>
      )}
    </Link>
  )
}

/** Botón del menú lateral. */
function SideButton({ collapsed, icon, label, onClick, tone = 'muted' }: { collapsed: boolean; icon: ReactNode; label: string; onClick: () => void; tone?: 'muted' | 'accent' }) {
  const btn = (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] text-slate-700 transition-colors duration-150 hover:bg-brand-soft hover:text-brand-dark [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-lavanda',
        collapsed && 'justify-center px-0',
        tone === 'accent' && 'font-medium text-brand-dark',
      )}
    >
      {icon}
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  )
  return collapsed ? (
    <Tooltip content={label} side="right">
      {btn}
    </Tooltip>
  ) : (
    btn
  )
}

/** Indica en qué modo está el dispositivo y permite pasar a administración, volver o bloquear. */
function SessionBox({ collapsed }: { collapsed: boolean }) {
  const { isAdmin, requestAdmin, dropAdmin, logout } = useAuth()
  return (
    <div className="flex flex-col gap-0.5">
      {!collapsed && (
        <p className="mb-1 px-2.5">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium',
              isAdmin ? 'bg-dorado text-noche' : 'bg-slate-100 text-slate-700',
            )}
          >
            <span className={cn('size-1.5 rounded-full', isAdmin ? 'bg-noche' : 'bg-lavanda')} aria-hidden />
            {isAdmin ? 'Modo administración' : 'Modo mostrador'}
          </span>
        </p>
      )}
      {isAdmin ? (
        <SideButton collapsed={collapsed} tone="accent" icon={<ShieldOff />} label="Salir de administración" onClick={() => void dropAdmin()} />
      ) : (
        <SideButton collapsed={collapsed} icon={<ShieldCheck />} label="Entrar a administración" onClick={() => void requestAdmin()} />
      )}
      <SideButton collapsed={collapsed} icon={<LockKeyhole />} label="Bloquear" onClick={() => void logout()} />
    </div>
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
                className="mb-1 flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-medium tracking-[0.08em] text-muted uppercase transition-colors hover:text-brand-dark disabled:cursor-default disabled:hover:text-muted"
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
                          'group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors duration-150',
                          collapsed && 'justify-center px-0',
                          isActive
                            ? 'bg-brand-soft font-medium text-brand-dark before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-lavanda'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-ink',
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
    <footer className="no-print mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-2 gap-y-1 border-t border-line px-4 py-5 pr-32 text-[12.5px] text-muted sm:px-6 sm:pr-40 lg:px-8 lg:pr-40">
      <span>Alma Sana · Gestión del local</span>
      <span aria-hidden>·</span>
      <span>
        desarrollado por{' '}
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

function SideFooter({ collapsed }: { collapsed: boolean }) {
  if (collapsed) return null
  return (
    <a href={KAPTATIVA} target="_blank" rel="noopener noreferrer" className="block px-2.5 pt-1 text-[11.5px] text-muted transition-colors hover:text-brand-dark">
      desarrollado por <span className="font-medium">kaptativa</span>{' '}
      <span role="img" aria-label="con amor" className="text-[#e5383b]">
        ❤️
      </span>
    </a>
  )
}

function SupportSideButton({ collapsed, onDone }: { collapsed: boolean; onDone?: () => void }) {
  const { open } = useSupport()
  return (
    <SideButton
      collapsed={collapsed}
      icon={<LifeBuoy />}
      label="Ayuda y soporte"
      onClick={() => {
        onDone?.()
        open()
      }}
    />
  )
}

export function AppLayout() {
  return (
    <SupportProvider>
      <Layout />
      <SupportBubble />
    </SupportProvider>
  )
}

function Layout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { section, label } = titleForPath(location.pathname)
  // La pantalla de venta usa todo el ancho y no lleva pie: la vendedora necesita el espacio.
  const enVenta = location.pathname.startsWith('/vender')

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
        <div className="flex flex-col gap-0.5 border-t border-line p-3">
          <SessionBox collapsed={collapsed} />
          <SupportSideButton collapsed={collapsed} />
          <SideFooter collapsed={collapsed} />
        </div>
      </aside>

      {/* Menú lateral móvil */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="anim-overlay fixed inset-0 z-40 bg-slate-900/40 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface shadow-pop focus:outline-none lg:hidden">
            <DialogPrimitive.Title className="sr-only">Menú</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Navegación principal de Alma Sana</DialogPrimitive.Description>
            <div className="flex h-16 shrink-0 items-center justify-between pr-3 pl-4">
              <Brand collapsed={false} />
              <DialogPrimitive.Close asChild>
                <button type="button" aria-label="Cerrar menú" className="flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink">
                  <X className="size-5" />
                </button>
              </DialogPrimitive.Close>
            </div>
            <NavList collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <div className="flex flex-col gap-0.5 border-t border-line p-3">
              <SessionBox collapsed={false} />
              <SupportSideButton collapsed={false} onDone={() => setMobileOpen(false)} />
              <SideFooter collapsed={false} />
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-[68px]' : 'lg:pl-60')}>
        <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-surface/85 px-4 backdrop-blur-md sm:px-6">
          <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menú">
            <Menu />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[13.5px]">
              <span className="hidden text-muted sm:inline">{section}</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="truncate font-medium">{label}</span>
            </p>
          </div>
          {!enVenta && (
            <Link
              to="/vender"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-[13.5px] font-medium text-white shadow-xs transition-colors hover:bg-brand-hover"
            >
              <ShoppingBag className="size-4" aria-hidden />
              Vender
            </Link>
          )}
        </header>
        <main
          id="contenido"
          className={cn('mx-auto w-full', enVenta ? 'max-w-[1600px] px-3 py-3 sm:px-4 lg:px-5 lg:py-4' : 'max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8')}
        >
          <Outlet />
        </main>
        {!enVenta && <Footer />}
      </div>
    </div>
  )
}
