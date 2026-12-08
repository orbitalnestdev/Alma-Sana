import { api } from '@/api/client'
import type { AppData, Settings } from '@/types'
import type { Repositories, Repository } from './types'

export type CollectionName = 'productTypes' | 'options' | 'presentations' | 'suppliers' | 'products' | 'history'

class HttpRepository<T extends { id: string }> implements Repository<T> {
  private readonly base: string
  constructor(collection: CollectionName) {
    this.base = `/c/${collection}`
  }
  list() {
    return api<T[]>('GET', this.base)
  }
  async get(id: string) {
    const all = await this.list()
    return all.find((e) => e.id === id) ?? null
  }
  async save(entity: T) {
    return api<T>('PUT', `${this.base}/${encodeURIComponent(entity.id)}`, entity)
  }
  async saveMany(entities: T[]) {
    if (entities.length > 0) await api<null>('POST', `${this.base}/lote`, entities)
  }
  async remove(id: string) {
    await api<null>('DELETE', `${this.base}/${encodeURIComponent(id)}`)
  }
  async replaceAll(entities: T[]) {
    await api<null>('PUT', this.base, entities)
  }
}

/** Repositorios sobre la API del servidor (Postgres). Los datos iniciales los carga el servidor. */
export function createHttpRepositories(): Repositories {
  return {
    productTypes: new HttpRepository('productTypes'),
    options: new HttpRepository('options'),
    presentations: new HttpRepository('presentations'),
    suppliers: new HttpRepository('suppliers'),
    products: new HttpRepository('products'),
    history: new HttpRepository('history'),
    settings: {
      get: () => api<Settings | null>('GET', '/settings'),
      save: (settings: Settings) => api<Settings>('PUT', '/settings', settings),
    },
    async isInitialized() {
      return true
    },
    async markInitialized() {},
    async restoreAll(data: AppData) {
      await api<null>('POST', '/restore', data)
    },
  }
}
