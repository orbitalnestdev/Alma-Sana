import { Lightbulb, TriangleAlert } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/components/ui/primitives'
import { GUIDE_SECTIONS, SHOTS, type GuideSectionId, type ShotName } from './guideData'

/** Sección de la guía con su ancla. El margen de arriba deja lugar a la barra fija al saltar desde el índice. */
export function GuideSection({ id, title, intro, children }: { id: GuideSectionId; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-24 border-t border-line pt-8 first:border-t-0 first:pt-0">
      <h2 id={`${id}-titulo`} className="text-[20px] font-semibold tracking-tight">
        {title}
      </h2>
      {intro && <p className="mt-1.5 text-[14px] text-muted">{intro}</p>}
      <div className="mt-5 flex flex-col gap-5">{children}</div>
    </section>
  )
}

/** Subtítulo dentro de una sección, con ancla propia si hace falta enlazarlo. */
export function Sub({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className="scroll-mt-24 text-[15px] font-semibold tracking-tight">
      {children}
    </h3>
  )
}

/** Párrafo de la guía. */
export function P({ children }: { children: ReactNode }) {
  return <p className="text-[14px] leading-relaxed">{children}</p>
}

/** Pasos numerados. */
export function Steps({ children }: { children: ReactNode }) {
  return <ol className="flex list-decimal flex-col gap-2 pl-5 text-[14px] leading-relaxed marker:font-semibold marker:text-brand-dark">{children}</ol>
}

/** Lista sin orden. */
export function Bullets({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[14px] leading-relaxed marker:text-lavanda">{children}</ul>
}

/** Nombre de un botón o texto de la pantalla, para que se encuentre fácil. */
export function Ui({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-ink">{children}</strong>
}

/** Aviso: "Tip" para un consejo, "Ojo" para algo que conviene no pasar por alto. */
export function Note({ tone = 'tip', children }: { tone?: 'tip' | 'ojo'; children: ReactNode }) {
  const tip = tone === 'tip'
  return (
    <aside
      className={cn(
        'flex gap-3 rounded-xl px-4 py-3 text-[13.5px] leading-relaxed ring-1 ring-inset',
        tip ? 'bg-brand-soft text-ink ring-brand/20' : 'bg-amber-50 text-amber-950 ring-amber-200',
      )}
    >
      {tip ? <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-dark" aria-hidden /> : <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-800" aria-hidden />}
      <div className="min-w-0">
        <span className={cn('font-semibold', tip ? 'text-brand-dark' : 'text-amber-900')}>{tip ? 'Tip: ' : 'Ojo: '}</span>
        {children}
      </div>
    </aside>
  )
}

/**
 * Captura con epígrafe. Carga diferida y tamaño reservado (sin saltos al cargar).
 * `maxWidth` limita las capturas de celular y de ventanas para que no se vean gigantes.
 */
export function Shot({ name, alt, caption, maxWidth }: { name: ShotName; alt: string; caption: ReactNode; maxWidth?: number }) {
  const [width, height] = SHOTS[name]
  return (
    <figure className="flex flex-col gap-2" style={{ maxWidth: maxWidth ?? width }}>
      <img
        src={`/guia/${name}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        className="h-auto w-full rounded-xl border border-line bg-surface shadow-xs"
      />
      <figcaption className="text-[12.5px] leading-snug text-muted">{caption}</figcaption>
    </figure>
  )
}

/** Dos capturas lado a lado en pantallas medianas; una debajo de otra en el celular. */
export function ShotRow({ children }: { children: ReactNode }) {
  return <div className="grid items-start gap-5 sm:grid-cols-2">{children}</div>
}

/** Tabla simple de dos columnas (atajos, qué puede hacer cada PIN). */
export function KeyTable({ caption, head, rows }: { caption: string; head: [string, string]; rows: Array<[ReactNode, ReactNode]> }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full text-left text-[13.5px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-slate-50 text-[12px] tracking-wide text-muted uppercase">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">
              {head[0]}
            </th>
            <th scope="col" className="px-4 py-2.5 font-medium">
              {head[1]}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(([a, b], i) => (
            <tr key={i}>
              <td className="px-4 py-2.5 align-top whitespace-nowrap">{a}</td>
              <td className="px-4 py-2.5 align-top">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Pregunta frecuente desplegable. */
export function Faq({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details className="group rounded-xl border border-line bg-surface px-4 py-1 open:pb-4">
      {/* El renglón entero es el blanco de toque: 44 px de alto en el celular y la tablet, igual que el resto de la app. */}
      <summary className="flex min-h-10 cursor-pointer list-none items-center py-2 text-[14px] font-semibold marker:hidden max-lg:min-h-11 pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
        <span className="flex w-full items-start justify-between gap-3">
          {question}
          <span aria-hidden className="mt-0.5 text-[16px] leading-none text-brand-dark transition-transform duration-150 group-open:rotate-45">
            +
          </span>
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-3">{children}</div>
    </details>
  )
}

/**
 * Índice con anclas. En pantallas grandes queda fijo al costado y marca la sección que se está leyendo;
 * en el celular aparece arriba, antes del contenido.
 */
export function GuideToc() {
  const [active, setActive] = useState<string>(GUIDE_SECTIONS[0].id)

  useEffect(() => {
    // La sección activa es la última cuyo título ya pasó la barra de arriba (o la primera, si todavía no pasó ninguna).
    let frame = 0
    const update = () => {
      frame = 0
      let current: string = GUIDE_SECTIONS[0].id
      for (const s of GUIDE_SECTIONS) {
        const node = document.getElementById(s.id)
        if (node && node.getBoundingClientRect().top <= 140) current = s.id
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    frame = requestAnimationFrame(update)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <nav aria-label="Índice de la guía" className="rounded-xl border border-line bg-surface p-4 shadow-xs lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
      <p className="mb-2 text-[11px] font-medium tracking-[0.08em] text-muted uppercase">En esta guía</p>
      <ol className="grid grid-cols-2 gap-x-3 gap-y-0.5 sm:grid-cols-3 lg:grid-cols-1">
        {GUIDE_SECTIONS.map((s, i) => {
          const current = active === s.id
          return (
            <li key={s.id} className="min-w-0">
              <a
                href={`#${s.id}`}
                onClick={() => setActive(s.id)}
                aria-current={current ? 'location' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-2 rounded-lg px-2 text-[13.5px] transition-colors duration-150 lg:min-h-8 lg:pointer-coarse:min-h-11',
                  current ? 'bg-brand-soft font-medium text-brand-dark' : 'text-ink hover:bg-slate-100',
                )}
              >
                <span className="tnum w-4 shrink-0 text-[12px] text-muted">{i + 1}</span>
                <span className="min-w-0 py-1 leading-snug">{s.title}</span>
              </a>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
