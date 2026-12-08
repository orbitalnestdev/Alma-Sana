import { describe, expect, it } from 'vitest'
import { calculatePrice } from '@/domain/pricing/engine'
import { availableOptions } from '@/domain/pricing/options'
import { buildCalculationRecord } from '@/domain/pricing/record'
import { computeProductPrice } from '@/domain/products/pricing'
import { SEED_IDS } from '@/domain/settings/seed'
import { createLocalRepositories, MemoryStorage } from '@/repositories/localStorage'
import { createServices, ServiceError } from '@/services'

async function boot(storage = new MemoryStorage()) {
  const services = createServices(createLocalRepositories(storage))
  await services.load()
  return { services, storage, data: () => services.store.require() }
}

const byName = (data: ReturnType<Awaited<ReturnType<typeof boot>>['data']>, name: string) =>
  data.options.find((o) => o.name === name)!

describe('Persistencia', () => {
  it('carga los datos iniciales solo la primera vez y conserva cambios al recargar', async () => {
    const { services, storage, data } = await boot()
    expect(data().options).toHaveLength(9)
    const descuento = byName(data(), 'Descuento 20%')
    await services.catalog.saveOption({ ...descuento, name: 'Descuento mayorista', percent: '25' })

    const reloaded = await boot(storage)
    const edited = reloaded.data().options.find((o) => o.id === descuento.id)!
    expect(edited.name).toBe('Descuento mayorista')
    expect(edited.percent).toBe('25')
    expect(reloaded.data().options).toHaveLength(9)
  })

  it('crea nuevas ganancias y quedan disponibles para su tipo', async () => {
    const { services, data } = await boot()
    await services.catalog.saveOption({
      group: 'profit',
      name: 'Ganancia premium',
      percent: '90',
      productTypeIds: [SEED_IDS.sueltos],
      defaultFor: [],
      active: true,
    })
    const list = availableOptions(data().options, 'profit', SEED_IDS.sueltos).map((o) => o.name)
    expect(list).toEqual(['Ganancia sueltos', 'Ganancia premium'])
    expect(availableOptions(data().options, 'profit', SEED_IDS.paquetes).map((o) => o.name)).toEqual(['Ganancia paquetes'])
  })

  it('activa y desactiva alícuotas de IVA', async () => {
    const { services, data } = await boot()
    const iva27 = byName(data(), 'IVA 27%')
    await services.catalog.setOptionActive(iva27.id, false)
    expect(availableOptions(data().options, 'tax', SEED_IDS.sueltos).map((o) => o.name)).not.toContain('IVA 27%')
    await services.catalog.setOptionActive(iva27.id, true)
    expect(availableOptions(data().options, 'tax', SEED_IDS.sueltos).map((o) => o.name)).toContain('IVA 27%')
  })
})

describe('Validaciones de administración', () => {
  it('rechaza porcentajes inválidos y duplicados', async () => {
    const { services, data } = await boot()
    const base = { group: 'discount' as const, productTypeIds: [SEED_IDS.sueltos], defaultFor: [], active: true }
    await expect(services.catalog.saveOption({ ...base, name: 'Muy grande', percent: '120' })).rejects.toThrow(/superar el 100%/)
    await expect(services.catalog.saveOption({ ...base, name: 'Negativo', percent: '-5' })).rejects.toThrow(/negativo/)
    await expect(services.catalog.saveOption({ ...base, name: 'sin descuento', percent: '5' })).rejects.toThrow(/Ya existe/)
    await expect(services.catalog.saveOption({ ...base, name: 'Otro 20', percent: '20' })).rejects.toThrow(/ya tiene 20%/)
    expect(data().options.filter((o) => o.group === 'discount')).toHaveLength(2)
  })

  it('mantiene una sola opción predeterminada por grupo y tipo', async () => {
    const { services, data } = await boot()
    await services.catalog.saveOption({
      group: 'tax',
      name: 'IVA especial',
      percent: '5',
      productTypeIds: [SEED_IDS.sueltos, SEED_IDS.paquetes],
      defaultFor: [SEED_IDS.sueltos],
      active: true,
    })
    const defaults = data().options.filter((o) => o.group === 'tax' && o.defaultFor.includes(SEED_IDS.sueltos))
    expect(defaults.map((o) => o.name)).toEqual(['IVA especial'])
    expect(byName(data(), 'IVA 21%').defaultFor).toEqual([SEED_IDS.paquetes])
  })

  it('impide eliminar opciones usadas por productos y ofrece desactivar', async () => {
    const { services, data } = await boot()
    const d = data()
    await services.products.save({
      name: 'Manzanilla',
      sku: '',
      category: 'Hierbas',
      supplierId: null,
      productTypeId: SEED_IDS.sueltos,
      cost: '22.357',
      ivaCondition: 'add',
      taxOptionId: byName(d, 'IVA 21%').id,
      discountOptionId: null,
      freightOptionId: byName(d, 'Flete estándar').id,
      profitOptionId: byName(d, 'Ganancia sueltos').id,
      active: true,
    })
    const product = data().products[0]!
    expect(product.finalPrice).toBe('52886.60135')

    const err = await services.catalog.deleteOption(byName(d, 'Flete estándar').id).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(ServiceError)
    expect((err as ServiceError).code).toBe('IN_USE')

    await services.catalog.setOptionActive(byName(d, 'Flete estándar').id, false)
    expect(computeProductPrice(data().products[0]!, data()).kind).toBe('invalid')
  })

  it('el precio guardado solo cambia al actualizarlo explícitamente', async () => {
    const { services, data } = await boot()
    const d = data()
    await services.products.save({
      name: 'Té verde',
      sku: 'TV-1',
      category: '',
      supplierId: null,
      productTypeId: SEED_IDS.paquetes,
      cost: '2198,69',
      ivaCondition: 'add',
      taxOptionId: byName(d, 'IVA 21%').id,
      discountOptionId: byName(d, 'Descuento 20%').id,
      freightOptionId: byName(d, 'Flete estándar').id,
      profitOptionId: byName(d, 'Ganancia paquetes').id,
      active: true,
    })
    expect(data().products[0]!.finalPrice).toBe('3671.372562')
    const ganancia = byName(data(), 'Ganancia paquetes')
    await services.catalog.saveOption({ ...ganancia, percent: '60' })
    const status = computeProductPrice(data().products[0]!, data())
    expect(status.kind === 'ok' && status.outdated).toBe(true)
    expect(data().products[0]!.finalPrice).toBe('3671.372562')
    await services.products.updatePrice(data().products[0]!.id)
    expect(data().products[0]!.finalPrice).toBe('3916.1307328')
  })
})

describe('Historial independiente', () => {
  it('modificar la configuración no cambia los registros guardados', async () => {
    const { services, data } = await boot()
    const d = data()
    const sueltos = d.productTypes.find((t) => t.id === SEED_IDS.sueltos)!
    const profit = byName(d, 'Ganancia sueltos')
    const breakdown = calculatePrice({ cost: 22357, discountPercent: 0, ivaPercent: 21, freightPercent: 15, profitPercent: profit.percent })
    const record = buildCalculationRecord({
      breakdown,
      productType: sueltos,
      productId: null,
      productName: 'Menta',
      ivaCondition: 'add',
      discount: null,
      tax: byName(d, 'IVA 21%'),
      freight: byName(d, 'Flete estándar'),
      profit,
      presentations: d.presentations.filter((p) => p.productTypeId === sueltos.id),
      quantity: null,
      settings: d.settings,
    })
    await services.history.add(record)
    await services.catalog.saveOption({ ...profit, name: 'Ganancia nueva', percent: '80' })

    const saved = data().history[0]!
    expect(saved.profitPercent).toBe('70')
    expect(saved.profitName).toBe('Ganancia sueltos')
    expect(saved.finalPrice).toBe('52886.60135')
    expect(saved.presentations.find((p) => p.name === '100 gramos')?.price).toBe('5288.660135')
  })
})

describe('Copia de seguridad', () => {
  it('exporta e importa con validación de estructura', async () => {
    const { services } = await boot()
    await services.catalog.saveOption({
      group: 'freight',
      name: 'Flete interior',
      percent: '22',
      productTypeIds: [SEED_IDS.paquetes],
      defaultFor: [],
      active: true,
    })
    const json = JSON.stringify(services.backup.exportBackup())

    const other = await boot()
    const parsed = other.services.backup.parseBackup(json)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.summary.options).toBe(10)
    await other.services.backup.restore(parsed.backup)
    expect(other.data().options.some((o) => o.name === 'Flete interior')).toBe(true)

    expect(other.services.backup.parseBackup('no es json').ok).toBe(false)
    expect(other.services.backup.parseBackup(JSON.stringify({ app: 'otra', version: 1 })).ok).toBe(false)
    const broken = JSON.parse(json)
    broken.data.options[0].percent = 'abc'
    expect(other.services.backup.parseBackup(JSON.stringify(broken)).ok).toBe(false)
  })
})
