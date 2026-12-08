import { formatPercent } from '@/domain/pricing/money'
import type { CommercialOption } from '@/types'
import type { Choice } from '../ui/choice'

/** Pastilla de opción: porcentaje destacado y el nombre solo si agrega información. */
export function optionChoices(options: CommercialOption[]): Choice<string>[] {
  return options.map((o) => {
    const pct = formatPercent(o.percent)
    const showName = !o.name.replace(/\s/g, '').includes(pct.replace(/\s/g, ''))
    return {
      value: o.id,
      label: (
        <>
          <span className="font-semibold">{pct}</span>
          {showName && <span className="font-normal opacity-75">{o.name}</span>}
        </>
      ),
    }
  })
}
