import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronsLeft, ChevronsRight, Lock, LockKeyhole, Menu, ShieldCheck, ShieldOff, ShoppingBag, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { useAppData } from '@/hooks/useApp'
import { Button, cn, Tooltip } from '../ui/primitives'
import { NAV_SECTIONS, titleForPath } from './navigation'

const COLLAPSE_KEY = 'almasana:ui:sidebar-collapsed'

function Brand({ collapsed }: { collapsed: boolean }) {
  const { settings } = useAppData()
  return (
    <Link to="/vender" className="flex h-16 shrink-0 items-center gap-2.5 px-4" aria-label="Alma Sana, ir a vender">
      <img src="/marca/isotipo-dorado.png" alt="" width={34} height={34} className="size-[34px] shrink-0" />
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block text-[15px] font-semibold tracking-tight text-crema">Alma Sana</span>
          <span className="block truncate text-[12px] text-lavanda-medio">
            {settings.businessName === 'Alma Sana Holística' ? 'Gestión del local' : settings.businessName}
          </span>
        </span>
      )}
    </Link>
  )
}

/** Botón del panel oscuro (los Button comunes están pensados para fondo claro). */
function SideButton({ collapsed, icon, label, onClick, tone = 'muted' }: { collapsed: boolean; icon: ReactNode; label: string; onClick: () => void; tone?: 'muted' | 'gold' }) {
  const btn = (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        'flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors duration-150 hover:bg-noche-alto hover:text-white [&_svg]:size-[18px] [&_svg]:shrink-0',
        collapsed && 'justify-center px-0',
        tone === 'gold' ? 'text-dorado' : 'text-lavanda-claro',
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
        <p className="mb-1 flex items-center gap-1.5 px-2.5 text-[12px] text-lavanda-medio">
          <span className={cn('size-1.5 rounded-full', isAdmin ? 'bg-dorado ring-2 ring-dorado/30' : 'bg-lavanda-claro')} aria-hidden />
          {isAdmin ? 'Modo administración' : 'Modo mostrador'}
        </p>
      )}
      {isAdmin ? (
        <SideButton collapsed={collapsed} tone="gold" icon={<ShieldOff />} label="Salir de administración" onClick={() => void dropAdmin()} />
      ) : (
        <SideButton collapsed={collapsed} icon={<ShieldCheck />} label="Entrar a administración" onClick={() => void requestAdmin()} />
      )}
      <SideButton collapsed={collapsed} icon={<LockKeyhole />} label="Bloquear" onClick={() => void logout()} />
    </div>
  )
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { isAdmin } = useAuth()
  return (
    <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Navegación principal">
      {NAV_SECTIONS.map((section) => (
        <div key={section.title} className="mt-5 first:mt-1">
          {collapsed ? (
            <div className="mx-2 mb-2 h-px bg-noche-borde" aria-hidden />
          ) : (
            <p className="mb-1.5 px-2.5 text-[11px] font-medium tracking-[0.08em] text-lavanda-medio uppercase">{section.title}</p>
          )}
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const link = (
                <NavLink
                  to={item.to}
                  onClick={onNavigate}
                  aria-label={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors duration-150',
                      collapsed && 'justify-center px-0',
                      isActive
                        ? 'bg-noche-alto font-medium text-dorado before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-dorado'
                        : 'text-lavanda-claro hover:bg-noche-alto/70 hover:text-white',
                    )
                  }
                >
                  <item.icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {!collapsed && !isAdmin && item.to.startsWith('/admin') && (
                    <Lock className="ml-auto size-3.5 shrink-0 text-lavanda-medio" aria-label="Necesita PIN de administración" />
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
        </div>
      ))}
    </nav>
  )
}

const KAPTATIVA = 'https://kaptativa.com'

/** Firma de Kaptativa al pie del contenido. */
function Footer() {
  return (
    <footer className="no-print mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-5 text-[12.5px] text-muted sm:px-6 lg:px-8">
      <span>Alma Sana · Gestión del local</span>
      <span>
        Desarrollado por{' '}
        <a href={KAPTATIVA} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-dark underline-offset-2 hover:underline">
          Kaptativa
        </a>
      </span>
    </footer>
  )
}

function SideFooter({ collapsed }: { collapsed: boolean }) {
  if (collapsed) return null
  return (
    <a href={KAPTATIVA} target="_blank" rel="noopener noreferrer" className="block px-2.5 pt-1 text-[11.5px] text-lavanda-medio transition-colors hover:text-dorado">
      Desarrollado por <span className="font-medium">Kaptativa</span>
    </a>
  )
}

export function AppLayout() {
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
          'no-print fixed inset-y-0 left-0 z-30 hidden flex-col bg-noche transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[68px]' : 'w-60',
        )}
      >
        <Brand collapsed={collapsed} />
        <NavList collapsed={collapsed} />
        <div className="flex flex-col gap-1 border-t border-noche-borde p-3">
          <SessionBox collapsed={collapsed} />
          <SideButton
            collapsed={collapsed}
            icon={collapsed ? <ChevronsRight /> : <ChevronsLeft />}
            label={collapsed ? 'Expandir menú' : 'Contraer menú'}
            onClick={() => setCollapsed((c) => !c)}
          />
          <SideFooter collapsed={collapsed} />
        </div>
      </aside>

      {/* Menú lateral móvil */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="anim-overlay fixed inset-0 z-40 bg-slate-900/40 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-noche shadow-pop focus:outline-none lg:hidden">
            <DialogPrimitive.Title className="sr-only">Menú</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Navegación principal de Alma Sana</DialogPrimitive.Description>
            <div className="flex items-center justify-between pr-3">
              <Brand collapsed={false} />
              <DialogPrimitive.Close asChild>
                <button type="button" aria-label="Cerrar menú" className="flex size-9 items-center justify-center rounded-lg text-lavanda-claro hover:bg-noche-alto hover:text-white">
                  <X className="size-5" />
                </button>
              </DialogPrimitive.Close>
            </div>
            <NavList collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <div className="flex flex-col gap-1 border-t border-noche-borde p-3">
              <SessionBox collapsed={false} />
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
