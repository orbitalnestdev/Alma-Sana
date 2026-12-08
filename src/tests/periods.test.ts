import { describe, expect, it } from 'vitest'
import { isValidDate, previousOf, rangeFor } from '@/components/stats/periods'

// 2026-12-08 es martes.
describe('Períodos de estadísticas', () => {
  it('hoy, ayer, semana (desde el lunes) y mes', () => {
    expect(rangeFor('today', '2026-12-08')).toMatchObject({ from: '2026-12-08', to: '2026-12-08' })
    expect(rangeFor('yesterday', '2026-12-08')).toMatchObject({ from: '2026-12-07', to: '2026-12-07' })
    expect(rangeFor('week', '2026-12-08')).toMatchObject({ from: '2026-12-07', to: '2026-12-08' })
    expect(rangeFor('week', '2026-12-13')).toMatchObject({ from: '2026-12-07', to: '2026-12-13' }) // domingo
    expect(rangeFor('month', '2026-12-08')).toMatchObject({ from: '2026-12-01', to: '2026-12-08' })
  })

  it('mes anterior con cambio de año y febrero bisiesto', () => {
    expect(rangeFor('lastMonth', '2027-01-15')).toMatchObject({ from: '2026-12-01', to: '2026-12-31' })
    expect(rangeFor('lastMonth', '2028-03-02')).toMatchObject({ from: '2028-02-01', to: '2028-02-29' })
  })

  it('el período anterior compara la misma cantidad de días', () => {
    expect(previousOf(rangeFor('week', '2026-12-08'))).toMatchObject({ from: '2026-11-30', to: '2026-12-01' })
    // 31 de marzo contra febrero: se corta en el último día del mes anterior.
    expect(previousOf(rangeFor('month', '2027-03-31'))).toMatchObject({ from: '2027-02-01', to: '2027-02-28' })
    expect(previousOf({ kind: 'custom', from: '2026-12-01', to: '2026-12-10' })).toMatchObject({ from: '2026-11-21', to: '2026-11-30' })
  })

  it('valida fechas reales', () => {
    expect(isValidDate('2026-02-30')).toBe(false)
    expect(isValidDate('2028-02-29')).toBe(true)
    expect(isValidDate('8/12/2026')).toBe(false)
  })
})
