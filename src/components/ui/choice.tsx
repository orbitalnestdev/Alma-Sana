import { Check } from 'lucide-react'
import { useId, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from './primitives'

export interface Choice<T extends string> {
  value: T
  label: ReactNode
  description?: ReactNode
  icon?: ReactNode
  disabled?: boolean
}

interface ChoiceGroupProps<T extends string> {
  label: string
  value: T | ''
  onChange: (value: T) => void
  choices: Choice<T>[]
  columns?: 1 | 2 | 3
  variant?: 'card' | 'pill'
  className?: string
}

/** Grupo de opciones seleccionables (radio accesible con flechas del teclado). */
export function ChoiceGroup<T extends string>({ label, value, onChange, choices, columns = 2, variant = 'card', className }: ChoiceGroupProps<T>) {
  const name = useId()
  const enabled = choices.filter((c) => !c.disabled)

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, current: T) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']
    if (!keys.includes(e.key)) return
    e.preventDefault()
    const idx = enabled.findIndex((c) => c.value === current)
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const next = enabled[(idx + step + enabled.length) % enabled.length]
    if (next) {
      onChange(next.value)
      document.getElementById(`${name}-${next.value}`)?.focus()
    }
  }

  const grid = { 1: 'grid-cols-1', 2: 'grid-cols-1 sm:grid-cols-2', 3: 'grid-cols-1 sm:grid-cols-3' }[columns]

  return (
    <div role="radiogroup" aria-label={label} className={cn(variant === 'pill' ? 'flex flex-wrap gap-2' : `grid gap-2 ${grid}`, className)}>
      {choices.map((choice) => {
        const selected = choice.value === value
        const tabbable = selected || (value === '' && choice === enabled[0])
        if (variant === 'pill') {
          return (
            <button
              key={choice.value}
              id={`${name}-${choice.value}`}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={choice.disabled}
              tabIndex={tabbable ? 0 : -1}
              onClick={() => onChange(choice.value)}
              onKeyDown={(e) => onKeyDown(e, choice.value)}
              className={cn(
                'tnum inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-[13.5px] font-medium transition-colors duration-150 disabled:opacity-50 max-lg:h-11 pointer-coarse:h-11',
                selected
                  ? 'border-brand bg-brand-soft text-brand-dark ring-1 ring-brand'
                  : 'border-line bg-surface text-ink hover:border-slate-300 hover:bg-slate-50 active:bg-slate-100',
              )}
            >
              {choice.label}
            </button>
          )
        }
        return (
          <button
            key={choice.value}
            id={`${name}-${choice.value}`}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={choice.disabled}
            tabIndex={tabbable ? 0 : -1}
            onClick={() => onChange(choice.value)}
            onKeyDown={(e) => onKeyDown(e, choice.value)}
            className={cn(
              'group relative flex items-start gap-3 rounded-lg border p-3 text-left transition-colors duration-150 disabled:opacity-50',
              selected ? 'border-brand bg-brand-soft/50 ring-1 ring-brand' : 'border-line bg-surface hover:border-slate-300 hover:bg-slate-50 active:bg-slate-100',
            )}
          >
            {choice.icon && (
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-lg [&_svg]:size-[18px]',
                  selected ? 'bg-brand text-white' : 'bg-slate-100 text-muted',
                )}
              >
                {choice.icon}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-medium">{choice.label}</span>
              {choice.description && <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{choice.description}</span>}
            </span>
            <span
              className={cn(
                'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                selected ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white',
              )}
              aria-hidden
            >
              {selected && <Check className="size-3" strokeWidth={3} />}
            </span>
          </button>
        )
      })}
    </div>
  )
}
