import * as DialogPrimitive from '@radix-ui/react-dialog'
import { AlertTriangle, X } from 'lucide-react'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Button, cn } from './primitives'
import { useSwipeToClose } from './useSwipeToClose'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}

const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl' }

/**
 * En el celular (menos de 640 px) los diálogos son hojas inferiores: ocupan el ancho, quedan al alcance
 * del pulgar, suben desde abajo (`.anim-dialog` en index.css) y respetan la barra de gestos del teléfono.
 * Desde 640 px siguen centrados. Se suma a las clases de un diálogo centrado con `fixed top-1/2 left-1/2`.
 */
export const sheetClasses =
  'max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 ' +
  'max-sm:max-h-[calc(100dvh-max(env(safe-area-inset-top),12px)-12px)] max-sm:rounded-t-2xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 ' +
  'max-sm:pb-[env(safe-area-inset-bottom)]'

/** Manija de la hoja inferior: avisa que se puede deslizar hacia abajo para cerrar. Solo en el celular. */
export function SheetHandle() {
  return <div aria-hidden className="pointer-events-none absolute top-1.5 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-slate-300 sm:hidden" />
}

export function Dialog({ open, onOpenChange, title, description, children, footer, size = 'md' }: DialogProps) {
  const swipeRef = useSwipeToClose(() => onOpenChange(false))
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="anim-overlay fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          ref={swipeRef}
          className={cn(
            'anim-dialog fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col',
            'rounded-xl border border-line bg-surface shadow-pop focus:outline-none',
            sizes[size],
            sheetClasses,
          )}
        >
          <SheetHandle />
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <DialogPrimitive.Title className="text-[15px] font-semibold tracking-tight">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-0.5 text-[13px] text-muted">{description}</DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Cerrar" className="-mt-1 -mr-2 max-sm:size-11 max-sm:-mt-2.5 max-sm:-mr-3">
                <X />
              </Button>
            </DialogPrimitive.Close>
          </div>
          {/* Enfocable para poder desplazarlo con el teclado cuando el contenido no tiene controles. */}
          <div tabIndex={0} className="min-h-0 flex-1 overscroll-contain overflow-y-auto px-5 py-4 focus-visible:-outline-offset-2">
            {children}
          </div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3 max-sm:*:flex-1">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// ───────────── Confirmación ─────────────

interface ConfirmOptions {
  title: string
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>
const ConfirmContext = createContext<ConfirmFn | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((value: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>((options) => {
    setState(options)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const close = (value: boolean) => {
    resolver.current?.(value)
    resolver.current = null
    setState(null)
  }

  const tone = state?.tone ?? 'danger'
  const swipeRef = useSwipeToClose(() => close(false))
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <DialogPrimitive.Root open={state !== null} onOpenChange={(open) => !open && close(false)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="anim-overlay fixed inset-0 z-40 bg-slate-900/40" />
          <DialogPrimitive.Content
            ref={swipeRef}
            role="alertdialog"
            className={cn(
              'anim-dialog fixed top-1/2 left-1/2 z-50 w-[calc(100vw-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-line bg-surface p-5 shadow-pop focus:outline-none',
              sheetClasses,
              'max-sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]',
            )}
          >
            <SheetHandle />
            <div className="flex gap-3">
              <div
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-full',
                  tone === 'danger' ? 'bg-red-50 text-danger' : 'bg-brand-soft text-brand',
                )}
              >
                <AlertTriangle className="size-4.5" />
              </div>
              <div className="min-w-0">
                <DialogPrimitive.Title className="text-[15px] font-semibold">{state?.title}</DialogPrimitive.Title>
                <DialogPrimitive.Description asChild>
                  <div className="mt-1 text-[13.5px] text-muted">{state?.description}</div>
                </DialogPrimitive.Description>
              </div>
            </div>
            {/* En el celular: botones anchos y apilados, la acción arriba (al alcance del pulgar). */}
            <div className="mt-5 flex justify-end gap-2 max-sm:flex-col-reverse max-sm:*:h-12">
              <Button onClick={() => close(false)}>{state?.cancelLabel ?? 'Cancelar'}</Button>
              <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={() => close(true)} autoFocus>
                {state?.confirmLabel ?? 'Confirmar'}
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm debe usarse dentro de ConfirmProvider')
  return ctx
}
