import { Dec } from '@/domain/pricing/money'
import type { Repositories } from '@/repositories/types'
import { backupSchema, backupV1Schema, BACKUP_APP_ID, BACKUP_VERSION, settingsSchema, type Backup, type BackupV1 } from '@/schemas/entities'
import type { AppData, CalculationRecord, ID, Product, Settings, Supplier } from '@/types'
import { newId, nowIso } from '@/utils/id'
import { ServiceError, type AppStore } from './store'

export function createHistoryService(repos: Repositories, store: AppStore) {
  async function refresh() {
    store.patch({ history: await repos.history.list() })
  }
  return {
    async add(record: CalculationRecord) {
      await repos.history.save(record)
      await refresh()
      return record
    },
    async remove(id: ID) {
      await repos.history.remove(id)
      await refresh()
    },
    async clear() {
      await repos.history.replaceAll([])
      await refresh()
    },
  }
}

export function createSettingsService(repos: Repositories, store: AppStore) {
  return {
    async save(settings: Settings) {
      const data = store.require()
      const parsed = settingsSchema.safeParse(settings)
      if (!parsed.success) throw new ServiceError('Revisá los valores de la configuración.')
      if (!settings.businessName.trim()) throw new ServiceError('Ingresá el nombre del comercio.')
      if (settings.rounding.enabled && new Dec(settings.rounding.step).lessThanOrEqualTo(0)) {
        throw new ServiceError('El múltiplo de redondeo tiene que ser mayor a cero.')
      }
      if (settings.defaultProductTypeId) {
        const type = data.productTypes.find((t) => t.id === settings.defaultProductTypeId)
        if (!type?.active) throw new ServiceError('El tipo de producto predeterminado tiene que estar activo.')
      }
      if (settings.defaultPresentationId) {
        const pres = data.presentations.find((p) => p.id === settings.defaultPresentationId)
        if (!pres) throw new ServiceError('La presentación predeterminada ya no existe.')
        if (settings.defaultProductTypeId && pres.productTypeId !== settings.defaultProductTypeId) {
          throw new ServiceError('La presentación predeterminada tiene que ser del tipo de producto predeterminado.')
        }
      }
      const clean = { ...settings, businessName: settings.businessName.trim() }
      await repos.settings.save(clean)
      store.patch({ settings: clean })
    },
  }
}

export interface BackupSummary {
  productTypes: number
  options: number
  presentations: number
  suppliers: number
  products: number
  history: number
  exportedAt: string
}

export type ParsedBackup = { ok: true; backup: Backup; summary: BackupSummary } | { ok: false; error: string }

/** Convierte una copia de la versión 1: cada texto de proveedor distinto pasa a ser un proveedor de la lista. */
export function migrateBackupV1(v1: BackupV1): Backup {
  const byName = new Map<string, Supplier>()
  const products: Product[] = v1.data.products.map(({ supplier, ...rest }) => {
    const name = supplier.trim()
    if (!name) return { ...rest, supplierId: null }
    const key = name.toLocaleLowerCase('es')
    let s = byName.get(key)
    if (!s) {
      const stamp = rest.createdAt
      s = { id: newId('sup'), name, cuit: '', contactName: '', phone: '', email: '', address: '', notes: '', active: true, createdAt: stamp, updatedAt: stamp }
      byName.set(key, s)
    }
    return { ...rest, supplierId: s.id }
  })
  return {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: v1.exportedAt,
    data: { ...v1.data, suppliers: [...byName.values()], products },
  }
}

export function createBackupService(repos: Repositories, store: AppStore) {
  function exportBackup(): Backup {
    return { app: BACKUP_APP_ID, version: BACKUP_VERSION, exportedAt: nowIso(), data: store.require() }
  }

  function parseBackup(text: string): ParsedBackup {
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      return { ok: false, error: 'El archivo no es un JSON válido.' }
    }
    let backup: Backup
    const v1 = backupV1Schema.safeParse(json)
    if (v1.success) {
      backup = migrateBackupV1(v1.data)
    } else {
      const result = backupSchema.safeParse(json)
      if (!result.success) {
        const issue = result.error.issues[0]
        const where = issue?.path.join(' › ') || 'raíz'
        return { ok: false, error: `El archivo no tiene la estructura de una copia de Alma Sana (${where}).` }
      }
      backup = result.data
    }
    const { data } = backup
    const typeIds = new Set(data.productTypes.map((t) => t.id))
    if (data.products.some((p) => !typeIds.has(p.productTypeId)) || data.presentations.some((p) => !typeIds.has(p.productTypeId))) {
      return { ok: false, error: 'La copia tiene productos o presentaciones de tipos inexistentes.' }
    }
    const supplierIds = new Set(data.suppliers.map((s) => s.id))
    if (data.products.some((p) => p.supplierId !== null && !supplierIds.has(p.supplierId))) {
      return { ok: false, error: 'La copia tiene productos con proveedores inexistentes.' }
    }
    return {
      ok: true,
      backup,
      summary: {
        productTypes: data.productTypes.length,
        options: data.options.length,
        presentations: data.presentations.length,
        suppliers: data.suppliers.length,
        products: data.products.length,
        history: data.history.length,
        exportedAt: backup.exportedAt,
      },
    }
  }

  /** Reemplaza todos los datos locales por los de la copia (la confirmación la pide la interfaz). */
  async function restore(backup: Backup) {
    const d: AppData = backup.data
    await repos.restoreAll(d)
    store.set(structuredClone(d))
  }

  return { exportBackup, parseBackup, restore }
}
