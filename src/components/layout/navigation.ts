import {
  Calculator,
  Coins,
  History,
  House,
  Layers,
  Package,
  Receipt,
  Settings,
  Shapes,
  TicketPercent,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

export const NAV_SECTIONS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'General',
    items: [
      { to: '/inicio', label: 'Inicio', icon: House },
      { to: '/calculadora', label: 'Calculadora', icon: Calculator },
      { to: '/productos', label: 'Productos', icon: Package },
      { to: '/historial', label: 'Historial', icon: History },
    ],
  },
  {
    title: 'Administración',
    items: [
      { to: '/admin/proveedores', label: 'Proveedores', icon: Users },
      { to: '/admin/tipos', label: 'Tipos de productos', icon: Shapes },
      { to: '/admin/ganancias', label: 'Ganancias', icon: Coins },
      { to: '/admin/descuentos', label: 'Descuentos', icon: TicketPercent },
      { to: '/admin/impuestos', label: 'Impuestos e IVA', icon: Receipt },
      { to: '/admin/fletes', label: 'Fletes', icon: Truck },
      { to: '/admin/presentaciones', label: 'Presentaciones', icon: Layers },
      { to: '/admin/configuracion', label: 'Configuración general', icon: Settings },
    ],
  },
]

export const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items)

export function titleForPath(pathname: string): { section: string; label: string } {
  for (const section of NAV_SECTIONS) {
    const item = section.items.find((i) => pathname.startsWith(i.to))
    if (item) return { section: section.title, label: item.label }
  }
  return { section: 'General', label: 'Alma Sana' }
}
