import { Box, Coffee, Droplet, FlaskConical, Leaf, Package, Sprout, Wheat, type LucideIcon } from 'lucide-react'
import type { ProductTypeIcon } from '@/types'

export const PRODUCT_TYPE_ICONS: Record<ProductTypeIcon, { icon: LucideIcon; label: string }> = {
  leaf: { icon: Leaf, label: 'Hoja' },
  package: { icon: Package, label: 'Paquete' },
  sprout: { icon: Sprout, label: 'Brote' },
  flask: { icon: FlaskConical, label: 'Frasco' },
  coffee: { icon: Coffee, label: 'Infusión' },
  droplet: { icon: Droplet, label: 'Gota' },
  box: { icon: Box, label: 'Caja' },
  wheat: { icon: Wheat, label: 'Cereal' },
}

export function TypeIcon({ icon, className }: { icon: ProductTypeIcon; className?: string }) {
  const Icon = PRODUCT_TYPE_ICONS[icon]?.icon ?? Leaf
  return <Icon className={className} aria-hidden />
}
