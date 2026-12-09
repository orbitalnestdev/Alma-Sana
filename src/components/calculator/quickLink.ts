import { toast } from 'sonner'
import { copyText } from '@/utils/browser'

/** Dirección del link rápido a la calculadora (sin menú y sin guardar nada), para el celular. */
export const quickCalculatorUrl = () => `${window.location.origin}/calcular`

export const QUICK_LINK_MESSAGE = 'Calculadora de precios de Alma Sana. Abrila en el celular, poné el PIN de mostrador y agregala a la pantalla de inicio:'

/** Comparte el link con el menú del teléfono; si no hay, lo copia. */
export async function shareQuickLink() {
  const url = quickCalculatorUrl()
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Calculadora · Alma Sana', text: QUICK_LINK_MESSAGE, url })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  if (await copyText(url)) toast.success('Link copiado. Pegalo en WhatsApp para mandarlo.')
  else toast.error(`No se pudo copiar. El link es ${url}`)
}
