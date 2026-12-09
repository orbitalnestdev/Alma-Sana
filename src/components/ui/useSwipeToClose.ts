import { useCallback, useLayoutEffect, useRef } from 'react'

const MOBILE = '(max-width: 639.98px)'
/** Elementos donde arrastrar tiene otro sentido (escribir, mover un control): no cierran la hoja. */
const NO_DRAG = 'textarea, input[type="range"], select, [data-no-swipe]'

/** El contenedor desplazable más cercano al dedo, dentro de la hoja. */
function scroller(from: Element | null, sheet: HTMLElement): HTMLElement | null {
  for (let el = from; el && el !== sheet.parentElement; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue
    const oy = getComputedStyle(el).overflowY
    if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) return el
  }
  return null
}

/**
 * En el celular, las hojas inferiores se cierran deslizándolas hacia abajo: desde la manija, el encabezado
 * o el contenido cuando ya está arriba del todo. Si el gesto es corto o lento, la hoja vuelve a su lugar.
 * Devuelve un ref para el `Content` del diálogo. En pantallas de 640 px o más no hace nada.
 */
export function useSwipeToClose(onClose: () => void) {
  const close = useRef(onClose)
  useLayoutEffect(() => {
    close.current = onClose
  })

  return useCallback((sheet: HTMLElement | null) => {
    if (!sheet) return
    let startY = 0
    let startT = 0
    let dy = 0
    let state: 'idle' | 'maybe' | 'drag' | 'off' = 'idle'
    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const settle = (to: string, ms: number) => {
      sheet.style.transition = reduced() ? 'none' : `transform ${ms}ms cubic-bezier(0.32, 0.72, 0, 1)`
      sheet.style.transform = to
    }
    const clear = () => {
      sheet.style.transition = ''
      sheet.style.transform = ''
    }

    const onStart = (e: TouchEvent) => {
      state = 'off'
      if (e.touches.length !== 1 || !window.matchMedia(MOBILE).matches) return
      const target = e.target as Element
      if (target.closest(NO_DRAG)) return
      const box = scroller(target, sheet)
      if (box && box.scrollTop > 0) return
      startY = e.touches[0]!.clientY
      startT = e.timeStamp
      dy = 0
      state = 'maybe'
    }

    const onMove = (e: TouchEvent) => {
      if (state === 'off' || state === 'idle') return
      dy = e.touches[0]!.clientY - startY
      if (state === 'maybe') {
        if (dy < -4) state = 'off' // va hacia arriba: es un desplazamiento normal del contenido
        else if (dy > 8) {
          state = 'drag'
          ;(document.activeElement as HTMLElement | null)?.blur?.() // baja el teclado si estaba abierto
        }
        if (state !== 'drag') return
      }
      e.preventDefault()
      sheet.style.transition = 'none'
      sheet.style.transform = `translateY(${Math.max(0, dy)}px)`
    }

    const onEnd = (e: TouchEvent) => {
      if (state !== 'drag') {
        state = 'idle'
        return
      }
      state = 'idle'
      const speed = dy / Math.max(1, e.timeStamp - startT) // px por ms
      if (dy > Math.min(140, sheet.offsetHeight * 0.3) || (dy > 40 && speed > 0.5)) {
        settle('translateY(100%)', 180)
        window.setTimeout(() => {
          close.current()
          // Si el diálogo no se cerró (por ejemplo, un cobro en curso), la hoja vuelve a su lugar.
          window.setTimeout(() => {
            if (sheet.isConnected) settle('', 220)
          }, 50)
        }, reduced() ? 0 : 170)
      } else {
        settle('', 220)
        window.setTimeout(() => sheet.isConnected && clear(), 240)
      }
    }

    sheet.addEventListener('touchstart', onStart, { passive: true })
    sheet.addEventListener('touchmove', onMove, { passive: false })
    sheet.addEventListener('touchend', onEnd)
    sheet.addEventListener('touchcancel', onEnd)
    return () => {
      sheet.removeEventListener('touchstart', onStart)
      sheet.removeEventListener('touchmove', onMove)
      sheet.removeEventListener('touchend', onEnd)
      sheet.removeEventListener('touchcancel', onEnd)
    }
  }, [])
}
