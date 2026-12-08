import { describe, expect, it } from 'vitest'
import { parseStockEntry } from '@/components/products/stock'

const ok = (r: ReturnType<typeof parseStockEntry>) => {
  if (!r.ok) throw new Error(`esperaba ok y vino: ${r.error}`)
  return r.change
}
const err = (r: ReturnType<typeof parseStockEntry>) => {
  if (r.ok) throw new Error('esperaba un error')
  return r.error
}

describe('Stock desde la lista: "10" fija, "+10" suma', () => {
  it('"10" fija el stock con un ajuste', () => {
    expect(ok(parseStockEntry('10', 'unit', '4'))).toEqual({ kind: 'adjust', quantity: '10', after: '10' })
  })

  it('"+10" suma con un ingreso', () => {
    expect(ok(parseStockEntry('+10', 'unit', '4'))).toEqual({ kind: 'in', quantity: '10', after: '14' })
    expect(ok(parseStockEntry(' + 5 ', 'unit', '-2'))).toEqual({ kind: 'in', quantity: '5', after: '3' })
  })

  it('decimales con coma en los sueltos', () => {
    expect(ok(parseStockEntry('2,5', 'weight', '1'))).toEqual({ kind: 'adjust', quantity: '2.5', after: '2.5' })
    expect(ok(parseStockEntry('+0,250', 'weight', '1.5'))).toEqual({ kind: 'in', quantity: '0.25', after: '1.75' })
  })

  it('gramos y kilos escritos en los sueltos', () => {
    expect(ok(parseStockEntry('250 g', 'weight', '1'))).toEqual({ kind: 'adjust', quantity: '0.25', after: '0.25' })
    expect(ok(parseStockEntry('+750g', 'weight', '1.25'))).toEqual({ kind: 'in', quantity: '0.75', after: '2' })
    expect(ok(parseStockEntry('1,5 kg', 'weight', '1'))).toEqual({ kind: 'adjust', quantity: '1.5', after: '1.5' })
    expect(err(parseStockEntry('250,5 g', 'weight', '1'))).toMatch(/gramos/)
  })

  it('un paquete no lleva decimales ni gramos', () => {
    expect(err(parseStockEntry('2,5', 'unit', '1'))).toMatch(/sin decimales/)
    expect(err(parseStockEntry('+1,5', 'unit', '1'))).toMatch(/sin decimales/)
    expect(err(parseStockEntry('250 g', 'unit', '1'))).toMatch(/unidades/)
    expect(ok(parseStockEntry('12 u.', 'unit', '1'))).toEqual({ kind: 'adjust', quantity: '12', after: '12' })
  })

  it('no acepta negativos, vacío, texto ni sumar cero', () => {
    expect(err(parseStockEntry('-3', 'unit', '1'))).toMatch(/negativo/)
    expect(err(parseStockEntry('', 'unit', '1'))).toMatch(/cantidad/)
    expect(err(parseStockEntry('+', 'unit', '1'))).toMatch(/suma/)
    expect(err(parseStockEntry('diez', 'unit', '1'))).toBeTruthy()
    expect(err(parseStockEntry('+0', 'weight', '1'))).toMatch(/mayor a cero/)
    expect(err(parseStockEntry('0,1234', 'weight', '1'))).toMatch(/3 decimales/)
  })

  it('si el valor no cambió, no hay nada para mandar', () => {
    expect(ok(parseStockEntry('2,50', 'weight', '2.5'))).toBeNull()
    expect(ok(parseStockEntry('7', 'unit', '7'))).toBeNull()
  })

  it('sin control de stock, lo que se guarde arranca el control como ajuste', () => {
    expect(ok(parseStockEntry('3', 'unit', null))).toEqual({ kind: 'adjust', quantity: '3', after: '3' })
    expect(ok(parseStockEntry('+3', 'unit', null))).toEqual({ kind: 'adjust', quantity: '3', after: '3' })
    expect(ok(parseStockEntry('0', 'weight', null))).toEqual({ kind: 'adjust', quantity: '0', after: '0' })
  })
})
