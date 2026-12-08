import type { AppData, Settings } from '@/types'
import type { KeyValueStorage, Repositories, Repository, SettingsRepository } from './types'

export const STORAGE_PREFIX = 'herbogestion:v1:'

export class StorageQuotaError extends Error {
  constructor() {
    super('No hay espacio suficiente en el navegador para guardar los datos.')
    this.name = 'StorageQuotaError'
  }
}

function readJson<T>(storage: KeyValueStorage, key: string, fallback: T): T {
  const raw = storage.getItem(key)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(storage: KeyValueStorage, key: string, value: unknown) {
  try {
    storage.setItem(key, JSON.stringify(value))
  } catch {
    throw new StorageQuotaError()
  }
}

export class LocalStorageRepository<T extends { id: string }> implements Repository<T> {
  private readonly key: string
  private readonly storage: KeyValueStorage

  constructor(storage: KeyValueStorage, collection: string) {
    this.storage = storage
    this.key = `${STORAGE_PREFIX}${collection}`
  }

  private read(): T[] {
    const value = readJson<unknown>(this.storage, this.key, [])
    return Array.isArray(value) ? (value as T[]) : []
  }

  async list(): Promise<T[]> {
    return this.read()
  }

  async get(id: string): Promise<T | null> {
    return this.read().find((e) => e.id === id) ?? null
  }

  async save(entity: T): Promise<T> {
    const items = this.read()
    const index = items.findIndex((e) => e.id === entity.id)
    if (index >= 0) items[index] = entity
    else items.push(entity)
    writeJson(this.storage, this.key, items)
    return entity
  }

  async saveMany(entities: T[]): Promise<void> {
    const byId = new Map(this.read().map((e) => [e.id, e]))
    for (const e of entities) byId.set(e.id, e)
    writeJson(this.storage, this.key, [...byId.values()])
  }

  async remove(id: string): Promise<void> {
    writeJson(
      this.storage,
      this.key,
      this.read().filter((e) => e.id !== id),
    )
  }

  async replaceAll(entities: T[]): Promise<void> {
    writeJson(this.storage, this.key, entities)
  }
}

class LocalSettingsRepository implements SettingsRepository {
  private readonly key = `${STORAGE_PREFIX}settings`
  private readonly storage: KeyValueStorage
  constructor(storage: KeyValueStorage) {
    this.storage = storage
  }

  async get(): Promise<Settings | null> {
    return readJson<Settings | null>(this.storage, this.key, null)
  }

  async save(settings: Settings): Promise<Settings> {
    writeJson(this.storage, this.key, settings)
    return settings
  }
}

export function createLocalRepositories(storage: KeyValueStorage): Repositories {
  const initKey = `${STORAGE_PREFIX}initialized`
  const repos: Repositories = {
    productTypes: new LocalStorageRepository(storage, 'productTypes'),
    options: new LocalStorageRepository(storage, 'options'),
    presentations: new LocalStorageRepository(storage, 'presentations'),
    suppliers: new LocalStorageRepository(storage, 'suppliers'),
    products: new LocalStorageRepository(storage, 'products'),
    history: new LocalStorageRepository(storage, 'history'),
    settings: new LocalSettingsRepository(storage),
    async isInitialized() {
      return storage.getItem(initKey) !== null
    },
    async markInitialized() {
      storage.setItem(initKey, new Date().toISOString())
    },
    async restoreAll(d: AppData) {
      await repos.productTypes.replaceAll(d.productTypes)
      await repos.options.replaceAll(d.options)
      await repos.presentations.replaceAll(d.presentations)
      await repos.suppliers.replaceAll(d.suppliers)
      await repos.products.replaceAll(d.products)
      await repos.history.replaceAll(d.history)
      await repos.settings.save(d.settings)
      await repos.markInitialized()
    },
  }
  return repos
}

/** Implementación en memoria, para pruebas. */
export class MemoryStorage implements KeyValueStorage {
  private map = new Map<string, string>()
  getItem(key: string) {
    return this.map.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.map.set(key, value)
  }
  removeItem(key: string) {
    this.map.delete(key)
  }
}
