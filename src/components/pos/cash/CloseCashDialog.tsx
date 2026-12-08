import { CheckCircle2, Printer } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { pos } from '@/api/pos'
import { Dialog } from '@/components/ui/dialog'
import { Button, cn, Field, Input } from '@/components/ui/primitives'
import { Dec } from '@/domain/pricing/money'
import { errorMessage, useAppData, useFormat } from '@/hooks/useApp'
import type { CashSession } from '@/types/pos'
import { printHtml } from '@/utils/browser'
import { CashReport } from './CashReport'
import { cashReportHtml, diferenciaClase, diferenciaInfo } from './cashReportHtml'
import { leerImporte } from './cashUtils'

/** Cierre de caja: arqueo del efectivo y, después, el resumen para imprimir. */
export function CloseCashDialog({
  session,
  open,
  onClose,
  onClosed,
}: {
  session: CashSession
  open: boolean
  onClose: () => void
  onClosed: (s: CashSession) => void
}) {
  const [closed, setClosed] = useState<CashSession | null>(null)
  const finish = () => {
    if (closed) onClosed(closed)
    setClosed(null)
    onClose()
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && finish()}
      size="md"
      title={closed ? `Caja N.º ${closed.number} cerrada` : `Cerrar la caja N.º ${session.number}`}
      description={closed ? 'Este es el resumen del día. Podés imprimirlo para guardarlo.' : 'Contá el efectivo que hay en la caja y anotalo.'}
      footer={closed ? <ClosedFooter session={closed} onDone={finish} /> : undefined}
    >
      {closed ? (
        <div>
          <p role="status" className="mb-4 flex items-center gap-2 rounded-lg bg-brand-soft px-3 py-2 text-[13.5px] font-medium text-brand-dark">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden /> La caja quedó cerrada.
          </p>
          <CashReport session={closed} />
        </div>
      ) : (
        open && <CountForm session={session} onCancel={onClose} onClosed={setClosed} />
      )}
    </Dialog>
  )
}

function ClosedFooter({ session, onDone }: { session: CashSession; onDone: () => void }) {
  const format = useFormat()
  const { settings } = useAppData()
  return (
    <>
      <Button onClick={() => printHtml(`Cierre de caja N.º ${session.number}`, cashReportHtml(session, settings.businessName, format.money, settings.receipt?.address))}>
        <Printer aria-hidden /> Imprimir cierre
      </Button>
      <Button variant="primary" onClick={onDone} autoFocus>
        Listo
      </Button>
    </>
  )
}

function CountForm({ session, onCancel, onClosed }: { session: CashSession; onCancel: () => void; onClosed: (s: CashSession) => void }) {
  const format = useFormat()
  const countId = useId()
  const noteId = useId()
  const [raw, setRaw] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const s = session.summary

  const counted = raw.trim() ? leerImporte(raw) : null
  const diff = counted?.ok ? new Dec(counted.value).minus(s.expectedCash) : null
  const info = diff ? diferenciaInfo(diff.toFixed(2), format.money) : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const r = leerImporte(raw, { vacio: 'Escribí cuánto efectivo contaste (puede ser 0).' })
    if (!r.ok) {
      setError(r.error)
      return
    }
    setBusy(true)
    try {
      const closed = await pos.cerrarCaja(r.value, note.trim())
      toast.success('Caja cerrada')
      onClosed(closed)
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="rounded-xl bg-noche px-4 py-3.5 text-crema">
        <p className="text-[12.5px] text-lavanda-claro">Efectivo que debería haber en la caja</p>
        <p className="tnum text-[28px] leading-tight font-semibold text-dorado">{format.money(s.expectedCash)}</p>
        <p className="tnum mt-1 text-[12px] text-lavanda-claro">
          Fondo {format.money(session.openingCash)} + cobrado {format.money(s.byMethod.cash)} + ingresos {format.money(s.movementsIn)} − retiros {format.money(s.movementsOut)}
        </p>
      </div>

      <Field label="¿Cuánto efectivo contaste?" htmlFor={countId} error={error ?? undefined} hint="Billetes y monedas, incluido el fondo inicial.">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[22px] text-muted">$</span>
          <Input
            id={countId}
            autoFocus
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            value={raw}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${countId}-diff`}
            onChange={(e) => {
              setRaw(e.target.value)
              setError(null)
            }}
            className="tnum h-14 pl-9 text-[26px] font-semibold"
          />
        </div>
      </Field>

      <div
        id={`${countId}-diff`}
        aria-live="polite"
        className={cn(
          'flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 py-2.5 ring-1 ring-inset',
          !info && 'bg-slate-50 text-muted ring-line',
          info?.tone === 'ok' && 'bg-brand-soft ring-brand/20',
          info?.tone === 'over' && 'bg-amber-50 ring-amber-200',
          info?.tone === 'short' && 'bg-red-50 ring-red-200',
        )}
      >
        {info ? (
          <>
            <span className="text-[13px] text-ink">Diferencia</span>
            <span className={cn('tnum text-[18px] font-semibold', diferenciaClase[info.tone])}>{info.label}</span>
          </>
        ) : (
          <span className="text-[13px]">{counted && !counted.ok ? counted.error : 'Cuando escribas el monto, te mostramos si cuadra.'}</span>
        )}
      </div>

      <Field label="Nota" optional htmlFor={noteId} hint={info && info.tone !== 'ok' ? 'Si hay diferencia, anotá lo que sepas (por ejemplo, un vuelto mal dado).' : undefined}>
        <Input id={noteId} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} enterKeyHint="done" className="max-sm:min-h-11 max-sm:text-[16px]" />
      </Field>

      <div className="flex flex-col-reverse gap-2 border-t border-line pt-3 sm:flex-row sm:justify-end">
        <Button onClick={onCancel} className="max-sm:min-h-11">
          Cancelar
        </Button>
        <Button type="submit" variant="primary" disabled={busy} className="max-sm:min-h-11">
          {busy ? 'Cerrando…' : 'Confirmar cierre'}
        </Button>
      </div>
    </form>
  )
}
