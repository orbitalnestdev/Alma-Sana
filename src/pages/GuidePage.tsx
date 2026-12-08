import { CircleHelp, Lightbulb, LifeBuoy, MessageCircle } from 'lucide-react'
import { GuideSection, GuideToc, P, Shot, ShotRow, Ui } from '@/components/guide/GuideKit'
import { CounterSections, ManagementSections, OwnerSections } from '@/components/guide/GuideSections'
import { useSupport } from '@/components/support/SupportProvider'
import { Button, Card, PageHeader } from '@/components/ui/primitives'

/** Guía de uso con capturas, para la vendedora y la dueña. */
export function GuidePage() {
  return (
    <div>
      <PageHeader
        title="Guía de uso"
        description="Paso a paso para vender, cobrar, manejar la caja, los productos y el stock. Tocá un tema del índice para ir directo."
      />
      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:items-start lg:gap-10">
        <GuideToc />
        <div className="flex max-w-[880px] min-w-0 flex-col gap-10">
          <CounterSections />
          <ManagementSections />
          <OwnerSections />
          <HelpSection />
        </div>
      </div>
    </div>
  )
}

function HelpSection() {
  const { open } = useSupport()
  return (
    <GuideSection id="ayuda" title="¿Necesitás ayuda?" intro="Si la guía no lo explica, escribinos. Te respondemos por WhatsApp.">
      <Card className="p-5">
        <div className="grid gap-2 sm:grid-cols-3">
          <Button variant="primary" className="h-auto min-h-11 py-2 whitespace-normal" onClick={() => open('problem')}>
            <LifeBuoy aria-hidden /> Tengo un problema
          </Button>
          <Button className="h-auto min-h-11 py-2 whitespace-normal" onClick={() => open('question')}>
            <CircleHelp aria-hidden /> Tengo una duda
          </Button>
          <Button className="h-auto min-h-11 py-2 whitespace-normal" onClick={() => open('idea')}>
            <Lightbulb aria-hidden /> Quiero pedir una mejora o algo nuevo
          </Button>
        </div>
        <p className="mt-3 flex items-start gap-2 text-[13px] text-muted">
          <MessageCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          Se abre una ventana para contar qué pasa. Al tocar Enviar por WhatsApp, se abre WhatsApp con el mensaje armado: lo revisás y lo mandás vos. Si el WhatsApp de soporte todavía no está configurado, la ventana te ofrece esta guía y la página de kaptativa.com para escribirnos.
        </p>
      </Card>
      <ShotRow>
        <div className="flex flex-col gap-3">
          <P>En la ventana de ayuda:</P>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-[14px] leading-relaxed marker:font-semibold marker:text-brand-dark">
            <li>
              Elegí qué necesitás: <Ui>Tengo un problema</Ui>, <Ui>Tengo una duda</Ui> o <Ui>Quiero una mejora</Ui>.
            </li>
            <li>
              En <Ui>Contanos</Ui> escribí en una o dos frases qué pasa.
            </li>
            <li>
              Si querés, poné tu nombre. La app lo recuerda para la próxima.
            </li>
            <li>
              Tocá <Ui>Enviar por WhatsApp</Ui>. El mensaje ya lleva en qué pantalla estabas.
            </li>
          </ol>
          <P>
            La ventana se abre con el <Ui>?</Ui> de la barra de arriba, en cualquier pantalla, o buscando “ayuda” en el buscador.
          </P>
        </div>
        <Shot
          name="ayuda-soporte"
          alt="Ventana Ayuda y soporte con el enlace a la guía, las opciones Tengo un problema, Tengo una duda y Quiero una mejora, el campo Contanos, el campo Tu nombre y el botón Enviar por WhatsApp"
          caption="La ventana de ayuda y soporte."
          maxWidth={460}
        />
      </ShotRow>
    </GuideSection>
  )
}
