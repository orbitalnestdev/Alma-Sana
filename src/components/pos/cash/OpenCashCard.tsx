import { LockOpen, Wallet } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { pos } from '@/api/pos'
import { Button, Card, cn, Field, Input } from '@/components/ui/primitives'
import { useAction, useFormat } from '@/hooks/useApp'
import type { CashSession } from '@/types/pos'
import { leerImporte } from './cashUtils'

const RAPIDOS = ['0', '5000', '10000']

/** Caja cerrada: se abre con el fondo inicial en efectivo. */
export function OpenCashCard({ onOpened }: { onOpened: (s: CashSession) => void }) {
  const format = useFormat()
  const action = useAction()
  const id = useId()
  const [raw, setRaw] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const r = leerImporte(raw, { vacio: 'Ingresá el fondo inicial (puede ser 0).' })
    if (!r.ok) {
      setError(r.error)
      return
    }
    setError(null)
    setBusy(true)
    let abierta: CashSession | null = null
    await action(async () => {
      abierta = await pos.abrirCaja(r.value)
    }, 'Caja abierta. ¡Buenas ventas!')
    setBusy(false)
    if (abierta) onOpened(abierta)
  }

  const value = leerImporte(raw)
  return (
    <Card className="mx-auto max-w-xl overflow-hidden">
      <div className="flex items-center gap-3 bg-noche px-5 py-5 text-crema">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-noche-alto text-dorado">
          <Wallet className="size-5.5" aria-hidden />
        </span>
        <div>
          <h2 className="text-[17px] font-semibold text-crema">La caja está cerrada</h2>
          <p className="text-[13px] text-lavanda-claro">Abrila para empezar a vender. Contá el efectivo con el que arrancás.</p>
        </div>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4 px-5 py-5" noValidate>
        <Field label="Fondo inicial en efectivo" htmlFor={id} error={error ?? undefined} hint="El cambio que dejás en la caja al empezar el día.">
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[18px] text-muted">$</span>
            <Input
              id={id}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={raw}
              aria-invalid={error ? true : undefined}
              onChange={(e) => {
                setRaw(e.target.value)
                setError(null)
              }}
              className="tnum h-12 pl-8 text-[20px] font-semibold"
            />
          </div>
        </Field>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Montos rápidos">
          {RAPIDOS.map((m) => {
            const active = value.ok && value.value === `${m}.00`
            return (
              <Button key={m} size="sm" variant={active ? 'subtle' : 'secondary'} aria-pressed={active} onClick={() => setRaw(m === '0' ? '0' : format.number(m, 0))} className={cn('tnum min-w-20', active && 'ring-1 ring-brand/30')}>
                {format.money(m).replace(/,00$/, '')}
              </Button>
            )
          })}
        </div>
        <Button type="submit" variant="primary" disabled={busy} className="h-11 text-[15px]">
          <LockOpen aria-hidden /> {busy ? 'Abriendo…' : 'Abrir caja'}
        </Button>
      </form>
    </Card>
  )
}
