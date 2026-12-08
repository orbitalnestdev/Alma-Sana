import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChevronsLeft, ChevronsRight, Leaf, Menu, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAppData } from '@/hooks/useApp'
import { Button, cn, Tooltip } from '../ui/primitives'
import { NAV_SECTIONS, titleForPath } from './navigation'

const COLLAPSE_KEY = 'herbogestion:ui:sidebar-collapsed'

function Brand({ collapsed }: { collapsed: boolean }) {
  const { settings } = useAppData()
  return (
    <Link to="/calculadora" className="flex h-16 shrink-0 items-center gap-2.5 px-4" aria-label="HerboGestión, ir a la calculadora">
      {settings.logoDataUrl ? (
        <img src={settings.logoDataUrl} alt="" className="size-8 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
          <Leaf className="size-[18px]" strokeWidth={2} />
        </span>
      )}
      {!collapsed && (
        <span className="min-w-0 leading-tight">
          <span className="block text-[14px] font-semibold tracking-tight">HerboGestión</span>
          <span className="block truncate text-[12px] text-muted">{settings.businessName}</span>
        </span>
      )}
    </Link>
  )
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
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
    document.title = `${label} · HerboGestión`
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
        <div className="border-t border-line p-3">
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
            <DialogPrimitive.Description className="sr-only">Navegación principal de HerboGestión</DialogPrimitive.Description>
            <div className="flex items-center justify-between pr-3">
              <Brand collapsed={false} />
              <DialogPrimitive.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Cerrar menú">
                  <X />
                </Button>
              </DialogPrimitive.Close>
            </div>
            <NavList collapsed={false} onNavigate={() => setMobileOpen(false)} />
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
          {!location.pathname.startsWith('/calculadora') && (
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
