import { evaluateCalculator, toMoneyInput } from '@/domain/pricing/calculator'
import { parseMoneyInput } from '@/domain/pricing/money'
import { describe, expect, it } from 'vitest'
import { availableOptions, defaultSelection, reconcileSelection, resolveOptions } from '@/domain/pricing/options'
import { createSeedData, SEED_IDS } from '@/domain/settings/seed'

let n = 0
const seed = () => createSeedData('2026-01-01T00:00:00.000Z', (p) => `${p}_${++n}`)

describe('Filtrado de opciones por tipo de producto', () => {
  it('cada tipo ve solo sus ganancias', () => {
    const data = seed()
    const sueltos = availableOptions(data.options, 'profit', SEED_IDS.sueltos)
    const paquetes = availableOptions(data.options, 'profit', SEED_IDS.paquetes)
    expect(sueltos.map((o) => o.percent)).toEqual(['70'])
    expect(paquetes.map((o) => o.percent)).toEqual(['50'])
  })

  it('no ofrece opciones desactivadas', () => {
    const data = seed()
    const iva27 = data.options.find((o) => o.name === 'IVA 27%')!
    iva27.active = false
    const taxes = resolveOptions(data.options, data.presentations, SEED_IDS.sueltos).taxes
    expect(taxes.map((o) => o.name)).toEqual(['IVA 10,5%', 'IVA 21%'])
  })

  it('presentaciones por tipo, ordenadas por tamaño', () => {
    const data = seed()
    const r = resolveOptions(data.options, data.presentations, SEED_IDS.sueltos)
    expect(r.presentations.map((p) => p.name)).toEqual(['100 gramos', '250 gramos', '500 gramos', '1 kilogramo'])
  })
})

describe('Selección predeterminada', () => {
  it('Sueltos: sin descuento, IVA 21%, flete 15%, ganancia 70%', () => {
    const data = seed()
    const s = defaultSelection(data.options, SEED_IDS.sueltos)
    const name = (id: string) => data.options.find((o) => o.id === id)?.name
    expect(s.hasDiscount).toBe('no')
    expect(s.ivaCondition).toBe('add')
    expect(name(s.taxOptionId)).toBe('IVA 21%')
    expect(s.hasFreight).toBe('yes')
    expect(name(s.freightOptionId)).toBe('Flete estándar')
    expect(name(s.profitOptionId)).toBe('Ganancia sueltos')
  })

  it('Paquetes: descuento 20% activado y ganancia 50%', () => {
    const data = seed()
    const s = defaultSelection(data.options, SEED_IDS.paquetes)
    const name = (id: string) => data.options.find((o) => o.id === id)?.name
    expect(s.hasDiscount).toBe('yes')
    expect(name(s.discountOptionId)).toBe('Descuento 20%')
    expect(name(s.profitOptionId)).toBe('Ganancia paquetes')
  })

  it('invalida opciones incompatibles al cambiar de tipo', () => {
    const data = seed()
    const sueltos = defaultSelection(data.options, SEED_IDS.sueltos)
    const patch = reconcileSelection(sueltos, data.options, SEED_IDS.paquetes)
    const name = (id?: string) => data.options.find((o) => o.id === id)?.name
    expect(name(patch.profitOptionId)).toBe('Ganancia paquetes')
  })

  it('si se desactiva la opción elegida, vuelve a un valor válido', () => {
    const data = seed()
    const s = defaultSelection(data.options, SEED_IDS.sueltos)
    data.options.find((o) => o.id === s.taxOptionId)!.active = false
    const patch = reconcileSelection(s, data.options, SEED_IDS.sueltos)
    expect(patch.taxOptionId).toBe('')
  })
})


describe('Evaluación de la calculadora', () => {
  it('no muestra precio si falta el costo y explica qué falta', () => {
    const data = seed()
    const sel = defaultSelection(data.options, SEED_IDS.sueltos)
    const r = evaluateCalculator({ ...sel, productTypeId: SEED_IDS.sueltos, productId: '', productName: '', cost: '' }, data)
    expect(r.status).toBe('incomplete')
    if (r.status === 'incomplete') expect(r.missing[0]).toMatch(/kilogramo/)
  })

  it('calcula el caso de la planilla con los valores predeterminados', () => {
    const data = seed()
    const sueltos = evaluateCalculator(
      { ...defaultSelection(data.options, SEED_IDS.sueltos), productTypeId: SEED_IDS.sueltos, productId: '', productName: '', cost: '22.357' },
      data,
    )
    expect(sueltos.status === 'ok' && sueltos.breakdown.finalPrice.toFixed()).toBe('52886.60135')
    const paquetes = evaluateCalculator(
      { ...defaultSelection(data.options, SEED_IDS.paquetes), productTypeId: SEED_IDS.paquetes, productId: '', productName: '', cost: '2.198,69' },
      data,
    )
    expect(paquetes.status === 'ok' && paquetes.breakdown.finalPrice.toFixed()).toBe('3671.372562')
  })

  it('IVA incluido y sin IVA usan factor 1 pero conservan la condición', () => {
    const data = seed()
    const base = { ...defaultSelection(data.options, SEED_IDS.paquetes), hasDiscount: 'no' as const, productTypeId: SEED_IDS.paquetes, productId: '', productName: '', cost: '1000' }
    const included = evaluateCalculator({ ...base, ivaCondition: 'included' }, data)
    const exempt = evaluateCalculator({ ...base, ivaCondition: 'exempt' }, data)
    expect(included.status === 'ok' && included.breakdown.finalPrice.toFixed()).toBe('1725')
    expect(exempt.status === 'ok' && exempt.breakdown.finalPrice.toFixed()).toBe('1725')
    expect(included.status === 'ok' && included.ivaCondition).toBe('included')
    expect(exempt.status === 'ok' && exempt.ivaCondition).toBe('exempt')
  })

  it('toMoneyInput es reversible con parseMoneyInput', () => {
    for (const v of ['22357', '2198.69', '0.5', '1234567.891']) {
      expect(parseMoneyInput(toMoneyInput(v))).toEqual({ ok: true, value: v })
    }
  })
})
