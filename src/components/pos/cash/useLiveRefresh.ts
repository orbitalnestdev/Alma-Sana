import { useEffect, useRef } from 'react'

/** Vuelve a cargar al volver a la pestaña y cada `ms` mientras la pestaña está visible. */
export function useLiveRefresh(refresh: () => void, ms = 30_000) {
  const ref = useRef(refresh)
  useEffect(() => {
    ref.current = refresh
  })
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') ref.current()
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') ref.current()
    }, ms)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ms])
}
