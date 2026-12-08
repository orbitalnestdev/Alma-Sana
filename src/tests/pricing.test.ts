import { describe, expect, it } from 'vitest'
import {
  calculatePrice,
  effectiveIvaPercent,
  presentationPrice,
  priceForGrams,
  PricingError,
  roundCommercial,
  tryCalculatePrice,
} from '@/domain/pricing/engine'
import { formatMoney, formatNumber, formatPercent, parseMoneyInput, parsePercentInput } from '@/domain/pricing/money'

const money = (v: Parameters<typeof formatMoney>[0]) => formatMoney(v, 2, 'ARS')

describe('Pruebas de aceptación del motor de cálculo', () => {
  it('Caso 1: Sueltos (fila 3 de la planilla)', () => {
    const r = calculatePrice({ cost: 22357, discountPercent: 0, ivaPercent: 21, freightPercent: 15, profitPercent: 70 })
    expect(r.finalPrice.toFixed()).toBe('52886.60135')
    expect(money(r.finalPrice)).toBe('$52.886,60')
    const per100 = priceForGrams(r.finalPrice, 100)
    expect(per100.toFixed()).toBe('5288.660135')
    expect(money(per100)).toBe('$5.288,66')
  })

  it('Caso 2: Paquetes (fila 4 de la planilla)', () => {
    const r = calculatePrice({ cost: '2198.69', discountPercent: 20, ivaPercent: 21, freightPercent: 15, profitPercent: 50 })
    expect(r.finalPrice.toFixed()).toBe('3671.372562')
    expect(money(r.finalPrice)).toBe('$3.671,37')
  })

  it('Caso 3: IVA incluido no vuelve a sumar IVA', () => {
    const r = calculatePrice({
      cost: 1000,
      discountPercent: 0,
      ivaPercent: effectiveIvaPercent('included', '21'),
      freightPercent: 15,
      profitPercent: 50,
    })
    expect(r.ivaFactor.toFixed()).toBe('1')
    expect(money(r.finalPrice)).toBe('$1.725,00')
  })

  it('Caso 4: IVA adicional', () => {
    const r = calculatePrice({
      cost: 1000,
      discountPercent: 0,
      ivaPercent: effectiveIvaPercent('add', '21'),
      freightPercent: 15,
      profitPercent: 50,
    })
    expect(money(r.finalPrice)).toBe('$2.087,25')
  })

  it('Caso 5: sin IVA, descuento ni flete', () => {
    const r = calculatePrice({
      cost: 1000,
      discountPercent: 0,
      ivaPercent: effectiveIvaPercent('exempt', '21'),
      freightPercent: 0,
      profitPercent: 70,
    })
    expect(money(r.finalPrice)).toBe('$1.700,00')
  })

  it('Caso 6: todas las variables', () => {
    const r = calculatePrice({ cost: 1000, discountPercent: 20, ivaPercent: 21, freightPercent: 15, profitPercent: 50 })
    expect(money(r.finalPrice)).toBe('$1.669,80')
  })
})

describe('Secuencia y desglose', () => {
  it('aplica descuento → IVA → flete → ganancia, sin sumar porcentajes', () => {
    const r = calculatePrice({ cost: 1000, discountPercent: 20, ivaPercent: 21, freightPercent: 15, profitPercent: 50 })
    expect(r.costAfterDiscount.toFixed()).toBe('800')
    expect(r.discountAmount.toFixed()).toBe('200')
    expect(r.costWithIva.toFixed()).toBe('968')
    expect(r.ivaAmount.toFixed()).toBe('168')
    expect(r.accumulatedCost.toFixed()).toBe('1113.2')
    expect(r.freightAmount.toFixed()).toBe('145.2')
    expect(r.profitAmount.toFixed()).toBe('556.6')
    expect(r.finalPrice.toFixed()).toBe('1669.8')
    // Si se sumaran los porcentajes (−20+21+15+50 = 66%) daría 1660: no debe ocurrir.
    expect(r.finalPrice.toFixed()).not.toBe('1660')
  })

  it('la ganancia es recargo sobre costo, no margen sobre venta', () => {
    const r = calculatePrice({ cost: 100, discountPercent: 0, ivaPercent: 0, freightPercent: 0, profitPercent: 50 })
    expect(r.finalPrice.toFixed()).toBe('150')
  })

  it('no redondea valores intermedios', () => {
    const r = calculatePrice({ cost: '0.01', discountPercent: '33.333', ivaPercent: '10.5', freightPercent: '7', profitPercent: '41' })
    expect(r.finalPrice.toFixed()).toBe('0.01111414557045')
  })
})

describe('Validaciones del motor', () => {
  it('rechaza costos negativos, no numéricos y descuentos > 100%', () => {
    expect(() => calculatePrice({ cost: -1, discountPercent: 0, ivaPercent: 0, freightPercent: 0, profitPercent: 0 })).toThrow(PricingError)
    expect(tryCalculatePrice({ cost: 'abc', discountPercent: 0, ivaPercent: 0, freightPercent: 0, profitPercent: 0 })).toBeNull()
    expect(tryCalculatePrice({ cost: 100, discountPercent: 101, ivaPercent: 0, freightPercent: 0, profitPercent: 0 })).toBeNull()
    expect(tryCalculatePrice({ cost: 100, discountPercent: 0, ivaPercent: -5, freightPercent: 0, profitPercent: 0 })).toBeNull()
    expect(tryCalculatePrice({ cost: Infinity, discountPercent: 0, ivaPercent: 0, freightPercent: 0, profitPercent: 0 })).toBeNull()
  })
})

describe('Presentaciones y redondeo', () => {
  it('precio por presentación en gramos, kilos y unidades', () => {
    expect(presentationPrice('52886.60135', 'weight', '250', 'g')?.toFixed()).toBe('13221.6503375')
    expect(presentationPrice('52886.60135', 'weight', '1', 'kg')?.toFixed()).toBe('52886.60135')
    expect(presentationPrice('3671.372562', 'unit', '3', 'unidad')?.toFixed()).toBe('11014.117686')
    expect(presentationPrice('100', 'weight', '1', 'unidad')).toBeNull()
  })

  it('redondeo comercial a múltiplos', () => {
    expect(roundCommercial('52886.60135', 10, 'up').toFixed()).toBe('52890')
    expect(roundCommercial('52886.60135', 100, 'up').toFixed()).toBe('52900')
    expect(roundCommercial('52886.60135', 50, 'nearest').toFixed()).toBe('52900')
    expect(roundCommercial('52824', 50, 'nearest').toFixed()).toBe('52800')
    expect(roundCommercial('52800', 50, 'up').toFixed()).toBe('52800')
  })
})

describe('Formato e interpretación de importes argentinos', () => {
  it.each([
    ['22357', '22357'],
    ['22.357', '22357'],
    ['2.198,69', '2198.69'],
    ['2198,69', '2198.69'],
    ['2198.69', '2198.69'],
    ['$ 1.500', '1500'],
    ['1.234.567,8', '1234567.8'],
    ['1,234,567.8', '1234567.8'],
    ['0,5', '0.5'],
    ['0.500', '0.5'],
    [',75', '0.75'],
  ])('"%s" → %s', (input, expected) => {
    expect(parseMoneyInput(input)).toEqual({ ok: true, value: expected })
  })

  it.each(['', '-5', 'abc', '1.2.3,4,5', '12,34,56'])('rechaza "%s"', (input) => {
    expect(parseMoneyInput(input).ok).toBe(false)
  })

  it('porcentajes con coma', () => {
    expect(parsePercentInput('10,5')).toEqual({ ok: true, value: '10.5' })
    expect(parsePercentInput('21%')).toEqual({ ok: true, value: '21' })
    expect(parsePercentInput('-3').ok).toBe(false)
  })

  it('formatea sin coma flotante', () => {
    expect(formatNumber('1234567.005', 2)).toBe('1.234.567,01')
    expect(formatNumber('0', 0)).toBe('0')
    expect(formatPercent('10.5')).toBe('10,5%')
    expect(formatMoney('3671.372562', 2, 'USD')).toBe('US$3.671,37')
  })
})
