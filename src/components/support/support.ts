import { api } from '@/api/client'
import { LOCAL_DATA } from '@/components/pos/ServerOnly'

export type SupportKind = 'problem' | 'question' | 'idea'

export const SUPPORT_KINDS: Array<{ value: SupportKind; label: string; hint: string; placeholder: string }> = [
  { value: 'problem', label: 'Tengo un problema', hint: 'Algo no anda o da error', placeholder: 'Ej.: al cobrar con tarjeta me dice que no se pudo guardar la venta.' },
  { value: 'question', label: 'Tengo una duda', hint: 'No sé cómo hacer algo', placeholder: 'Ej.: ¿cómo cargo la mercadería que llegó hoy?' },
  { value: 'idea', label: 'Quiero una mejora', hint: 'Una idea o algo nuevo', placeholder: 'Ej.: me gustaría poder imprimir etiquetas con el precio.' },
]

const KIND_TITLE: Record<SupportKind, string> = { problem: 'Problema', question: 'Consulta', idea: 'Pedido de mejora' }

let cache: Promise<string | null> | null = null

/** Número de WhatsApp de soporte: lo da el servidor (variable SOPORTE_WHATSAPP). */
export function loadSupportNumber(): Promise<string | null> {
  if (LOCAL_DATA) return Promise.resolve(normalize(import.meta.env.VITE_SOPORTE_WHATSAPP))
  cache ??= api<{ whatsapp: string | null }>('GET', '/soporte')
    .then((r) => normalize(r.whatsapp))
    .catch(() => {
      cache = null // se vuelve a intentar la próxima vez
      return null
    })
  return cache
}

function normalize(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const d = v.replace(/\D/g, '')
  return d.length >= 10 && d.length <= 15 ? d : null
}

export interface SupportMessage {
  kind: SupportKind
  text: string
  name: string
  screen: string
}

/** Texto que llega por WhatsApp: corto y con lo necesario para entender el pedido sin preguntar. */
export function buildMessage({ kind, text, name, screen }: SupportMessage): string {
  const lines = [`Hola, te escribo desde Alma Sana.`, `*${KIND_TITLE[kind]}* · pantalla: ${screen}`, '', text.trim()]
  if (name.trim()) lines.push('', `— ${name.trim()}`)
  return lines.join('\n')
}

export const whatsappUrl = (number: string, message: string) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`
