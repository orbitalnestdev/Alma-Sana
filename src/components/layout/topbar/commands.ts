import { LifeBuoy, PackagePlus, ShoppingBag, Wallet, type LucideIcon } from 'lucide-react'
import { matchesSearch, normalize } from '@/components/pos/sell/cart'
import type { AppData, Product } from '@/types'
import { NAV_SECTIONS } from '../navigation'

/** Qué hace una acción rápida del buscador. */
export type ActionId = 'vender' | 'nuevo-producto' | 'caja' | 'ayuda'

export type CommandItem =
  | { kind: 'action'; key: string; id: ActionId; label: string; hint: string; icon: LucideIcon; keywords: string }
  | { kind: 'screen'; key: string; to: string; label: string; section: string; icon: LucideIcon }
  | { kind: 'product'; key: string; product: Product }

export interface CommandGroup {
  id: 'productos' | 'acciones' | 'pantallas'
  label: string
  items: CommandItem[]
}

const ACTIONS: Extract<CommandItem, { kind: 'action' }>[] = [
  { kind: 'action', key: 'a-vender', id: 'vender', label: 'Nueva venta', hint: 'Abre el punto de venta', icon: ShoppingBag, keywords: 'vender venta cobrar ticket' },
  { kind: 'action', key: 'a-nuevo', id: 'nuevo-producto', label: 'Nuevo producto', hint: 'Carga un producto al catálogo', icon: PackagePlus, keywords: 'crear agregar alta producto' },
  { kind: 'action', key: 'a-caja', id: 'caja', label: 'Abrir o cerrar caja', hint: 'Arqueo y movimientos del día', icon: Wallet, keywords: 'caja abrir cerrar arqueo efectivo' },
  { kind: 'action', key: 'a-ayuda', id: 'ayuda', label: 'Pedir ayuda', hint: 'Escribinos por WhatsApp', icon: LifeBuoy, keywords: 'ayuda soporte whatsapp problema consulta' },
]

const SCREENS: Extract<CommandItem, { kind: 'screen' }>[] = NAV_SECTIONS.flatMap((s) =>
  s.items.map((i) => ({ kind: 'screen' as const, key: `s-${i.to}`, to: i.to, label: i.label, section: s.title, icon: i.icon })),
)

const MAX_PRODUCTS = 6

const tokensOf = (q: string) => normalize(q).split(/\s+/).filter(Boolean)
const matchesTokens = (text: string, tokens: string[]) => {
  const hay = normalize(text)
  return tokens.every((t) => hay.includes(t))
}

/**
 * Resultados del buscador de la barra superior, agrupados.
 * Sin texto: acciones rápidas y las pantallas del mostrador. Con texto: productos primero (la pregunta
 * más común es "¿cuánto sale?"), después pantallas y acciones que coincidan.
 */
export function searchCommands(query: string, data: Pick<AppData, 'products' | 'productTypes'>): CommandGroup[] {
  const tokens = tokensOf(query)
  if (tokens.length === 0) {
    return [
      { id: 'acciones', label: 'Acciones rápidas', items: ACTIONS },
      { id: 'pantallas', label: 'Pantallas', items: SCREENS.filter((s) => s.section !== 'Administración') },
    ]
  }
  const typeName = new Map(data.productTypes.map((t) => [t.id, t.name]))
  const products = data.products
    .filter((p) => p.active && matchesSearch(p, typeName.get(p.productTypeId) ?? '', tokens))
    .sort((a, b) => {
      // Primero los que empiezan con lo escrito ("men" → "Menta" antes que "Hierbabuena y menta").
      const first = tokens[0] ?? ''
      const sa = normalize(a.name).startsWith(first) ? 0 : 1
      const sb = normalize(b.name).startsWith(first) ? 0 : 1
      return sa - sb || a.name.localeCompare(b.name, 'es')
    })
    .slice(0, MAX_PRODUCTS)
    .map((product): CommandItem => ({ kind: 'product', key: `p-${product.id}`, product }))
  const screens = SCREENS.filter((s) => matchesTokens(`${s.label} ${s.section}`, tokens))
  const actions = ACTIONS.filter((a) => matchesTokens(`${a.label} ${a.keywords}`, tokens))
  return [
    { id: 'productos' as const, label: 'Productos', items: products },
    { id: 'acciones' as const, label: 'Acciones', items: actions },
    { id: 'pantallas' as const, label: 'Pantallas', items: screens },
  ].filter((g) => g.items.length > 0)
}
