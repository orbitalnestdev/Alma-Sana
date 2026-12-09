import { ArrowUpRight } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { CalculatorPage } from './CalculatorPage'

/** Cambia un atributo del <head> mientras la pantalla está abierta y lo devuelve al salir. */
function useHeadAttr(selector: string, attr: string, value: string) {
  useEffect(() => {
    const el = document.querySelector(selector)
    if (!el) return
    const before = el.getAttribute(attr)
    el.setAttribute(attr, value)
    return () => {
      if (before === null) el.removeAttribute(attr)
      else el.setAttribute(attr, before)
    }
  }, [selector, attr, value])
}

/**
 * Link rápido a la calculadora (/calcular), pensado para el celular del mostrador: sin menú ni barra
 * inferior, y sin guardar nada (ni cálculos ni productos). Pide el PIN de mostrador como el resto.
 * Usa su propio manifest, así "Agregar a pantalla de inicio" instala un ícono que abre directo acá.
 */
export function QuickCalculatorPage() {
  useHeadAttr('link[rel="manifest"]', 'href', '/manifest-calculadora.webmanifest')
  useHeadAttr('link[rel="apple-touch-icon"]', 'href', '/accesos/calculadora-apple.png')
  useHeadAttr('meta[name="apple-mobile-web-app-title"]', 'content', 'Calculadora')
  useEffect(() => {
    const before = document.title
    document.title = 'Calculadora · Alma Sana'
    return () => {
      document.title = before
    }
  }, [])

  return (
    <div className="min-h-dvh">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-lavanda shadow-xs">
              <img src="/marca/isotipo-blanco.png" alt="" width={26} height={26} className="size-[26px]" />
            </span>
            <span className="truncate text-[15px] font-semibold tracking-tight text-brand-dark">Alma Sana</span>
          </div>
          <Link
            to="/vender"
            className="-mr-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-[13px] font-medium text-brand-dark transition-colors hover:bg-brand-soft active:bg-brand-soft"
          >
            Abrir la app <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </header>
      <main id="contenido" className="mx-auto w-full max-w-[1280px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <CalculatorPage quick />
      </main>
    </div>
  )
}
