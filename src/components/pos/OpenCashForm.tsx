import { Loader2, LockOpen } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { pos } from '@/api/pos'
import { errorMessage, useFormat } from '@/hooks/useApp'
import type { CashSession } from '@/types/pos'
import { Button, cn, Input } from '../ui/primitives'
import { leerImporte } from './cash/cashUtils'

const RAPIDOS = ['0', '5000', '10000']

/** Vacío cuenta como $0: si no hay efectivo para dar vuelto, se abre igual sin escribir nada. */
const leerFondo = (raw: string) => leerImporte(raw.trim() === '' ? '0' : raw)

interface Props {
  onOpened: (session: CashSession) => void
  /** Con onCancel aparece "Cancelar" al lado de "Abrir caja" (en el diálogo de Vender). */
  onCancel?: () => void
  autoFocus?: boolean
}

/**
 * Abrir la caja: montos rápidos ($0, $5.000, $10.000), campo libre y la misma validación en Vender y en Caja.
 * Cada pantalla pone su propia presentación alrededor.
 */
export function OpenCashForm({ onOpened, onCancel, autoFocus = false }: Props) {
  const format = useFormat()
  const id = useId()
  const [raw, setRaw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const value = leerFondo(raw)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!value.ok) {
      setError(value.error)
      return
    }
    setError(null)
    setBusy(true)
    try {
      const session = await pos.abrirCaja(value.value)
      toast.success('Caja abierta. ¡Buenas ventas!')
      onOpened(session)
    } catch (err) {
      setError(err instanceof Error && err.name === 'NetworkError' ? err.message : errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-[13px] font-medium text-ink">
          Fondo inicial en efectivo
        </label>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[18px] text-muted">$</span>
          <Input
            id={id}
            autoFocus={autoFocus}
            inputMode="decimal"
            enterKeyHint="go"
            autoComplete="off"
            placeholder="0"
            value={raw}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-hint`}
            onChange={(e) => {
              setRaw(e.target.value)
              setError(null)
            }}
            className="tnum h-12 pl-8 text-[20px] font-semibold placeholder:font-normal"
          />
        </div>
        <p id={`${id}-hint`} className="text-[12.5px]">
          {error ? (
            <span role="alert" className="text-danger">
              {error}
            </span>
          ) : value.ok ? (
            <span className="text-muted">Se abre con {format.money(value.value)}. Es el cambio que dejás para dar vuelto; si no hay, dejalo en 0.</span>
          ) : (
            <span className="text-muted">Escribí el monto, por ejemplo 5.000.</span>
          )}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Montos rápidos">
        {RAPIDOS.map((m) => {
          const active = raw.trim() !== '' && value.ok && value.value === `${m}.00`
          return (
            <Button
              key={m}
              variant={active ? 'subtle' : 'secondary'}
              aria-pressed={active}
              onClick={() => {
                setRaw(m === '0' ? '0' : format.number(m, 0))
                setError(null)
              }}
              className={cn('tnum h-11 text-[15px]', active && 'ring-1 ring-brand/30')}
            >
              {format.money(m).replace(/,00$/, '')}
            </Button>
          )
        })}
      </div>
      <div className={cn('flex gap-2', onCancel ? 'justify-end' : 'flex-col')}>
        {onCancel && (
          <Button onClick={onCancel} className="h-12 px-4 text-[15px]">
            Cancelar
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={busy} className={cn('h-12 text-[15px] font-semibold', onCancel ? 'flex-1 sm:flex-none sm:px-6' : 'w-full')}>
          {busy ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden /> : <LockOpen aria-hidden />} {busy ? 'Abriendo…' : 'Abrir caja'}
        </Button>
      </div>
    </form>
  )
}
