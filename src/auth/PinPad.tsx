import { Delete } from 'lucide-react'
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { cn } from '@/components/ui/primitives'

export const PIN_MIN = 4
export const PIN_MAX = 8

interface PinPadProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  disabled?: boolean
  error?: string | null
  tone?: 'dark' | 'light'
  label: string
}

/**
 * Teclado numérico grande para tablet o celular de mostrador. También acepta el teclado físico
 * (el campo oculto recibe los dígitos y Enter confirma).
 */
export function PinPad({ value, onChange, onSubmit, disabled, error, tone = 'dark', label }: PinPadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const dark = tone === 'dark'

  useEffect(() => {
    // Con teclado físico se puede tipear el PIN enseguida. En lo táctil no se enfoca: el teclado en
    // pantalla taparía el teclado grande de abajo.
    if (!window.matchMedia('(pointer: coarse)').matches) inputRef.current?.focus()
  }, [])

  const press = (d: string) => {
    if (disabled || value.length >= PIN_MAX) return
    onChange(value + d)
  }
  const back = () => !disabled && onChange(value.slice(0, -1))

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && value.length >= PIN_MIN) {
      e.preventDefault()
      onSubmit()
    }
  }

  const key = cn(
    'flex h-14 items-center justify-center rounded-xl text-[22px] font-medium tnum transition-colors duration-150 select-none disabled:opacity-40',
    dark ? 'bg-white/8 text-white hover:bg-white/14 active:bg-white/20' : 'bg-slate-100 text-ink hover:bg-slate-200 active:bg-slate-300',
  )

  return (
    <div className="w-full">
      <label className="sr-only" htmlFor="pin-input">
        {label}
      </label>
      <input
        ref={inputRef}
        id="pin-input"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        pattern="[0-9]*"
        maxLength={PIN_MAX}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, PIN_MAX))}
        onKeyDown={onKeyDown}
        className="sr-only text-base"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? 'pin-error' : undefined}
      />
      <div
        className="mb-2 flex h-6 items-center justify-center gap-3"
        aria-hidden
        onClick={() => inputRef.current?.focus()}
      >
        {Array.from({ length: Math.max(PIN_MIN, value.length) }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-3 rounded-full transition-colors duration-150',
              i < value.length ? (dark ? 'bg-dorado' : 'bg-brand') : dark ? 'bg-white/20' : 'bg-slate-300',
            )}
          />
        ))}
      </div>
      <p id="pin-error" role="alert" className={cn('mb-4 min-h-5 text-center text-[13px]', dark ? 'text-[#ffb4b4]' : 'text-danger')}>
        {error ?? ''}
      </p>
      <div className="grid grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className={key} onClick={() => press(d)} disabled={disabled} tabIndex={-1}>
            {d}
          </button>
        ))}
        <button type="button" className={cn(key, 'text-[15px]')} onClick={back} disabled={disabled || !value} aria-label="Borrar último número" tabIndex={-1}>
          <Delete className="size-6" strokeWidth={1.75} />
        </button>
        <button type="button" className={key} onClick={() => press('0')} disabled={disabled} tabIndex={-1}>
          0
        </button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={disabled || value.length < PIN_MIN}
          className={cn(
            'flex h-14 items-center justify-center rounded-xl text-[15px] font-semibold transition-colors duration-150 disabled:opacity-40',
            dark ? 'bg-dorado text-noche hover:bg-crema active:bg-crema' : 'bg-brand text-white hover:bg-brand-hover active:bg-brand-dark',
          )}
        >
          Entrar
        </button>
      </div>
    </div>
  )
}
