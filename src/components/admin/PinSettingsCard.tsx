import { KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { api } from '@/api/client'
import { PIN_MAX, PIN_MIN } from '@/auth/PinPad'
import { Button, Card, CardHeader, Field, Input } from '@/components/ui/primitives'
import { useAction } from '@/hooks/useApp'

type PinRole = 'counter' | 'admin'

const LABELS: Record<PinRole, { title: string; hint: string }> = {
  counter: { title: 'PIN de mostrador', hint: 'Abre la calculadora, productos e historial. Lo usa todo el equipo.' },
  admin: { title: 'PIN de administración', hint: 'Además abre Administración: porcentajes, proveedores y configuración.' },
}

function validPin(pin: string): string | null {
  if (!/^\d+$/.test(pin)) return 'Usá solo números.'
  if (pin.length < PIN_MIN || pin.length > PIN_MAX) return `Tiene que tener entre ${PIN_MIN} y ${PIN_MAX} números.`
  if (/^(\d)\1+$/.test(pin) || '0123456789'.includes(pin) || '9876543210'.includes(pin)) return 'Es muy fácil de adivinar. Elegí otro.'
  return null
}

function PinForm({ role }: { role: PinRole }) {
  const run = useAction()
  const [pin, setPin] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const id = `pin-${role}`

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const problem = validPin(pin) ?? (pin !== repeat ? 'Los dos PIN no coinciden.' : null)
    setError(problem)
    if (problem) return
    setBusy(true)
    const ok = await run(() => api('PUT', '/auth/pins', { role, pin }), `${LABELS[role].title} actualizado`)
    setBusy(false)
    if (ok) {
      setPin('')
      setRepeat('')
    }
  }

  const onlyDigits = (v: string) => v.replace(/\D/g, '').slice(0, PIN_MAX)

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <div>
        <p className="text-[13.5px] font-medium">{LABELS[role].title}</p>
        <p className="text-[12.5px] text-muted">{LABELS[role].hint}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="PIN nuevo" htmlFor={`${id}-new`}>
          <Input
            id={`${id}-new`}
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            value={pin}
            onChange={(e) => setPin(onlyDigits(e.target.value))}
            aria-invalid={error ? true : undefined}
          />
        </Field>
        <Field label="Repetí el PIN" htmlFor={`${id}-repeat`}>
          <Input
            id={`${id}-repeat`}
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            value={repeat}
            onChange={(e) => setRepeat(onlyDigits(e.target.value))}
            aria-invalid={error ? true : undefined}
          />
        </Field>
      </div>
      {error && (
        <p role="alert" className="text-[12.5px] text-danger">
          {error}
        </p>
      )}
      <div>
        <Button type="submit" variant="secondary" size="sm" disabled={busy || !pin}>
          Cambiar {role === 'counter' ? 'PIN de mostrador' : 'PIN de administración'}
        </Button>
      </div>
    </form>
  )
}

/** Cambio de los PIN de acceso. Al cambiar uno, se cierran las sesiones abiertas con ese PIN en otros dispositivos. */
export function PinSettingsCard() {
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <KeyRound className="size-4 text-lavanda" aria-hidden /> Acceso con PIN
          </span>
        }
        description={`Entre ${PIN_MIN} y ${PIN_MAX} números. Al cambiar un PIN se cierran las sesiones abiertas con ese PIN en los otros dispositivos.`}
      />
      <div className="flex flex-col gap-6 px-5 py-5">
        <PinForm role="counter" />
        <div className="h-px bg-line" aria-hidden />
        <PinForm role="admin" />
      </div>
    </Card>
  )
}
