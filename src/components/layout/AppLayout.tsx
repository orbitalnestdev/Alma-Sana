import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronsLeft, ChevronsRight, Lock, LockKeyhole, Menu, Plus, ShieldCheck, ShieldOff, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { useAppData } from '@/hooks/useApp'
import { Button, cn, Tooltip } from '../ui/primitives'
import { NAV_SECTIONS, titleForPath } from './navigation'

const COLLAPSE_KEY = 'almasana:ui:sidebar-collapsed'

function Brand({ collapsed }: { collapsed: boolean }) {
  const { settings } = useAppData()
  return (
    <Link to="/calculadora" className="flex h-16 shrink-0 items-center gap-2.5 px-4" aria-label="Alma Sana, ir a la calculadora">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-noche">
        <img src="/marca/isotipo-dorado.png" alt="" width={28} height={28} className="size-7" />
      </span>
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block text-[14.5px] font-semibold tracking-tight text-brand-dark">Alma Sana</span>
          <span className="block truncate text-[12px] text-muted">{settings.businessName === 'Alma Sana Holística' ? 'Gestión de precios' : settings.businessName}</span>
        </span>
      )}
    </Link>
  )
}

/** Indica en qué modo está el dispositivo y permite pasar a administración, volver o bloquear. */
function SessionBox({ collapsed }: { collapsed: boolean }) {
  const { isAdmin, requestAdmin, dropAdmin, logout } = useAuth()
  const modeButton = isAdmin ? (
    <Button variant="ghost" size="sm" className={cn('w-full text-brand-dark', collapsed ? 'justify-center px-0' : 'justify-start')} onClick={() => void dropAdmin()} aria-label="Salir de administración">
      <ShieldOff />
      {!collapsed && 'Salir de administración'}
    </Button>
  ) : (
    <Button variant="ghost" size="sm" className={cn('w-full text-muted', collapsed ? 'justify-center px-0' : 'justify-start')} onClick={() => void requestAdmin()} aria-label="Entrar a administración">
      <ShieldCheck />
      {!collapsed && 'Entrar a administración'}
    </Button>
  )
  const lockButton = (
    <Button variant="ghost" size="sm" className={cn('w-full text-muted', collapsed ? 'justify-center px-0' : 'justify-start')} onClick={() => void logout()} aria-label="Bloquear con PIN">
      <LockKeyhole />
      {!collapsed && 'Bloquear'}
    </Button>
  )
  return (
    <div className="flex flex-col gap-0.5">
      {!collapsed && (
        <p className="mb-1 flex items-center gap-1.5 px-2.5 text-[12px] text-muted">
          <span className={cn('size-1.5 rounded-full', isAdmin ? 'bg-dorado ring-2 ring-dorado/30' : 'bg-lavanda')} aria-hidden />
          {isAdmin ? 'Modo administración' : 'Modo mostrador'}
        </p>
      )}
      {collapsed ? <Tooltip content={isAdmin ? 'Salir de administración' : 'Entrar a administración'} side="right">{modeButton}</Tooltip> : modeButton}
      {collapsed ? <Tooltip content="Bloquear" side="right">{lockButton}</Tooltip> : lockButton}
    </div>
  )
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { isAdmin } = useAuth()
  return (
    <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Navegación principal">
      {NAV_SECTIONS.map((section) => (
        <div key={section.title} className="mt-4 first:mt-1">
          {collapsed ? (
            <div className="mx-2 mb-2 h-px bg-line" aria-hidden />
          ) : (
            <p className="mb-1 px-2.5 text-[11.5px] font-medium tracking-wide text-muted uppercase">{section.title}</p>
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
                      'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors duration-150',
                      collapsed && 'justify-center px-0',
                      isActive ? 'bg-brand-soft font-medium text-brand-dark' : 'text-slate-600 hover:bg-slate-100 hover:text-ink',
                    )
                  }
                >
                  <item.icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                  {!collapsed && !isAdmin && item.to.startsWith('/admin') && (
                    <Lock className="ml-auto size-3.5 shrink-0 text-slate-400" aria-label="Necesita PIN de administración" />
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

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const { section, label } = titleForPath(location.pathname)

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
        <Brand collapsed={collapsed} />
        <NavList collapsed={collapsed} />
        <div className="flex flex-col gap-2 border-t border-line p-3">
          <SessionBox collapsed={collapsed} />
          <Button
            variant="ghost"
            size="sm"
            className={cn('w-full text-muted', collapsed ? 'justify-center px-0' : 'justify-start')}
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}
          >
            {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
            {!collapsed && 'Contraer menú'}
          </Button>
        </div>
      </aside>

      {/* Menú lateral móvil */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="anim-overlay fixed inset-0 z-40 bg-slate-900/40 lg:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface shadow-pop focus:outline-none lg:hidden">
            <DialogPrimitive.Title className="sr-only">Menú</DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">Navegación principal de Alma Sana</DialogPrimitive.Description>
            <div className="flex items-center justify-between pr-3">
              <Brand collapsed={false} />
              <DialogPrimitive.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Cerrar menú">
                  <X />
                </Button>
              </DialogPrimitive.Close>
            </div>
            <NavList collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <div className="border-t border-line p-3">
              <SessionBox collapsed={false} />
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
          {!location.pathname.startsWith('/calculadora') && !location.pathname.startsWith('/inicio') && (
            <Link
              to="/calculadora"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-3 text-[13px] font-medium text-white shadow-xs transition-colors hover:bg-brand-hover"
            >
              <Plus className="size-4" aria-hidden />
              <span className="hidden sm:inline">Nuevo cálculo</span>
              <span className="sm:hidden">Calcular</span>
            </Link>
          )}
        </header>
        <main id="contenido" className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
