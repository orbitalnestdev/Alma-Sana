import { Dec, formatPercent, parsePercentInput } from '@/domain/pricing/money'
import { GROUP_LABELS } from '@/domain/pricing/options'
import { optionIdsOf } from '@/domain/products/pricing'
import type { Repositories } from '@/repositories/types'
import type { CommercialOption, ID, OptionGroup, Presentation, PresentationUnit, ProductType, ProductTypeIcon, SaleMode } from '@/types'
import { newId, nowIso } from '@/utils/id'
import { ServiceError, type AppStore } from './store'

export interface OptionInput {
  id?: ID
  group: OptionGroup
  name: string
  percent: string
  productTypeIds: ID[]
  defaultFor: ID[]
  active: boolean
}

export interface ProductTypeInput {
  id?: ID
  name: string
  description: string
  mode: SaleMode
  icon: ProductTypeIcon
  active: boolean
  /** Solo al crear: copia las opciones comerciales y presentaciones de otro tipo. */
  copyFromId?: ID | null
}

export interface PresentationInput {
  id?: ID
  name: string
  quantity: string
  unit: PresentationUnit
  productTypeId: ID
  active: boolean
}

/** Máximo permitido por grupo: la ganancia es un recargo y puede superar el 100%. */
export const PERCENT_LIMITS: Record<OptionGroup, number> = {
  discount: 100,
  tax: 100,
  freight: 100,
  profit: 1000,
}

export function createCatalogService(repos: Repositories, store: AppStore) {
  const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es')

  async function refreshCatalog() {
    const [productTypes, options, presentations, settings] = await Promise.all([
      repos.productTypes.list(),
      repos.options.list(),
      repos.presentations.list(),
      repos.settings.get(),
    ])
    store.patch({ productTypes, options, presentations, ...(settings ? { settings } : {}) })
  }

  function productsUsingOption(optionId: ID) {
    return store.require().products.filter((p) => optionIdsOf(p).includes(optionId))
  }

  function typeName(id: ID) {
    return store.require().productTypes.find((t) => t.id === id)?.name ?? 'tipo desconocido'
  }

  // ───────────── Opciones comerciales ─────────────

  async function saveOption(input: OptionInput): Promise<CommercialOption> {
    const data = store.require()
    const label = GROUP_LABELS[input.group].singular
    const name = input.name.trim()
    if (!name) throw new ServiceError('Ingresá un nombre descriptivo.')

    const parsed = parsePercentInput(input.percent)
    if (!parsed.ok) throw new ServiceError(parsed.error)
    const limit = PERCENT_LIMITS[input.group]
    if (new Dec(parsed.value).greaterThan(limit)) throw new ServiceError(`El porcentaje de ${label} no puede superar el ${limit}%.`)

    const typeIds = [...new Set(input.productTypeIds)]
    if (typeIds.length === 0) throw new ServiceError('Asociá la opción a al menos un tipo de producto.')
    for (const t of typeIds) {
      if (!data.productTypes.some((pt) => pt.id === t)) throw new ServiceError('Uno de los tipos de producto ya no existe.')
    }
    const defaultFor = input.active ? [...new Set(input.defaultFor)].filter((t) => typeIds.includes(t)) : []

    const existing = input.id ? data.options.find((o) => o.id === input.id) : undefined
    if (input.id && !existing) throw new ServiceError('La opción que intentás editar ya no existe.', 'NOT_FOUND')

    const siblings = data.options.filter((o) => o.group === input.group && o.id !== input.id)
    const nameClash = siblings.find((o) => sameName(o.name, name))
    if (nameClash) throw new ServiceError(`Ya existe una opción de ${label} llamada "${nameClash.name}".`, 'DUPLICATE')
    const percentClash = siblings.find(
      (o) => new Dec(o.percent).equals(parsed.value) && o.productTypeIds.some((t) => typeIds.includes(t)),
    )
    if (percentClash) {
      const shared = percentClash.productTypeIds.filter((t) => typeIds.includes(t)).map(typeName).join(', ')
      throw new ServiceError(
        `"${percentClash.name}" ya tiene ${formatPercent(parsed.value)} para ${shared}. Editá esa opción en lugar de duplicarla.`,
        'DUPLICATE',
      )
    }

    if (existing) {
      const removedTypes = existing.productTypeIds.filter((t) => !typeIds.includes(t))
      const blocked = productsUsingOption(existing.id).filter((p) => removedTypes.includes(p.productTypeId))
      if (blocked.length > 0) {
        throw new ServiceError(
          `No podés quitar ${typeName(blocked[0]!.productTypeId)}: ${blocked.length} producto(s) de ese tipo usan esta opción.`,
          'IN_USE',
        )
      }
    }

    const now = nowIso()
    const option: CommercialOption = {
      id: existing?.id ?? newId(`op_${input.group}`),
      group: input.group,
      name,
      percent: parsed.value,
      productTypeIds: typeIds,
      defaultFor,
      active: input.active,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }

    // Una sola opción predeterminada por grupo y tipo de producto.
    for (const sibling of siblings) {
      const remaining = sibling.defaultFor.filter((t) => !defaultFor.includes(t))
      if (remaining.length !== sibling.defaultFor.length) {
        await repos.options.save({ ...sibling, defaultFor: remaining, updatedAt: now })
      }
    }
    await repos.options.save(option)
    await refreshCatalog()
    return option
  }

  async function setOptionActive(id: ID, active: boolean) {
    const option = store.require().options.find((o) => o.id === id)
    if (!option) throw new ServiceError('La opción ya no existe.', 'NOT_FOUND')
    await repos.options.save({ ...option, active, defaultFor: active ? option.defaultFor : [], updatedAt: nowIso() })
    await refreshCatalog()
  }

  async function deleteOption(id: ID) {
    const users = productsUsingOption(id)
    if (users.length > 0) {
      throw new ServiceError(
        `Esta opción está asignada a ${users.length} producto(s). Para no alterar sus precios, desactivala en lugar de eliminarla.`,
        'IN_USE',
      )
    }
    await repos.options.remove(id)
    await refreshCatalog()
  }

  // ───────────── Tipos de producto ─────────────

  async function saveProductType(input: ProductTypeInput): Promise<ProductType> {
    const data = store.require()
    const name = input.name.trim()
    if (!name) throw new ServiceError('Ingresá un nombre para el tipo de producto.')
    const clash = data.productTypes.find((t) => t.id !== input.id && sameName(t.name, name))
    if (clash) throw new ServiceError(`Ya existe un tipo de producto llamado "${clash.name}".`, 'DUPLICATE')

    const existing = input.id ? data.productTypes.find((t) => t.id === input.id) : undefined
    if (input.id && !existing) throw new ServiceError('El tipo de producto ya no existe.', 'NOT_FOUND')

    if (existing) {
      if (existing.mode !== input.mode && data.presentations.some((p) => p.productTypeId === existing.id)) {
        throw new ServiceError('Para cambiar la modalidad, primero eliminá o reasigná las presentaciones de este tipo.')
      }
      if (!input.active) assertCanDeactivateType(existing.id)
    }

    const now = nowIso()
    const type: ProductType = {
      id: existing?.id ?? newId('pt'),
      name,
      description: input.description.trim(),
      mode: input.mode,
      baseUnit: input.mode === 'weight' ? 'kg' : 'unidad',
      icon: input.icon,
      active: input.active,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await repos.productTypes.save(type)

    if (!existing && input.copyFromId) {
      const source = data.productTypes.find((t) => t.id === input.copyFromId)
      if (source) {
        for (const o of data.options.filter((o) => o.productTypeIds.includes(source.id))) {
          await repos.options.save({
            ...o,
            productTypeIds: [...o.productTypeIds, type.id],
            defaultFor: o.defaultFor.includes(source.id) ? [...o.defaultFor, type.id] : o.defaultFor,
            updatedAt: now,
          })
        }
        if (source.mode === type.mode) {
          for (const p of data.presentations.filter((p) => p.productTypeId === source.id)) {
            await repos.presentations.save({ ...p, id: newId('pr'), productTypeId: type.id, createdAt: now, updatedAt: now })
          }
        }
      }
    }
    await refreshCatalog()
    return type
  }

  function assertCanDeactivateType(id: ID) {
    const data = store.require()
    if (data.settings.defaultProductTypeId === id) {
      throw new ServiceError('Es el tipo predeterminado. Elegí otro en Configuración general antes de desactivarlo.')
    }
    if (data.productTypes.filter((t) => t.active && t.id !== id).length === 0) {
      throw new ServiceError('Tiene que quedar al menos un tipo de producto activo.')
    }
  }

  async function setProductTypeActive(id: ID, active: boolean) {
    const type = store.require().productTypes.find((t) => t.id === id)
    if (!type) throw new ServiceError('El tipo de producto ya no existe.', 'NOT_FOUND')
    if (!active) assertCanDeactivateType(id)
    await repos.productTypes.save({ ...type, active, updatedAt: nowIso() })
    await refreshCatalog()
  }

  async function deleteProductType(id: ID) {
    const data = store.require()
    const used = data.products.filter((p) => p.productTypeId === id)
    if (used.length > 0) {
      throw new ServiceError(
        `Hay ${used.length} producto(s) de este tipo. Desactivalo en lugar de eliminarlo para conservar sus datos.`,
        'IN_USE',
      )
    }
    assertCanDeactivateType(id)
    const now = nowIso()
    for (const o of data.options.filter((o) => o.productTypeIds.includes(id))) {
      await repos.options.save({
        ...o,
        productTypeIds: o.productTypeIds.filter((t) => t !== id),
        defaultFor: o.defaultFor.filter((t) => t !== id),
        updatedAt: now,
      })
    }
    const removedPresentations = data.presentations.filter((p) => p.productTypeId === id)
    for (const p of removedPresentations) await repos.presentations.remove(p.id)
    if (removedPresentations.some((p) => p.id === data.settings.defaultPresentationId)) {
      await repos.settings.save({ ...data.settings, defaultPresentationId: null })
    }
    await repos.productTypes.remove(id)
    await refreshCatalog()
  }

  // ───────────── Presentaciones ─────────────

  async function savePresentation(input: PresentationInput): Promise<Presentation> {
    const data = store.require()
    const name = input.name.trim()
    if (!name) throw new ServiceError('Ingresá un nombre para la presentación.')
    const type = data.productTypes.find((t) => t.id === input.productTypeId)
    if (!type) throw new ServiceError('Elegí un tipo de producto válido.')
    const validUnits: PresentationUnit[] = type.mode === 'weight' ? ['g', 'kg'] : ['unidad']
    if (!validUnits.includes(input.unit)) {
      throw new ServiceError(
        type.mode === 'weight'
          ? `${type.name} se vende por peso: usá gramos o kilogramos.`
          : `${type.name} se vende por unidad: usá unidades.`,
      )
    }
    const parsed = parsePercentInput(input.quantity)
    if (!parsed.ok || new Dec(parsed.value).lessThanOrEqualTo(0)) throw new ServiceError('La cantidad tiene que ser un número mayor a cero.')
    if (input.unit === 'unidad' && !new Dec(parsed.value).isInteger()) throw new ServiceError('La cantidad de unidades tiene que ser un número entero.')

    const grams = (q: string, u: PresentationUnit) => (u === 'kg' ? new Dec(q).times(1000) : new Dec(q))
    const siblings = data.presentations.filter((p) => p.productTypeId === type.id && p.id !== input.id)
    const dup = siblings.find(
      (p) =>
        sameName(p.name, name) ||
        ((p.unit === 'unidad') === (input.unit === 'unidad') && grams(p.quantity, p.unit).equals(grams(parsed.value, input.unit))),
    )
    if (dup) throw new ServiceError(`Ya existe la presentación "${dup.name}" para ${type.name}.`, 'DUPLICATE')

    const existing = input.id ? data.presentations.find((p) => p.id === input.id) : undefined
    if (input.id && !existing) throw new ServiceError('La presentación ya no existe.', 'NOT_FOUND')
    const now = nowIso()
    const presentation: Presentation = {
      id: existing?.id ?? newId('pr'),
      name,
      quantity: parsed.value,
      unit: input.unit,
      productTypeId: type.id,
      active: input.active,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await repos.presentations.save(presentation)
    await refreshCatalog()
    return presentation
  }

  async function setPresentationActive(id: ID, active: boolean) {
    const p = store.require().presentations.find((x) => x.id === id)
    if (!p) throw new ServiceError('La presentación ya no existe.', 'NOT_FOUND')
    await repos.presentations.save({ ...p, active, updatedAt: nowIso() })
    await refreshCatalog()
  }

  async function deletePresentation(id: ID) {
    const data = store.require()
    if (data.settings.defaultPresentationId === id) {
      throw new ServiceError('Es la presentación predeterminada. Elegí otra en Configuración general o desactivala.', 'IN_USE')
    }
    await repos.presentations.remove(id)
    await refreshCatalog()
  }

  return {
    saveOption,
    setOptionActive,
    deleteOption,
    productsUsingOption,
    saveProductType,
    setProductTypeActive,
    deleteProductType,
    savePresentation,
    setPresentationActive,
    deletePresentation,
  }
}

export type CatalogService = ReturnType<typeof createCatalogService>
