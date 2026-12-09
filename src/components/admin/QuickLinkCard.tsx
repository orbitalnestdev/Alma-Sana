import { Copy, MessageCircle, Smartphone } from 'lucide-react'
import { toast } from 'sonner'
import { QUICK_LINK_MESSAGE, quickCalculatorUrl } from '@/components/calculator/quickLink'
import { Button, Card, CardHeader } from '@/components/ui/primitives'
import { copyText } from '@/utils/browser'

/** Link rápido a la calculadora para el celular del mostrador: copiarlo o mandarlo por WhatsApp. */
export function QuickLinkCard() {
  const url = quickCalculatorUrl()
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${QUICK_LINK_MESSAGE} ${url}`)}`

  const copy = async () => {
    if (await copyText(url)) toast.success('Link copiado')
    else toast.error('No se pudo copiar. Seleccioná el link y copialo a mano.')
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Smartphone className="size-4 text-lavanda" aria-hidden /> Calculadora en el celular
          </span>
        }
        description="Un link que abre solo la calculadora, sin menú. Pide el PIN de mostrador y no guarda nada: ni cálculos ni productos."
      />
      <div className="flex flex-col gap-4 px-5 py-5">
        <p className="tnum rounded-lg bg-slate-50 px-3.5 py-2.5 font-mono text-[13.5px] break-all text-ink ring-1 ring-line ring-inset">{url}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={copy}>
            <Copy /> Copiar link
          </Button>
          <a
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink shadow-xs transition-colors hover:bg-slate-50 active:bg-slate-100 max-lg:min-h-11 pointer-coarse:min-h-11 [&_svg]:size-4"
          >
            <MessageCircle aria-hidden /> Enviar por WhatsApp
          </a>
        </div>
        <div className="text-[13px] text-muted">
          <p className="font-medium text-ink">Para dejarla como ícono en el celular</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5">
            <li>Abrí el link en el celular y poné el PIN de mostrador (queda abierta 30 días).</li>
            <li>
              iPhone: tocá <strong>Compartir</strong> y después <strong>Agregar a pantalla de inicio</strong>.
            </li>
            <li>
              Android: tocá el menú <strong>⋮</strong> y después <strong>Agregar a la pantalla principal</strong>.
            </li>
          </ol>
        </div>
      </div>
    </Card>
  )
}
