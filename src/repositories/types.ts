import type { AppData, CalculationRecord, CommercialOption, Presentation, Product, ProductType, Settings, Supplier } from '@/types'

/**
 * Contratos de persistencia. Son asíncronos para poder reemplazar localStorage por una
 * API sobre PostgreSQL sin tocar los servicios ni la interfaz.
 */
export interface Repository<T extends { id: string }> {
  list(): Promise<T[]>
  get(id: string): Promise<T | null>
  save(entity: T): Promise<T>
  /** Guarda varias de una vez. En el servidor es todo o nada. */
  saveMany(entities: T[]): Promise<void>
  remove(id: string): Promise<void>
  replaceAll(entities: T[]): Promise<void>
}

export interface SettingsRepository {
  get(): Promise<Settings | null>
  save(settings: Settings): Promise<Settings>
}

export interface Repositories {
  productTypes: Repository<ProductType>
  options: Repository<CommercialOption>
  presentations: Repository<Presentation>
  suppliers: Repository<Supplier>
  products: Repository<Product>
  history: Repository<CalculationRecord>
  settings: SettingsRepository
  /** Marca de inicialización: los datos semilla se cargan una sola vez. */
  isInitialized(): Promise<boolean>
  markInitialized(): Promise<void>
  /** Reemplaza todos los datos de una vez (restaurar copia). En el servidor es una sola transacción. */
  restoreAll(data: AppData): Promise<void>
}

/** Almacenamiento clave-valor mínimo (localStorage o un Map en pruebas). */
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}
