import type { AppData } from '@/types'

type Listener = () => void

/**
 * Estado en memoria de la aplicación. Los servicios escriben en los repositorios
 * y después actualizan esta copia; React la lee con useSyncExternalStore.
 */
export class AppStore {
  private data: AppData | null = null
  private listeners = new Set<Listener>()

  getSnapshot = (): AppData | null => this.data

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  set(data: AppData) {
    this.data = data
    this.emit()
  }

  patch(partial: Partial<AppData>) {
    if (!this.data) return
    this.data = { ...this.data, ...partial }
    this.emit()
  }

  require(): AppData {
    if (!this.data) throw new Error('Los datos todavía no se cargaron.')
    return this.data
  }

  private emit() {
    for (const listener of this.listeners) listener()
  }
}

/** Error de negocio con mensaje listo para mostrar. `code` permite ofrecer acciones alternativas. */
export class ServiceError extends Error {
  readonly code: 'VALIDATION' | 'IN_USE' | 'NOT_FOUND' | 'DUPLICATE'
  constructor(message: string, code: ServiceError['code'] = 'VALIDATION') {
    super(message)
    this.code = code
    this.name = 'ServiceError'
  }
}
