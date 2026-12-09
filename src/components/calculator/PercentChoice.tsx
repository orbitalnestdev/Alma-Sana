import { useCallback, useRef } from 'react'
import { customOptionId, customOptionText, isCustomOption } from '@/domain/pricing/options'
import { ChoiceGroup, type Choice } from '../ui/choice'
import { Input } from '../ui/primitives'

interface Props {
  label: string
  /** Id de la opción elegida, o el de un porcentaje escrito a mano (ver customOptionId). */
  value: string
  onChange: (value: string) => void
  choices: Choice<string>[]
  /** Mensaje si lo escrito no es un porcentaje válido. */
  error?: string
}

const CUSTOM = '__custom'

/** Opciones de porcentaje en pastillas, más "Otro %" para escribir uno que no está en la lista. */
export function PercentChoice({ label, value, onChange, choices, error }: Props) {
  const custom = isCustomOption(value)
  // El cursor va al campo solo cuando se toca "Otro %", no al cargar un cálculo ya hecho.
  const justChosen = useRef(false)
  const focusIfChosen = useCallback((el: HTMLInputElement | null) => {
    if (el && justChosen.current) el.focus()
    justChosen.current = false
  }, [])
  const text = customOptionText(value)

  return (
    <div className="flex flex-col gap-2">
      <ChoiceGroup
        label={label}
        variant="pill"
        value={custom ? CUSTOM : value}
        onChange={(v) => {
          if (v !== CUSTOM) onChange(v)
          else if (!custom) {
            justChosen.current = true
            onChange(customOptionId(''))
          }
        }}
        choices={[...choices, { value: CUSTOM, label: 'Otro %' }]}
      />
      {custom && (
        <div>
          <div className="relative w-36">
            <Input
              ref={focusIfChosen}
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              aria-label={`${label}: porcentaje a mano`}
              aria-invalid={text.trim() && error ? true : undefined}
              placeholder="Ej.: 12,5"
              maxLength={8}
              className="tnum pr-9 font-semibold"
              value={text}
              onChange={(e) => onChange(customOptionId(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  e.currentTarget.blur()
                }
              }}
            />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" aria-hidden>
              %
            </span>
          </div>
          {text.trim() && error && (
            <p role="alert" className="mt-1 text-[12.5px] text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
