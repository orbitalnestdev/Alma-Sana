import { createSeedData } from '@/domain/settings/seed'
import { createHttpRepositories } from '@/repositories/http'
import { createLocalRepositories } from '@/repositories/localStorage'
import type { KeyValueStorage, Repositories } from '@/repositories/types'
import type { AppData } from '@/types'
import { newId, nowIso } from '@/utils/id'
import { createCatalogService } from './catalogService'
import { createBackupService, createHistoryService, createSettingsService } from './historySettingsBackup'
import { createProductService } from './productService'
import { AppStore } from './store'
import { createSupplierService } from './supplierService'

export { ServiceError } from './store'

/** Arma la capa de servicios sobre cualquier implementación de repositorios. */
export function createServices(repos: Repositories) {
  const store = new AppStore()

  /** Carga los datos; en la primera ejecución guarda la configuración inicial. */
  async function load(): Promise<AppData> {
    if (!(await repos.isInitialized())) {
      const seed = createSeedData(nowIso(), newId)
      await repos.productTypes.replaceAll(seed.productTypes)
      await repos.options.replaceAll(seed.options)
      await repos.presentations.replaceAll(seed.presentations)
      await repos.suppliers.replaceAll(seed.suppliers)
      await repos.products.replaceAll(seed.products)
      await repos.history.replaceAll(seed.history)
      await repos.settings.save(seed.settings)
      await repos.markInitialized()
    }
    const [productTypes, options, presentations, suppliers, products, history, settings] = await Promise.all([
      repos.productTypes.list(),
      repos.options.list(),
      repos.presentations.list(),
      repos.suppliers.list(),
      repos.products.list(),
      repos.history.list(),
      repos.settings.get(),
    ])
    const data: AppData = {
      productTypes,
      options,
      presentations,
      suppliers,
      products,
      history,
      settings: settings ?? createSeedData(nowIso(), newId).settings,
    }
    store.set(data)
    return data
  }

  return {
    store,
    load,
    catalog: createCatalogService(repos, store),
    products: createProductService(repos, store),
    suppliers: createSupplierService(repos, store),
    history: createHistoryService(repos, store),
    settings: createSettingsService(repos, store),
    backup: createBackupService(repos, store),
  }
}

export type Services = ReturnType<typeof createServices>

/** Solo navegador, sin servidor (pruebas y uso sin conexión). */
export function createBrowserServices(storage: KeyValueStorage = window.localStorage) {
  return createServices(createLocalRepositories(storage))
}

/** Datos compartidos en el servidor (lo que usa la app publicada). */
export function createServerServices() {
  return createServices(createHttpRepositories())
}
