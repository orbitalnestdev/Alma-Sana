import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { NetworkError } from '@/api/client'
import { pos } from '@/api/pos'
import { useServices } from '@/hooks/useApp'
import { ServiceError } from '@/services/store'
import type { Product, SaleMode } from '@/types'
import { formatStock, parseStockEntry, toQuantityInput } from './stock'
import { useAdminGate } from './useAdminGate'

/** Estado del stock editable en la lista de productos. La interfaz está en InlineStock.tsx. */

export type StockWhere = 'table' | 'card'

const TOAST_ID = 'stock-lista'
const TOAST_ERROR_ID = 'stock-lista-error'
const REASON_IN = 'Ingreso desde la lista'
const REASON_ADJUST = 'Conteo desde la lista'
const REASON_UNDO = 'Deshecho'

export type Then = 'close' | 'next' | 'prev' | 'blur'

interface Editing {
  id: string
  where: StockWhere
}

/** Error en castellano llano para lo que puede fallar al mover stock. */
function stockErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) return 'No hay conexión con el servidor. Revisá internet y probá de nuevo.'
  if (error instanceof ServiceError) {
    if (error.code === 'NOT_FOUND') return 'El producto ya no existe: puede que lo hayan borrado desde otra pantalla.'
    return error.message
  }
  console.error(error)
  return 'Ocurrió un error inesperado. Probá de nuevo.'
}

/** Cierra la oración sin duplicar el punto de "u.". */
const sentence = (text: string) => (text.endsWith('.') ? text : `${text}.`)

export const stockText = (value: string | null, mode: SaleMode | undefined) => (value === null ? 'no controla stock' : formatStock(value, mode))

/** Estado y acciones del stock editable. Uno por página; `visible` es la lista en el orden en que se ve. */
export function useInlineStock(visible: Product[], modeOf: (p: Product) => SaleMode | undefined) {
  const services = useServices()
  const adminGate = useAdminGate()
  const [editing, setEditing] = useState<Editing | null>(null)
  /** Productos guardándose: id → valor que va a quedar (null = deja de controlar). */
  const [saving, setSaving] = useState<Record<string, string | null>>({})
  const [announcement, setAnnouncement] = useState('')
  const visibleRef = useRef(visible)
  const modeRef = useRef(modeOf)
  useEffect(() => {
    visibleRef.current = visible
    modeRef.current = modeOf
  })

  const say = useCallback((text: string) => {
    // Alterna un espacio final para que el lector de pantalla repita mensajes iguales.
    setAnnouncement((prev) => (prev === text ? `${text} ` : text))
  }, [])

  const focusButton = useCallback((where: StockWhere, id: string) => {
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-stock-button="${where}:${CSS.escape(id)}"]`)?.focus())
  }, [])

  const open = useCallback(
    async (product: Product, where: StockWhere) => {
      if (product.id in saving) return
      await adminGate(() => setEditing({ id: product.id, where }))
    },
    [adminGate, saving],
  )

  const markSaving = (id: string, value: string | null | undefined) =>
    setSaving((s) => {
      const next = { ...s }
      if (value === undefined) delete next[id]
      else next[id] = value
      return next
    })

  const reload = async () => {
    try {
      await services.products.reload()
    } catch {
      toast.warning('Se guardó, pero la lista no se pudo actualizar. Recargá la página para ver el stock al día.')
    }
  }

  const undo = async (product: Product, previous: string | null) => {
    const mode = modeRef.current(product)
    markSaving(product.id, previous)
    try {
      if (previous === null) await pos.moverStock(product.id, 'untrack', null, REASON_UNDO)
      else await pos.moverStock(product.id, 'adjust', previous, REASON_UNDO)
      await reload()
      const text = previous === null ? `Se deshizo: "${product.name}" vuelve a no controlar stock.` : sentence(`Se deshizo: "${product.name}" vuelve a ${formatStock(previous, mode)}`)
      say(text)
      toast.dismiss(TOAST_ERROR_ID)
      toast(text, { id: TOAST_ID })
    } catch (error) {
      const text = `No se pudo deshacer el cambio de "${product.name}". ${stockErrorMessage(error)}`
      say(text)
      toast.dismiss(TOAST_ID)
      toast.error(text, { id: TOAST_ERROR_ID, duration: 9000 })
    } finally {
      markSaving(product.id, undefined)
    }
  }

  const save = async (product: Product, change: { kind: 'in' | 'adjust'; quantity: string; after: string }) => {
    const mode = modeRef.current(product)
    const previous = product.stock
    markSaving(product.id, change.after)
    try {
      await pos.moverStock(product.id, change.kind, change.quantity, change.kind === 'in' ? REASON_IN : REASON_ADJUST)
      await reload()
      const text =
        change.kind === 'in'
          ? sentence(`Stock de "${product.name}": sumaste ${formatStock(change.quantity, mode)}, queda en ${formatStock(change.after, mode)}`)
          : sentence(`Stock de "${product.name}": queda en ${formatStock(change.after, mode)}`)
      say(text)
      toast.dismiss(TOAST_ERROR_ID)
      toast(text, {
        id: TOAST_ID,
        duration: 7000,
        action: { label: 'Deshacer', onClick: () => void undo(product, previous) },
        classNames: { actionButton: 'bg-brand! text-white! hover:bg-brand-hover!' },
      })
    } catch (error) {
      const text = `No se guardó el stock de "${product.name}". ${stockErrorMessage(error)}`
      say(text)
      toast.dismiss(TOAST_ID)
      toast.error(text, { id: TOAST_ERROR_ID, duration: 9000 })
    } finally {
      markSaving(product.id, undefined)
    }
  }

  /** Mueve la edición según la tecla: cierra, pasa al siguiente o al anterior de la lista visible. */
  const navigate = (from: Editing, then: Then) => {
    if (then === 'next' || then === 'prev') {
      const list = visibleRef.current
      const i = list.findIndex((p) => p.id === from.id)
      const target = list[i + (then === 'next' ? 1 : -1)]
      if (i >= 0 && target) {
        setEditing({ id: target.id, where: from.where })
        return
      }
    }
    setEditing((e) => (e && e.id === from.id && e.where === from.where ? null : e))
    if (then !== 'blur') focusButton(from.where, from.id)
  }

  /** Guarda lo escrito. Devuelve el error para mostrarlo en el campo, o null si salió (o no había cambios). */
  const commit = (product: Product, where: StockWhere, raw: string, then: Then): string | null => {
    const unchanged = raw.trim() === toQuantityInput(product.stock) || (product.stock === null && raw.trim() === '')
    if (unchanged) {
      navigate({ id: product.id, where }, then)
      return null
    }
    const r = parseStockEntry(raw, modeRef.current(product), product.stock)
    if (!r.ok) return r.error
    navigate({ id: product.id, where }, then)
    if (r.change) void save(product, r.change)
    return null
  }

  const cancel = (product: Product, where: StockWhere, focus = true) => navigate({ id: product.id, where }, focus ? 'close' : 'blur')

  return { editing, saving, announcement, open, commit, cancel }
}

export type InlineStock = ReturnType<typeof useInlineStock>

