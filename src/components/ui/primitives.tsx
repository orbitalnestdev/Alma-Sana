import { clsx, type ClassValue } from 'clsx'
import { CircleHelp, Search } from 'lucide-react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { forwardRef, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

// ───────────── Button ─────────────

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost' | 'subtle'
type ButtonSize = 'sm' | 'md' | 'icon' | 'icon-sm'

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-hover active:bg-brand-dark shadow-xs',
  secondary: 'bg-surface text-ink border border-line hover:bg-slate-50 active:bg-slate-100 shadow-xs',
  ghost: 'text-ink hover:bg-slate-100 active:bg-slate-200/70',
  danger: 'bg-danger text-white hover:bg-red-700 active:bg-red-800 shadow-xs',
  'danger-ghost': 'text-danger hover:bg-red-50 active:bg-red-100',
  subtle: 'bg-brand-soft text-brand-dark hover:bg-brand/15 active:bg-brand/20',
}
/**
 * En pantallas táctiles (celular, tablet o puntero grueso) todo botón llega a 44 px, el mínimo cómodo
 * para el dedo. En escritorio mantiene la densidad de 32–36 px.
 */
const TOUCH = 'max-lg:min-h-11 pointer-coarse:min-h-11'
const TOUCH_ICON = 'max-lg:size-11 pointer-coarse:size-11'
const buttonSizes: Record<ButtonSize, string> = {
  sm: `h-8 px-3 text-[13px] gap-1.5 ${TOUCH}`,
  md: `h-9 px-3.5 gap-2 ${TOUCH}`,
  icon: `h-9 w-9 ${TOUCH_ICON}`,
  'icon-sm': `h-8 w-8 ${TOUCH_ICON}`,
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors duration-150',
        'disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    />
  )
})

// ───────────── Inputs ─────────────

/** Campos: en lo táctil, 44 px de alto. La letra de 16 px (sin zoom de iOS) la pone index.css. */
const controlTouch = 'max-lg:min-h-11 pointer-coarse:min-h-11'
const controlBase =
  'w-full rounded-lg border border-line bg-surface text-ink shadow-xs transition-colors duration-150 placeholder:text-slate-400 ' +
  'hover:border-slate-300 focus:border-brand-hover focus:ring-3 focus:ring-brand-hover/15 focus:outline-none ' +
  'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-muted aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/10'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(controlBase, 'h-9 px-3', controlTouch, className)} {...props} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...props },
  ref,
) {
  return (
    <select
      ref={ref}
      className={cn(
        controlBase,
        'h-9 appearance-none bg-[length:16px]',
        controlTouch,
        'bg-[right_10px_center] bg-no-repeat pr-9 pl-3',
        "bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
})

export function SearchInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
      <Input type="search" enterKeyHint="search" autoComplete="off" className="pl-9" {...props} />
    </div>
  )
}

// ───────────── Field ─────────────

interface FieldProps {
  label: ReactNode
  htmlFor?: string
  hint?: ReactNode
  error?: string
  tooltip?: ReactNode
  optional?: boolean
  className?: string
  children: ReactNode
}

export function Field({ label, htmlFor, hint, error, tooltip, optional, className, children }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center gap-1.5">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-ink">
          {label}
          {optional && <span className="ml-1 font-normal text-muted">(opcional)</span>}
        </label>
        {tooltip && <InfoTip>{tooltip}</InfoTip>}
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-[12.5px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12.5px] text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

// ───────────── Switch & Checkbox ─────────────

interface SwitchProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  disabled?: boolean
  size?: 'sm' | 'md'
}

export function Switch({ checked, onCheckedChange, label, disabled, size = 'md' }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex shrink-0 items-center rounded-full transition-colors duration-150 disabled:opacity-50',
        // Área de toque de 44 px alrededor del interruptor sin cambiar su tamaño visible.
        "before:absolute before:-inset-x-1 before:-inset-y-3 before:content-['']",
        size === 'md' ? 'h-5 w-9' : 'h-4 w-7',
        checked ? 'bg-brand' : 'bg-slate-300',
      )}
    >
      <span
        className={cn(
          'inline-block rounded-full bg-white shadow-sm transition-transform duration-150',
          size === 'md' ? 'size-4' : 'size-3',
          checked ? (size === 'md' ? 'translate-x-[18px]' : 'translate-x-[14px]') : 'translate-x-0.5',
        )}
      />
    </button>
  )
}

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
}) {
  const id = useId()
  return (
    <label
      htmlFor={id}
      className={cn('flex cursor-pointer items-start gap-2.5 max-lg:min-h-11 max-lg:items-center max-lg:gap-3', disabled && 'cursor-not-allowed opacity-60')}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 rounded border-line accent-brand max-lg:mt-0 max-lg:size-5"
      />
      <span className="flex flex-col">
        <span className="text-[13px] font-medium max-lg:text-[14px]">{label}</span>
        {description && <span className="text-[12.5px] text-muted">{description}</span>}
      </span>
    </label>
  )
}

// ───────────── Badge ─────────────

type BadgeTone = 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'gold'
const badgeTones: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  green: 'bg-brand-soft text-brand-dark ring-brand/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  blue: 'bg-brand-soft text-brand-dark ring-brand/20',
  gold: 'bg-crema text-[#6b5310] ring-dorado',
}

export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] leading-4 font-medium whitespace-nowrap ring-1 ring-inset',
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge tone={active ? 'green' : 'neutral'}>
      <span className={cn('size-1.5 rounded-full', active ? 'bg-brand' : 'bg-slate-400')} />
      {active ? 'Activo' : 'Inactivo'}
    </Badge>
  )
}

// ───────────── Card ─────────────

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-xl border border-line bg-surface shadow-xs', className)}>{children}</div>
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {action}
    </div>
  )
}

// ───────────── Tooltip ─────────────

export function Tooltip({ content, children, side = 'top' }: { content: ReactNode; children: ReactNode; side?: 'top' | 'right' | 'bottom' | 'left' }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className="z-50 max-w-72 rounded-md bg-ink px-2.5 py-1.5 text-[12.5px] leading-snug text-white shadow-pop"
        >
          {content}
          <TooltipPrimitive.Arrow className="fill-ink" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

/**
 * Ayuda contextual. Con mouse aparece al pasar por encima; en el celular (donde no hay hover)
 * se abre y se cierra con un toque, y se cierra al tocar fuera.
 */
export function InfoTip({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  // Al apoyar el dedo se recuerda si estaba abierto: el foco que llega antes del clic lo abre solo.
  const touch = useRef<{ wasOpen: boolean } | null>(null)
  return (
    <TooltipPrimitive.Root open={open} onOpenChange={setOpen}>
      <TooltipPrimitive.Trigger asChild>
        <button
          type="button"
          className="relative inline-flex rounded text-slate-400 hover:text-muted active:text-brand-dark before:absolute before:-inset-3.5 before:content-['']"
          aria-label="Más información"
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse') return
            // Radix cierra el tooltip al apoyar el dedo: en lo táctil lo maneja el clic.
            touch.current = { wasOpen: open }
            e.preventDefault()
          }}
          onClick={(e) => {
            if (!touch.current) return
            e.preventDefault()
            setOpen(!touch.current.wasOpen)
            touch.current = null
          }}
        >
          <CircleHelp className="size-3.5" />
        </button>
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          collisionPadding={12}
          className="z-50 max-w-72 rounded-md bg-ink px-2.5 py-1.5 text-[12.5px] leading-snug text-white shadow-pop"
        >
          {children}
          <TooltipPrimitive.Arrow className="fill-ink" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

// ───────────── Layout helpers ─────────────

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[13.5px] text-muted">{description}</p>}
      </div>
      {/* En el celular las acciones se reparten el ancho: blancos de toque grandes y sin huecos. */}
      {actions && <div className="flex flex-wrap items-center gap-2 max-sm:*:flex-1">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 flex size-10 items-center justify-center rounded-lg bg-slate-100 text-muted [&_svg]:size-5">{icon}</div>
      <p className="text-[14px] font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line bg-slate-50 px-1 font-sans text-[11px] text-muted">{children}</kbd>
}
