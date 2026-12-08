import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/components/ui/primitives'

type Variant = 'primary' | 'secondary' | 'ghost'

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-hover active:bg-brand-dark shadow-xs',
  secondary: 'bg-surface text-ink border border-line hover:bg-slate-50 active:bg-slate-100 shadow-xs',
  ghost: 'text-brand-dark hover:bg-brand-soft',
}

/** Enlace con el aspecto de Button: para navegar, un <a> es más correcto que un botón. */
export function LinkButton({
  to,
  variant = 'secondary',
  size = 'md',
  className,
  children,
}: {
  to: string
  variant?: Variant
  size?: 'sm' | 'md'
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors duration-150',
        '[&_svg]:size-4 [&_svg]:shrink-0',
        size === 'sm' ? 'h-8 gap-1.5 px-3 text-[13px] max-lg:min-h-11' : 'h-9 gap-2 px-3.5 max-lg:min-h-11',
        variants[variant],
        className,
      )}
    >
      {children}
    </Link>
  )
}
