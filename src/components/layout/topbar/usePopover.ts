import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Estado de un panel desplegable anclado a un botón: se cierra con Esc (y devuelve el foco al botón)
 * o al tocar fuera.
 */
export function usePopover<T extends HTMLElement = HTMLButtonElement>() {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<T | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  const close = useCallback((returnFocus = true) => {
    setOpen(false)
    if (returnFocus) triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node
      if (panelRef.current?.contains(t) || triggerRef.current?.contains(t)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])

  return { open, setOpen, close, triggerRef, panelRef }
}

/** Botón redondo de la barra: 44 px en el celular (blanco de toque), 40 px en escritorio. */
export const iconButtonClass =
  'relative inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-brand-dark active:bg-slate-200/70 aria-expanded:bg-brand-soft aria-expanded:text-brand-dark md:size-10 pointer-coarse:size-11 [&_svg]:size-5'

/** Panel desplegable de la barra: en el celular ocupa el ancho de la pantalla bajo la barra. */
export const panelClass =
  'anim-overlay fixed inset-x-2 top-[68px] z-40 flex max-h-[calc(100dvh-80px)] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2'
