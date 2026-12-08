import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BookOpen, ExternalLink, MessageCircle } from 'lucide-react'
import { Dialog } from '@/components/ui/dialog'
import { Button, Field, Input, cn } from '@/components/ui/primitives'
import { titleForPath } from '@/components/layout/navigation'
import { SUPPORT_KINDS, buildMessage, loadSupportNumber, whatsappUrl, type SupportKind } from './support'

interface SupportApi {
  open: (kind?: SupportKind) => void
}

const SupportContext = createContext<SupportApi | null>(null)

export function useSupport(): SupportApi {
  const ctx = useContext(SupportContext)
  if (!ctx) throw new Error('useSupport fuera de SupportProvider')
  return ctx
}

const NAME_KEY = 'almasana:soporte:nombre'

export function SupportProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false)
  const [kind, setKind] = useState<SupportKind>('question')
  const open = useCallback((k?: SupportKind) => {
    if (k) setKind(k)
    setOpen(true)
  }, [])
  const value = useMemo(() => ({ open }), [open])
  return (
    <SupportContext.Provider value={value}>
      {children}
      <SupportDialog open={isOpen} onOpenChange={setOpen} kind={kind} onKindChange={setKind} />
    </SupportContext.Provider>
  )
}

function SupportDialog({
  open,
  onOpenChange,
  kind,
  onKindChange,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  kind: SupportKind
  onKindChange: (k: SupportKind) => void
}) {
  const location = useLocation()
  const [number, setNumber] = useState<string | null | undefined>(undefined)
  const [text, setText] = useState('')
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '')
  const [error, setError] = useState<string | null>(null)
  const textId = useId()
  const errorId = useId()
  const current = SUPPORT_KINDS.find((k) => k.value === kind)!

  useEffect(() => {
    if (!open) return
    let alive = true
    void loadSupportNumber().then((n) => alive && setNumber(n))
    return () => {
      alive = false
    }
  }, [open])

  const send = () => {
    if (text.trim().length < 5) {
      setError('Contanos en una o dos frases qué necesitás.')
      return
    }
    if (!number) return
    localStorage.setItem(NAME_KEY, name.trim())
    const msg = buildMessage({ kind, text, name, screen: titleForPath(location.pathname).label })
    window.open(whatsappUrl(number, msg), '_blank', 'noopener,noreferrer')
    setText('')
    setError(null)
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Ayuda y soporte"
      description="Escribinos y te respondemos por WhatsApp. Antes, quizás la guía ya lo explica."
      footer={
        number === null ? undefined : (
          <>
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={send} disabled={!number}>
              <MessageCircle aria-hidden />
              Enviar por WhatsApp
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <Link
          to="/ayuda"
          onClick={() => onOpenChange(false)}
          className="flex items-center gap-3 rounded-xl border border-line bg-brand-soft/60 px-4 py-3 transition-colors hover:border-brand/40"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-dark">
            <BookOpen className="size-[18px]" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-[14px] font-medium">Guía de uso</span>
            <span className="block text-[12.5px] text-muted">Paso a paso con capturas: vender, caja, productos y stock.</span>
          </span>
        </Link>

        {number === null ? (
          <p className="rounded-xl border border-line px-4 py-3 text-[13.5px] text-muted">
            El WhatsApp de soporte todavía no está configurado. Mientras tanto podés escribirnos desde{' '}
            <a href="https://kaptativa.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-dark hover:underline">
              kaptativa.com <ExternalLink className="size-3.5" aria-hidden />
            </a>
            .
          </p>
        ) : (
          <>
            <fieldset>
              <legend className="mb-2 text-[13px] font-medium">¿Qué necesitás?</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {SUPPORT_KINDS.map((k) => (
                  <label
                    key={k.value}
                    className={cn(
                      'cursor-pointer rounded-xl border px-3 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40',
                      kind === k.value ? 'border-brand bg-brand-soft' : 'border-line hover:border-brand/40',
                    )}
                  >
                    <input type="radio" name="soporte-tipo" value={k.value} checked={kind === k.value} onChange={() => onKindChange(k.value)} className="sr-only" />
                    <span className="block text-[13.5px] font-medium">{k.label}</span>
                    <span className="block text-[12px] text-muted">{k.hint}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor={textId} className="mb-1.5 block text-[13px] font-medium">
                Contanos
              </label>
              <textarea
                id={textId}
                value={text}
                onChange={(e) => {
                  setText(e.target.value)
                  if (error) setError(null)
                }}
                rows={4}
                maxLength={1000}
                placeholder={current.placeholder}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className="w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-[14px] outline-none placeholder:text-muted/80 focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
              {error && (
                <p id={errorId} className="mt-1 text-[12.5px] text-red-700">
                  {error}
                </p>
              )}
            </div>
            <Field label="Tu nombre" optional htmlFor="soporte-nombre">
              <Input id="soporte-nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="given-name" />
            </Field>
            <p className="text-[12px] text-muted">Se abre WhatsApp con el mensaje listo; lo revisás y lo mandás. Agregamos solos en qué pantalla estabas.</p>
          </>
        )}
      </div>
    </Dialog>
  )
}

/** Globo flotante de ayuda. No se muestra en Vender, donde molestaría al cobrar (ahí está en el menú). */
export function SupportBubble() {
  const { open } = useSupport()
  const location = useLocation()
  if (location.pathname.startsWith('/vender')) return null
  return (
    <button
      type="button"
      onClick={() => open()}
      className="no-print fixed right-4 bottom-4 z-20 flex h-12 items-center gap-2 rounded-full bg-noche pr-4 pl-3.5 text-[14px] font-medium text-white shadow-pop transition-colors hover:bg-noche-alto focus-visible:ring-2 focus-visible:ring-dorado focus-visible:outline-none sm:right-6 sm:bottom-6"
    >
      <MessageCircle className="size-5 text-dorado" aria-hidden />
      Ayuda
    </button>
  )
}
