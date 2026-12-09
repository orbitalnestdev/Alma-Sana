import { Kbd } from '@/components/ui/primitives'
import { Bullets, Faq, GuideSection, KeyTable, Note, P, Shot, ShotRow, Steps, Sub, Ui } from './GuideKit'

/** Entrar, moverse por la app, abrir la caja, vender, cobrar y comprobante: lo del día a día en el mostrador. */
export function CounterSections() {
  return (
    <>
      <GuideSection id="entrar" title="Entrar" intro="La app se abre con un PIN. Hay dos: uno para el mostrador y otro para la administración.">
        <ShotRow>
          <Shot
            name="ingreso-pin-celular"
            alt="Pantalla de ingreso con el logo de Alma Sana y un teclado numérico grande para escribir el PIN"
            caption="El teclado de PIN. Los puntos se llenan a medida que escribís."
            maxWidth={300}
          />
          <div className="flex flex-col gap-4">
            <Steps>
              <li>Escribí el PIN que te dio la dueña con el teclado de la pantalla (o con el de la compu).</li>
              <li>
                Tocá <Ui>Entrar</Ui> o apretá <Kbd>Enter</Kbd>.
              </li>
              <li>Listo: el dispositivo queda adentro. No hace falta poner el PIN cada vez que abrís la app.</li>
            </Steps>
            <Note tone="ojo">si escribís mal el PIN 5 veces seguidas, el ingreso se traba 5 minutos. Cada traba nueva dura el doble. Esperá y probá de nuevo con calma.</Note>
          </div>
        </ShotRow>

        <Sub>Qué puede hacer cada PIN</Sub>
        <KeyTable
          caption="Qué permite cada PIN"
          head={['PIN', 'Qué permite']}
          rows={[
            [
              <Ui key="m">Mostrador</Ui>,
              'Vender, abrir y cerrar la caja, registrar ingresos y retiros de efectivo, volver a imprimir comprobantes, crear y editar productos (con foto), actualizar precios, usar la calculadora y el historial.',
            ],
            [
              <Ui key="a">Administración</Ui>,
              'Todo lo anterior y además: ver ganancia y costos, estadísticas, anular ventas y movimientos de efectivo, cargar o corregir el stock, borrar productos, proveedores, porcentajes, presentaciones, configuración y cambio de PIN.',
            ],
          ]}
        />

        <Sub id="modo">Modo mostrador y modo administración</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <P>
              Arriba a la derecha hay un botón que dice en qué modo estás: <Ui>Mostrador</Ui> (gris) o <Ui>Administración</Ui> (amarillo). En el celular se ve solo el ícono. Tocalo y aparecen:
            </P>
            <Bullets>
              <li>
                <Ui>Entrar a administración</Ui>: pide el PIN de administración sin salir de lo que estás haciendo.
              </li>
              <li>
                <Ui>Salir de administración</Ui>: vuelve al modo mostrador.
              </li>
              <li>
                <Ui>Bloquear</Ui>: cierra la app en ese dispositivo y vuelve al teclado de PIN. Usalo si dejás el mostrador solo.
              </li>
            </Bullets>
            <P>En el menú lateral, las pantallas de administración llevan un candado mientras estás en modo mostrador.</P>
          </div>
          <Shot
            name="menu-modo"
            alt="Botón Mostrador abierto, con el texto Modo mostrador y las opciones Entrar a administración y Bloquear"
            caption="El botón del modo, abierto."
            maxWidth={312}
          />
        </ShotRow>

        <ShotRow>
          <Shot
            name="pin-admin"
            alt="Ventana PIN de administración con un teclado numérico"
            caption="La ventana que aparece cuando algo necesita el PIN de administración."
            maxWidth={340}
          />
          <div className="flex flex-col gap-3">
            <Note tone="ojo">
              el modo administración se cierra solo a los <strong>30 minutos sin uso</strong>. La próxima vez que hagas algo de administración, la app te vuelve a pedir el PIN.
            </Note>
            <Note>la app te vuelve a pedir el PIN de mostrador si tocás Bloquear, si pasan 30 días sin usarla en ese dispositivo o si la dueña cambia ese PIN.</Note>
          </div>
        </ShotRow>
      </GuideSection>

      <GuideSection id="pantalla" title="Moverte por la app" intro="A la izquierda está el menú. Arriba, la barra con el buscador, los avisos, la ayuda y el modo.">
        <Shot
          name="barra-superior"
          alt="Barra de arriba: el nombre de la pantalla, el buscador con el atajo Ctrl K, la campana con 3 avisos, el signo de pregunta de ayuda, el botón Mostrador y el botón Vender"
          caption="La barra de arriba en la compu."
        />
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Sub>El menú lateral</Sub>
            <Bullets>
              <li>
                <Ui>Mostrador</Ui>: Vender, Caja y Calculadora.
              </li>
              <li>
                <Ui>Gestión</Ui>: Inicio, Productos y stock, Historial de cálculos y esta Guía de uso.
              </li>
              <li>
                <Ui>Administración</Ui>: viene plegada. Tocá el título para ver Estadísticas, Proveedores, los porcentajes y la Configuración general.
              </li>
              <li>
                Con las flechas de arriba (<Ui>Contraer menú</Ui>) el menú queda angosto, solo con los íconos.
              </li>
            </Bullets>
          </div>
          <Shot
            name="menu-lateral"
            alt="Menú lateral claro con el logo de Alma Sana, las secciones Mostrador y Gestión, y Administración plegada"
            caption="El menú lateral, con Administración plegada."
            maxWidth={240}
          />
        </ShotRow>

        <Sub id="buscador">El buscador</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                Tocá el buscador de arriba, o apretá <Kbd>Ctrl</Kbd> + <Kbd>K</Kbd> o <Kbd>/</Kbd> desde cualquier pantalla. En el celular es la lupa.
              </li>
              <li>Escribí parte del nombre o el código de un producto. Ves el precio por kilo o por unidad y cuánto stock queda.</li>
              <li>
                Movete con las flechas y apretá <Kbd>Enter</Kbd>, o tocá un resultado. Un producto abre su ficha.
              </li>
            </Steps>
            <P>
              También encuentra pantallas (por ejemplo “caja” o “proveedores”) y acciones rápidas: <Ui>Nueva venta</Ui>, <Ui>Nuevo producto</Ui>, <Ui>Abrir o cerrar caja</Ui> y <Ui>Pedir ayuda</Ui>.
            </P>
            <Note>en Vender no aparece este buscador: esa pantalla tiene el suyo, para agregar productos al ticket.</Note>
          </div>
          <div className="flex flex-col gap-5">
            <Shot
              name="buscador"
              alt="Buscador con la palabra manz y un resultado: Manzanilla en flor, 21.170,70 pesos por kilo, Sueltos, 1,95 kilos de stock"
              caption="Buscar un producto: precio y stock de un vistazo."
              maxWidth={480}
            />
            <Shot
              name="buscador-celular"
              alt="Búsqueda a pantalla completa en el celular con la palabra miel y el resultado Miel pura de abejas 500 g"
              caption="En el celular, la lupa abre la búsqueda a pantalla completa."
              maxWidth={375}
            />
          </div>
        </ShotRow>

        <Sub id="avisos">La campana de avisos</Sub>
        <ShotRow>
          <Shot
            name="avisos"
            alt="Panel Avisos con 3 pendientes: 1 producto sin stock, 2 productos con stock bajo y 1 precio desactualizado"
            caption="Los avisos del local."
            maxWidth={384}
          />
          <div className="flex flex-col gap-3">
            <P>El número rojo de la campana dice cuántos avisos hay. Tocala para verlos:</P>
            <Bullets>
              <li>Productos sin stock o con stock bajo.</li>
              <li>Precios desactualizados.</li>
              <li>Productos para revisar, porque les falta un dato para calcular el precio.</li>
              <li>La caja sigue abierta desde otro día: hay que cerrarla antes de seguir vendiendo hoy.</li>
            </Bullets>
            <P>Tocá un aviso para ir directo a esos productos o a la caja. Si no hay nada, dice <Ui>Todo en orden</Ui>.</P>
          </div>
        </ShotRow>

        <Sub id="ayuda-rapida">El signo de pregunta</Sub>
        <P>
          El <Ui>?</Ui> de la barra abre <Ui>Ayuda y soporte</Ui>: desde ahí llegás a esta guía o nos escribís por WhatsApp. Mirá <a href="#ayuda" className="font-medium underline">¿Necesitás ayuda?</a>.
        </P>

        <Sub id="celular">En el celular</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <P>Abajo hay una barra fija con lo que más se usa:</P>
            <Bullets>
              <li>
                <Ui>Vender</Ui>, <Ui>Caja</Ui>, <Ui>Calculadora</Ui> y <Ui>Productos</Ui>.
              </li>
              <li>
                <Ui>Más</Ui>: abre el menú completo, con Administración y la Guía de uso.
              </li>
            </Bullets>
            <P>
              En Vender esa barra no está, porque la pantalla tiene la suya con el total y <Ui>Cobrar</Ui>. Para ir a otra pantalla desde Vender, tocá las tres rayitas de arriba a la izquierda. La barra también se esconde mientras escribís.
            </P>
            <P>Las ventanas (cobrar, el ticket, los formularios) suben desde abajo, para que las alcances con el pulgar.</P>
          </div>
          <div className="flex flex-col gap-5">
            <Shot
              name="barra-inferior"
              alt="Barra de abajo del celular con Vender, Caja marcada, Calculadora, Productos y Más"
              caption="La barra de abajo en el celular."
              maxWidth={375}
            />
            <Shot
              name="caja-celular"
              alt="Pantalla Caja en el celular con los botones Ingreso de efectivo, Retiro o pago y Cerrar caja, lo cobrado hoy y la barra de abajo"
              caption="Una pantalla completa en el celular, con la barra abajo."
              maxWidth={300}
            />
          </div>
        </ShotRow>
      </GuideSection>

      <GuideSection id="abrir-caja" title="Abrir la caja" intro="Para vender, la caja tiene que estar abierta. Hay una sola caja abierta a la vez y la comparten todos los dispositivos del local.">
        <Steps>
          <li>
            Entrá a <Ui>Vender</Ui> o a <Ui>Caja</Ui>. Si está cerrada, vas a ver <Ui>La caja está cerrada</Ui>.
          </li>
          <li>
            Tocá <Ui>Abrir caja</Ui> (en Caja el formulario ya está a la vista).
          </li>
          <li>
            En <Ui>Fondo inicial en efectivo</Ui> escribí con cuánta plata para dar vuelto arrancás, o tocá <Ui>$0</Ui>, <Ui>$5.000</Ui> o <Ui>$10.000</Ui>. Si no hay, dejalo vacío: se abre con $0.
          </li>
          <li>
            Confirmá con <Ui>Abrir caja</Ui>.
          </li>
        </Steps>
        <ShotRow>
          <Shot name="vender-caja-cerrada" alt="Aviso La caja está cerrada en la pantalla Vender, con el botón Abrir caja" caption="En Vender, con la caja cerrada." maxWidth={448} />
          <Shot
            name="abrir-caja"
            alt="Ventana Abrir caja: campo Fondo inicial en efectivo con 5.000, los botones $0, $5.000 y $10.000, y los botones Cancelar y Abrir caja"
            caption="Abrir la caja con un monto rápido. Es igual en Vender y en Caja."
            maxWidth={448}
          />
        </ShotRow>
        <Note>la caja la pueden abrir y cerrar tanto el PIN de mostrador como el de administración.</Note>
      </GuideSection>

      <GuideSection id="vender" title="Vender" intro="A la izquierda están los productos; a la derecha, el ticket con el total y el botón Cobrar.">
        <Shot
          name="vender-escritorio"
          alt="Pantalla Vender en la compu: buscador arriba, filtros Todos, Paquetes, Sueltos y categorías, grilla de productos con foto, precio y stock, y a la derecha el ticket con tres productos, el total y el botón Cobrar"
          caption="Vender en la compu, con tres productos en el ticket."
        />

        <Sub id="vender-buscar">Buscar un producto</Sub>
        <Steps>
          <li>Escribí parte del nombre, el código o la categoría en el buscador. Las tildes no importan. En la compu el cursor ya está en el buscador al entrar.</li>
          <li>
            Tocá la tarjeta del producto, o apretá <Kbd>Enter</Kbd> para agregar el primero de la lista.
          </li>
          <li>
            Para achicar la lista usá los filtros de arriba: <Ui>Todos</Ui>, el tipo (<Ui>Sueltos</Ui>, <Ui>Paquetes</Ui>) o una categoría.
          </li>
        </Steps>
        <P>
          Cada tarjeta muestra el precio por kilo o por unidad y el stock. Ese precio ya es el que se cobra: si la dueña activó el redondeo, viene redondeado. Si dice <Ui>Quedan…</Ui> en color ámbar, hay poco; si dice <Ui>Sin stock</Ui>, no queda. Igual se puede vender: la venta nunca se frena por el stock.
        </P>
        <Note>
          <strong>Lector de códigos de barras:</strong> pasá el producto por el lector. Si el código coincide con el <Ui>SKU o código</Ui> cargado en el producto, se agrega solo y el buscador queda limpio. Si es un suelto, se abre la ventana de gramos.
        </Note>
        <Note tone="ojo">
          los productos que dicen <Ui>sin precio</Ui> aparecen al final y no se pueden tocar: hay que actualizarles el precio en Productos. Los productos desactivados no aparecen.
        </Note>

        <Sub id="vender-sueltos">Sueltos por gramos y paquetes por unidad</Sub>
        <ShotRow>
          <Shot
            name="vender-gramos"
            alt="Ventana Manzanilla en flor con el precio por kilo, botones de 100 g, 250 g, 500 g y 1 kg con su precio y el campo Otra cantidad con 350"
            caption="La ventana de gramos de un suelto."
            maxWidth={448}
          />
          <div className="flex flex-col gap-3">
            <P>
              <Ui>Sueltos:</Ui> al tocarlos se abre una ventana.
            </P>
            <Steps>
              <li>
                Tocá <Ui>100 g</Ui>, <Ui>250 g</Ui>, <Ui>500 g</Ui> o <Ui>1 kg</Ui>. Cada botón muestra lo que cuesta.
              </li>
              <li>
                Para otra cantidad, escribí los gramos en <Ui>Otra cantidad</Ui> (solo números, por ejemplo 350) y tocá <Ui>Agregar</Ui> o <Kbd>Enter</Kbd>.
              </li>
            </Steps>
            <P>Si el producto ya estaba en el ticket, se suma a lo que había.</P>
            <P>
              <Ui>Paquetes:</Ui> cada toque suma una unidad. En el ticket los cambiás con <Ui>−</Ui> y <Ui>+</Ui>.
            </P>
          </div>
        </ShotRow>

        <Sub id="vender-ticket">Editar el ticket, descuento y nota</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Bullets>
              <li>
                <Ui>Cambiar los gramos:</Ui> escribí en el campo con la <Ui>g</Ui> y apretá <Kbd>Enter</Kbd> (o tocá afuera). Con <Kbd>Esc</Kbd> volvés a lo que estaba.
              </li>
              <li>
                <Ui>Quitar un producto:</Ui> la cruz de su renglón. <Ui>Vaciar</Ui> borra todo el ticket.
              </li>
              <li>
                <Ui>Agregar descuento:</Ui> se escribe en pesos, no en porcentaje. Abajo te muestra a qué porcentaje equivale. No puede ser mayor que el total.
              </li>
              <li>
                <Ui>Agregar nota:</Ui> un texto corto (por ejemplo, un encargo) que sale en el comprobante.
              </li>
            </Bullets>
            <Note>si la página se recarga, el ticket sigue ahí.</Note>
          </div>
          <Shot
            name="ticket-descuento"
            alt="Ticket con tres productos, un descuento de 1.000 pesos, la nota Encargo de Marta y el total"
            caption="Ticket con descuento y nota."
            maxWidth={420}
          />
        </ShotRow>

        <Sub id="vender-celular">En el celular</Sub>
        <P>
          Los productos ocupan la pantalla. Abajo queda una barra con la cantidad de productos y el total: tocala para ver y editar el ticket, que sube desde abajo. El botón amarillo <Ui>Cobrar</Ui> abre el cobro.
        </P>
        <ShotRow>
          <Shot
            name="vender-celular"
            alt="Pantalla Vender en el celular con la grilla de productos y abajo una barra con 2 productos, el total de 14.950 pesos y el botón Cobrar"
            caption="La barra de abajo con el total."
            maxWidth={300}
          />
          <Shot
            name="ticket-celular"
            alt="Ticket abierto desde abajo en el celular con los productos, sus cantidades, el total y el botón Cobrar"
            caption="El ticket abierto desde la barra."
            maxWidth={300}
          />
        </ShotRow>

        <Sub id="atajos">Atajos de teclado (en la compu)</Sub>
        <KeyTable
          caption="Atajos de teclado de la pantalla Vender"
          head={['Tecla', 'Qué hace']}
          rows={[
            [
              <span key="f2">
                <Kbd>F2</Kbd> o <Kbd>/</Kbd>
              </span>,
              'Lleva el cursor al buscador.',
            ],
            [<Kbd key="type">cualquier letra</Kbd>, 'Si empezás a escribir en cualquier lado, va al buscador.'],
            [<Kbd key="enter">Enter</Kbd>, 'En el buscador: agrega el primer producto de la lista (o el del código exacto).'],
            [<Kbd key="esc">Esc</Kbd>, 'En el buscador: borra lo escrito. Con una ventana abierta: la cierra.'],
            [<Kbd key="f9">F9</Kbd>, 'Abre el cobro.'],
            [<Kbd key="enter2">Enter</Kbd>, 'En el cobro: confirma. En el comprobante: empieza una venta nueva.'],
          ]}
        />
      </GuideSection>

      <GuideSection id="cobrar" title="Cobrar" intro="Tocá Cobrar (o F9). Arriba ves el total grande. Elegí cómo paga y confirmá.">
        <Sub>Efectivo, con vuelto</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                <Ui>Efectivo</Ui> ya viene elegido.
              </li>
              <li>
                En <Ui>Paga con</Ui> tocá un billete rápido (por ejemplo <Ui>$32.000</Ui>) o escribí cuánto te da. Si lo dejás vacío o tocás <Ui>Justo</Ui>, se toma el monto exacto.
              </li>
              <li>
                A la derecha ves el <Ui>Vuelto</Ui>. Si lo que te da no alcanza, aparece en rojo y no deja confirmar.
              </li>
              <li>
                Tocá <Ui>Confirmar cobro</Ui> o apretá <Kbd>Enter</Kbd>.
              </li>
            </Steps>
            <P>
              <Ui>Transferencia</Ui> o <Ui>Tarjeta</Ui>: elegí el medio y confirmá. <Ui>Volver al ticket</Ui> cierra sin cobrar.
            </P>
          </div>
          <Shot
            name="cobrar-efectivo"
            alt="Ventana de cobro con el total de 30.550 pesos, Efectivo elegido, paga con 32.000 y vuelto de 1.450 pesos, billetes rápidos y el botón Confirmar cobro"
            caption="Cobro en efectivo con billete rápido y vuelto."
            maxWidth={576}
          />
        </ShotRow>

        <Sub>Dividir pago (pago mixto)</Sub>
        <ShotRow>
          <Shot
            name="cobrar-dividido"
            alt="Cobro dividido: 20.000 pesos en efectivo y 10.550 pesos en transferencia, con el mensaje Los pagos suman 30.550 pesos"
            caption="Una parte en efectivo y el resto por transferencia."
            maxWidth={576}
          />
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                Tocá <Ui>Dividir pago</Ui>.
              </li>
              <li>En el primer renglón elegí el medio y escribí el monto.</li>
              <li>El último renglón se completa solo con lo que falta. Cambiale el medio si hace falta.</li>
              <li>
                Para un tercer medio, <Ui>Agregar otro medio</Ui> (hasta 4).
              </li>
              <li>
                Si hay efectivo, escribí en <Ui>Efectivo que entrega</Ui> cuánto te da, para ver el vuelto.
              </li>
              <li>
                Cuando dice <Ui>Los pagos suman…</Ui>, confirmá.
              </li>
            </Steps>
            <P>
              <Ui>Pagar con un solo medio</Ui> vuelve al cobro común.
            </P>
          </div>
        </ShotRow>
        <Shot
          name="cobrar-celular"
          alt="Ventana de cobro en el celular con el total, los tres medios de pago, el vuelto y los billetes rápidos"
          caption="El cobro en el celular: mismos botones, más grandes."
          maxWidth={300}
        />

        <Sub id="cobrar-sin-internet">Si se corta internet al cobrar</Sub>
        <ShotRow>
          <Shot
            name="cobro-sin-conexion"
            alt="Ventana de cobro con un aviso rojo: Se cortó la conexión y no sabemos si la venta llegó a guardarse. Podés reintentar: la venta no se duplica"
            caption="El aviso cuando se corta la conexión al cobrar."
            maxWidth={480}
          />
          <div className="flex flex-col gap-3">
            <P>Aparece un aviso rojo y la venta puede haberse guardado o no. No la cobres de nuevo a ciegas:</P>
            <Steps>
              <li>Esperá a que vuelva internet.</li>
              <li>
                Tocá otra vez <Ui>Confirmar cobro</Ui> <strong>sin cambiar el ticket</strong>. Si la venta ya estaba guardada, la app la reconoce y no la cobra dos veces.
              </li>
              <li>
                Si cerraste la ventana o recargaste la página, al volver a Vender la app pregunta sola. Si la venta llegó, te avisa <Ui>La venta N.º … sí se guardó</Ui>.
              </li>
            </Steps>
          </div>
        </ShotRow>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <P>En ese aviso:</P>
            <Bullets>
              <li>
                <Ui>Vaciar ticket</Ui>: la venta ya está cobrada; limpia el ticket para seguir.
              </li>
              <li>
                <Ui>Ver comprobante</Ui>: muestra el comprobante de esa venta, por si hay que imprimirlo.
              </li>
              <li>
                <Ui>Es otra venta</Ui>: cierra el aviso y deja el ticket como está, para cobrarlo aparte.
              </li>
            </Bullets>
          </div>
          <Shot
            name="venta-ya-guardada"
            alt="Ventana La venta N.º 23 sí se guardó, con el total de 6.400 pesos, la hora y los botones Vaciar ticket, Ver comprobante y Es otra venta"
            caption="La app avisa que la venta sí quedó guardada."
            maxWidth={448}
          />
        </ShotRow>
      </GuideSection>

      <GuideSection id="comprobante" title="Comprobante e impresión" intro="Después de cobrar aparece Venta registrada, con el vuelto bien grande si hubo, y el comprobante interno numerado.">
        <ShotRow>
          <Shot
            name="comprobante"
            alt="Ventana Venta registrada con el vuelto de 1.450 pesos y el comprobante interno número 22: nombre del local, dirección, teléfono y CUIT, productos, subtotal, descuento, total, pago en efectivo, recibido, vuelto, nota y el mensaje Gracias por tu compra. Abajo los botones Imprimir y Nueva venta"
            caption="El comprobante después de cobrar."
            maxWidth={400}
          />
          <div className="flex flex-col gap-3">
            <P>
              El comprobante lleva el nombre del local, el número, la fecha, los productos, el descuento, el total, cómo pagó, el vuelto y la nota. Si la dueña los cargó, también la dirección, el teléfono, el CUIT y un mensaje al pie. Dice “No válido como factura”: es un comprobante interno.
            </P>
            <Steps>
              <li>
                Para imprimirlo, tocá <Ui>Imprimir</Ui>. Se abre la ventana de impresión: elegí la ticketera (58 u 80 mm) o una impresora común (hoja A4). Sale solo el comprobante.
              </li>
              <li>
                Tocá <Ui>Nueva venta</Ui> (o <Kbd>Enter</Kbd>) para seguir vendiendo.
              </li>
            </Steps>
          </div>
        </ShotRow>

        <Sub id="reimprimir">Volver a imprimir un comprobante</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                En <Ui>Caja</Ui>, tocá la venta en la lista de <Ui>Ventas de la caja</Ui>.
              </li>
              <li>
                Tocá <Ui>Ver e imprimir comprobante</Ui>.
              </li>
              <li>
                Tocá <Ui>Imprimir</Ui>, o <Ui>Cerrar</Ui> si solo querías mirarlo.
              </li>
            </Steps>
            <P>Funciona con los dos PIN. Las ventas de cajas anteriores se ven desde Estadísticas, en Cierres de caja (solo administración).</P>
          </div>
          <Shot
            name="venta-detalle"
            alt="Detalle de la venta número 17 con sus productos, el total, el pago por transferencia y los botones Ver e imprimir comprobante y Anular venta"
            caption="El detalle de una venta, con el botón para reimprimir."
            maxWidth={460}
          />
        </ShotRow>
        <Shot
          name="comprobante-reimprimir"
          alt="Comprobante interno número 17 abierto desde la caja, con los botones Imprimir y Cerrar"
          caption="El comprobante de una venta anterior, listo para imprimir."
          maxWidth={400}
        />
      </GuideSection>
    </>
  )
}

/** Caja, anulación, productos, stock y calculadora. */
export function ManagementSections() {
  return (
    <>
      <GuideSection id="caja" title="Caja y cierre" intro="En Caja ves cuánto se cobró, cuánto efectivo debería haber y las ventas del día. Se actualiza sola.">
        <Shot
          name="caja-escritorio"
          alt="Pantalla Caja en modo administración: caja número 4 abierta, cobrado hoy 91.200 pesos con 7 ventas y 1 anulada, la ganancia, el efectivo que debería haber 65.800 pesos con su cuenta, lo cobrado en efectivo, transferencia y tarjeta, y la lista de ventas"
          caption="La caja abierta en la compu."
        />
        <Sub>Qué muestra</Sub>
        <Bullets>
          <li>El número de caja y a qué hora se abrió.</li>
          <li>
            <Ui>Cobrado hoy</Ui>: el total, la cantidad de ventas y las anuladas.
          </li>
          <li>
            <Ui>Efectivo que debería haber en caja</Ui>: el fondo inicial, más el efectivo cobrado, más los ingresos, menos los retiros y pagos.
          </li>
          <li>Lo cobrado en Efectivo, Transferencia y Tarjeta.</li>
          <li>
            <Ui>Ventas de la caja</Ui>: tocá una para ver el detalle y volver a imprimir el comprobante. Las anuladas aparecen tachadas.
          </li>
          <li>
            <Ui>Movimientos de efectivo</Ui>: el fondo inicial, los ingresos y los retiros con su motivo.
          </li>
          <li>En modo administración, además, la ganancia y el margen.</li>
        </Bullets>

        <Sub id="caja-movimientos">Ingreso de efectivo y retiros o pagos</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                Tocá <Ui>Ingreso de efectivo</Ui> (plata que entra sin ser una venta, como cambio) o <Ui>Retiro o pago</Ui> (plata que sale, como el pago a un proveedor).
              </li>
              <li>Escribí el monto.</li>
              <li>Escribí el motivo o tocá uno de los frecuentes. El motivo es obligatorio.</li>
              <li>
                Tocá <Ui>Registrar ingreso</Ui> o <Ui>Registrar retiro</Ui>.
              </li>
            </Steps>
          </div>
          <Shot
            name="caja-retiro"
            alt="Ventana Retiro o pago con monto 4500, motivo Pago a proveedor y los botones de motivos frecuentes"
            caption="Un pago a proveedor."
            maxWidth={448}
          />
        </ShotRow>

        <Sub id="caja-anular-movimiento">Anular un movimiento mal cargado (administración)</Sub>
        <P>Si un ingreso o un retiro quedó mal (otro monto, cargado dos veces), se anula y se carga de nuevo bien.</P>
        <Shot
          name="movimientos"
          alt="Tarjeta Movimientos de efectivo: un ingreso Cambio para la caja tachado con la marca Anulado y el motivo Se cargó dos veces, un Pago a proveedor de 6.500 pesos con el botón Anular, y el fondo inicial"
          caption="Un movimiento anulado (tachado) y otro con el botón Anular."
        />
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>Entrá a administración.</li>
              <li>
                En <Ui>Movimientos de efectivo</Ui>, tocá <Ui>Anular</Ui> en el movimiento que está mal.
              </li>
              <li>Escribí el motivo (es obligatorio).</li>
              <li>
                Tocá <Ui>Confirmar anulación</Ui>.
              </li>
              <li>Si hacía falta, cargá el movimiento de nuevo con el monto correcto.</li>
            </Steps>
            <P>El movimiento queda en la lista, tachado, y deja de contar en el efectivo esperado y en el cierre. El fondo inicial no se puede anular, y solo se anulan movimientos de la caja abierta.</P>
            <Note tone="ojo">la anulación no se puede deshacer.</Note>
          </div>
          <Shot
            name="anular-movimiento"
            alt="Ventana Anular retiro o pago: Pago a proveedor de 6.500 pesos, el aviso de que queda tachado, el motivo Era de otro día y el botón rojo Confirmar anulación"
            caption="Anular un retiro, con el motivo."
            maxWidth={448}
          />
        </ShotRow>

        <Sub id="caja-cerrar">Cerrar la caja</Sub>
        <ShotRow>
          <Shot
            name="caja-cierre-faltan"
            alt="Ventana Cerrar la caja número 4: efectivo que debería haber 65.800 pesos, efectivo contado 65.600 y la diferencia Faltan 200 pesos en rojo"
            caption="El conteo con una diferencia: faltan $200."
            maxWidth={480}
          />
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                Tocá <Ui>Cerrar caja</Ui>. Arriba ves el efectivo que debería haber.
              </li>
              <li>Contá los billetes y las monedas del cajón, incluido el fondo inicial. Las transferencias y la tarjeta no se cuentan.</li>
              <li>
                Escribí el total en <Ui>¿Cuánto efectivo contaste?</Ui>.
              </li>
              <li>Mirá la diferencia (abajo te explicamos qué significa). Si hay diferencia, anotá en la nota lo que sepas.</li>
              <li>
                Tocá <Ui>Confirmar cierre</Ui>.
              </li>
            </Steps>
            <KeyTable
              caption="Qué significa la diferencia del cierre"
              head={['Dice', 'Quiere decir']}
              rows={[
                [<Ui key="ok">Cuadra justo</Ui>, 'Contaste lo mismo que debería haber.'],
                [<Ui key="over">Sobran $…</Ui>, 'Hay más efectivo del que debería.'],
                [<Ui key="short">Faltan $…</Ui>, 'Hay menos efectivo del que debería.'],
              ]}
            />
          </div>
        </ShotRow>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Sub id="caja-imprimir">Imprimir el cierre</Sub>
            <P>
              Al confirmar aparece el resumen del día: lo cobrado por cada medio, la cuenta del efectivo, lo contado, la diferencia y los movimientos. Tocá <Ui>Imprimir cierre</Ui> para guardarlo en papel y después <Ui>Listo</Ui>.
            </P>
            <Note>la dueña puede volver a ver e imprimir cualquier cierre desde Estadísticas, en Cierres de caja.</Note>
            <Note tone="ojo">con la caja cerrada no se puede vender hasta abrir una nueva. Si la campana avisa que la caja sigue abierta desde otro día, hacé el arqueo y cerrala antes de vender.</Note>
          </div>
          <Shot
            name="caja-cerrada-resumen"
            alt="Ventana Caja número 4 cerrada con el resumen: cobrado 91.200 pesos, apertura, cierre, lo cobrado por cada medio y la cuenta del efectivo, con los botones Imprimir cierre y Listo"
            caption="El resumen del cierre."
            maxWidth={440}
          />
        </ShotRow>
      </GuideSection>

      <GuideSection id="anular" title="Anular una venta" intro="Solo con el PIN de administración. Sirve cuando una venta se cobró mal.">
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                En <Ui>Caja</Ui>, tocá la venta en la lista. (También se puede desde Estadísticas, abriendo un cierre de caja.)
              </li>
              <li>
                Tocá <Ui>Anular venta</Ui>. Si no aparece, estás en modo mostrador: entrá a administración.
              </li>
              <li>Escribí el motivo (es obligatorio).</li>
              <li>
                Tocá <Ui>Confirmar anulación</Ui>.
              </li>
            </Steps>
            <P>La venta queda tachada con la marca Anulada, deja de contar en la caja y en las estadísticas, y el stock de sus productos vuelve.</P>
            <Note tone="ojo">no se puede deshacer. Si te equivocaste en algo de la venta, anulala y hacela de nuevo bien.</Note>
          </div>
          <Shot
            name="venta-anular"
            alt="Detalle de la venta número 17 con sus productos, el pago, la ganancia y el formulario de anulación con el motivo El cliente devolvió la compra y el botón rojo Confirmar anulación"
            caption="El detalle de una venta, con la anulación abierta."
            maxWidth={460}
          />
        </ShotRow>
      </GuideSection>

      <GuideSection id="productos" title="Productos" intro="El catálogo, con el precio de venta guardado de cada producto, su foto y su stock.">
        <Shot
          name="productos"
          alt="Pantalla Productos: avisos de 1 precio desactualizado y 3 productos con stock bajo, el buscador, los filtros y la lista con foto, tipo, proveedor, costo, precio guardado, estado del precio y stock"
          caption="La lista de productos con los avisos arriba."
        />
        <P>Arriba aparecen los avisos: precios desactualizados, productos que necesitan revisión y productos con stock bajo. Tocá un aviso para ver solo esos.</P>
        <ShotRow>
          <P>
            En el celular cada producto es una tarjeta, y los filtros vienen plegados para que la lista aparezca enseguida. Tocá <Ui>Filtros</Ui> para elegir el tipo, el proveedor, el estado o los avisos. El número del botón dice cuántos filtros están puestos.
          </P>
          <Shot
            name="productos-celular-filtros"
            alt="Productos en el celular con el botón Filtros abierto: Todos los tipos, Todos los proveedores, Activos e inactivos y las casillas de precios desactualizados, revisión y stock bajo"
            caption="Los filtros abiertos en el celular."
            maxWidth={300}
          />
        </ShotRow>

        <Sub id="productos-crear">Crear y editar</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                Tocá <Ui>Nuevo producto</Ui> (o el lápiz de una fila para editar).
              </li>
              <li>
                Completá el nombre, el <Ui>SKU o código</Ui> (el del código de barras, para el lector), la categoría, el proveedor y el tipo: <Ui>Sueltos</Ui> (por peso) o <Ui>Paquetes</Ui> (por unidad).
              </li>
              <li>Cargá el costo por kilo o por unidad y elegí IVA, descuento, flete y ganancia. El precio de venta se calcula solo.</li>
              <li>
                Si querés controlar el stock, activá <Ui>Controlar stock</Ui>, cargá cuánto hay y en <Ui>Avisar cuando queden</Ui> el mínimo.
              </li>
              <li>
                Tocá <Ui>Crear producto</Ui> o <Ui>Guardar cambios</Ui>. El precio de venta queda guardado.
              </li>
            </Steps>
            <Sub id="productos-foto">Foto</Sub>
            <Bullets>
              <li>
                En el formulario: <Ui>Subir foto</Ui> (o arrastrala; en el celular podés sacarla con la cámara), <Ui>Cambiar</Ui> o <Ui>Quitar</Ui>.
              </li>
              <li>
                Desde el menú <Ui>…</Ui> de la fila: <Ui>Agregar foto</Ui> o <Ui>Cambiar foto</Ui>. Elegís la imagen y se guarda sola, sin abrir el formulario.
              </li>
            </Bullets>
          </div>
          <Shot
            name="producto-formulario"
            alt="Formulario Editar producto con la foto y los botones Cambiar y Quitar, el nombre, el SKU, la categoría, el proveedor, el tipo y el precio de costo"
            caption="El formulario de un producto, con su foto."
            maxWidth={500}
          />
        </ShotRow>
        <ShotRow>
          <Shot
            name="producto-menu"
            alt="Menú de una fila abierto con las opciones Editar, Cambiar foto, Cargar o ajustar stock, Abrir en la calculadora, Duplicar, Desactivar y Eliminar"
            caption="El menú … de cada producto."
            maxWidth={558}
          />
          <P>
            En el menú <Ui>…</Ui> también están <Ui>Duplicar</Ui>, <Ui>Desactivar</Ui> (deja de aparecer en Vender sin borrarlo) y <Ui>Eliminar</Ui>, que pide el PIN de administración.
          </P>
        </ShotRow>

        <Sub id="productos-precios">Precio guardado y precios desactualizados</Sub>
        <P>
          En Vender se cobra el <Ui>precio guardado</Ui>. Si cambian los porcentajes (IVA, flete, ganancia…) o el costo sube con una lista del proveedor, el precio guardado no cambia solo: el producto aparece como <Ui>Desactualizado</Ui> y muestra el precio <Ui>Nuevo</Ui>.
        </P>
        <Steps>
          <li>Para actualizar uno, tocá el botón de flechas de su fila.</li>
          <li>
            Para actualizar todos juntos, tocá <Ui>Actualizar todos los precios</Ui>.
          </li>
        </Steps>
        <Note tone="ojo">
          <Ui>Necesita revisión</Ui> quiere decir que falta un dato o que una opción que usa el producto se desactivó. Abrí el producto, corregilo y guardalo.
        </Note>
      </GuideSection>

      <GuideSection id="stock" title="Stock" intro="Los sueltos se cuentan en kilos y los paquetes en unidades. Las ventas descuentan solas y las anulaciones devuelven.">
        <Sub id="stock-lista">Cambiar el stock desde la lista (administración)</Sub>
        <P>La forma más rápida: en Productos, tocá la cantidad de la columna Stock y escribí.</P>
        <KeyTable
          caption="Qué hace lo que escribís en el stock de la lista"
          head={['Escribís', 'Qué pasa']}
          rows={[
            [<Kbd key="10">10</Kbd>, 'El stock queda en 10. Sirve después de contar.'],
            [<Kbd key="+10">+10</Kbd>, 'Suma 10 a lo que había. Sirve cuando llega mercadería.'],
            [<Kbd key="g">250 g</Kbd>, 'En los sueltos podés escribir gramos: 250 g es 0,25 kg.'],
          ]}
        />
        <Shot
          name="stock-lista"
          alt="Fila de Lavanda en flor en la lista de productos con el campo de stock abierto, escrito +1 kg, y debajo la ayuda 10 = queda en 10, +10 = suma 10"
          caption="El stock editándose en la misma lista."
        />
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>Tocá la cantidad. Si estás en modo mostrador, te pide el PIN de administración.</li>
              <li>
                Escribí el número (o <Ui>+</Ui> y el número para sumar). Los kilos van con coma, por ejemplo 2,5.
              </li>
              <li>
                Apretá <Kbd>Enter</Kbd> para guardar. Con <Kbd>Tab</Kbd> guarda y pasa al producto de abajo, así cargás varios seguidos. <Kbd>Esc</Kbd> cancela.
              </li>
              <li>
                Abajo aparece un aviso con cómo quedó. Si te equivocaste, tocá <Ui>Deshacer</Ui>.
              </li>
            </Steps>
            <P>
              El signo <Ui>∞</Ui> quiere decir que ese producto no controla stock. Si le escribís un número, empieza a controlarlo desde ahí.
            </P>
          </div>
          <Shot
            name="stock-deshacer"
            alt="Aviso Stock de Lavanda en flor: sumaste 1 kg, queda en 1,3 kg, con el botón Deshacer"
            caption="El aviso después de guardar, con Deshacer."
            maxWidth={388}
          />
        </ShotRow>
        <ShotRow>
          <Shot
            name="stock-lista-celular"
            alt="Tarjeta de Lavanda en flor en el celular con una franja abierta debajo: el campo con +1 kg, los botones + Sumar y Guardar, la ayuda y Cancelar"
            caption="En el celular se abre una franja debajo del producto."
            maxWidth={300}
          />
          <div className="flex flex-col gap-3">
            <P>En el celular:</P>
            <Steps>
              <li>Tocá la cantidad del producto. Se abre una franja debajo.</li>
              <li>
                Escribí lo que hay, o tocá <Ui>+ Sumar</Ui> y escribí lo que llegó.
              </li>
              <li>
                Tocá <Ui>Guardar</Ui>. <Ui>Cancelar</Ui> la cierra sin cambios.
              </li>
            </Steps>
          </div>
        </ShotRow>

        <ShotRow>
          <div className="flex flex-col gap-3">
            <Sub>Con motivo y movimientos (administración)</Sub>
            <P>Si querés anotar de dónde vino la mercadería o ver la historia del producto, usá la ventana de stock:</P>
            <Steps>
              <li>
                En Productos, abrí el menú <Ui>…</Ui> del producto y tocá <Ui>Cargar o ajustar stock</Ui>.
              </li>
              <li>
                Elegí <Ui>Ingreso de mercadería</Ui> (suma a lo que hay) o <Ui>Ajustar al conteo</Ui> (queda en lo que contaste).
              </li>
              <li>Escribí la cantidad: kilos con coma (por ejemplo 2,5) o unidades enteras. El motivo es opcional.</li>
              <li>
                Abajo ves cómo queda. Tocá <Ui>Cargar ingreso</Ui> o <Ui>Guardar conteo</Ui>.
              </li>
            </Steps>
          </div>
          <Shot
            name="stock-ingreso"
            alt="Ventana Stock de Lavanda en flor: Ingreso de mercadería elegido, cantidad 1 kg, motivo Compra a Hierbas del Valle, cómo queda y los últimos movimientos"
            caption="Ingreso de mercadería con los últimos movimientos."
            maxWidth={460}
          />
        </ShotRow>
        <Sub>Aviso de stock bajo y movimientos</Sub>
        <Bullets>
          <li>
            Cuando el stock llega al número de <Ui>Avisar cuando queden</Ui>, el producto muestra <Ui>Stock bajo</Ui> en ámbar. En 0 o menos muestra <Ui>Sin stock</Ui> en rojo. El aviso también sale en la campana y en Inicio.
          </li>
          <li>
            En Productos, marcá <Ui>Stock bajo</Ui> para ver solo lo que hay que reponer.
          </li>
          <li>
            En la ventana de stock, <Ui>Últimos movimientos</Ui> muestra cada venta, anulación, ingreso y ajuste con cuánto quedó. Los cambios hechos desde la lista también aparecen ahí.
          </li>
        </Bullets>
        <Note>una venta nunca se frena por falta de stock: si vendés más de lo cargado, el stock queda negativo. Después corregilo escribiendo lo que hay.</Note>
      </GuideSection>

      <GuideSection id="calculadora" title="Calculadora" intro="Para saber a cuánto vender algo a partir de su costo, sin guardarlo como producto.">
        <Shot
          name="calculadora"
          alt="Calculadora con Granola artesanal: costo por kilo 6.100, sin descuento, IVA 10,5 por ciento, flete y ganancia; a la derecha el precio de venta por kilo y por presentación"
          caption="La calculadora con un producto cargado."
        />
        <Steps>
          <li>
            Elegí <Ui>Sueltos</Ui> o <Ui>Paquetes</Ui>.
          </li>
          <li>Buscá un producto guardado o escribí un nombre nuevo, y cargá el costo.</li>
          <li>Elegí el descuento, el IVA, el flete y la ganancia. El precio aparece solo, por kilo (o unidad) y por cada presentación. Si el porcentaje que necesitás no está en la lista, tocá <Ui>Otro %</Ui> y escribilo. Abajo podés escribir otra cantidad en gramos.</li>
          <li>
            Usá <Ui>Guardar cálculo</Ui> (queda en el historial), <Ui>Copiar precio</Ui>, <Ui>Imprimir</Ui> o <Ui>Nuevo cálculo</Ui>. <Ui>Cómo se calculó</Ui> muestra la cuenta paso a paso.
          </li>
        </Steps>
        <Note>
          si cambiás las condiciones de un producto guardado, la calculadora te ofrece <Ui>Actualizar producto</Ui>. Con un nombre nuevo te ofrece <Ui>Agregar a productos</Ui>.
        </Note>
        <Sub>Calculadora en el celular</Sub>
        <P> el botón <Ui>Link para el celular</Ui> (o <Ui>Configuración general</Ui>, en administración) comparte un link que abre solo la
          calculadora, sin menú. Pide el PIN de mostrador y no guarda nada: sirve para consultar precios. En el celular se puede dejar como ícono con <Ui>Agregar a pantalla de inicio</Ui>.
        </P>
      </GuideSection>
    </>
  )
}

/** Estadísticas, administración y preguntas frecuentes. */
export function OwnerSections() {
  return (
    <>
      <GuideSection id="estadisticas" title="Estadísticas" intro="Solo administración. Cuánto se vendió y cuánto se ganó, en hora de Argentina. Las ventas anuladas no cuentan.">
        <Shot
          name="estadisticas"
          alt="Estadísticas de este mes: lo vendido, la ganancia con el margen, la cantidad de ventas, el ticket promedio, el gráfico de ventas por día y los medios de pago"
          caption="Estadísticas del mes."
        />
        <Bullets>
          <li>
            <Ui>Período</Ui>: Hoy, Ayer, Esta semana, Este mes, Mes anterior o Personalizado (con fechas desde y hasta).
          </li>
          <li>
            Tarjetas: <Ui>Vendido</Ui>, <Ui>Ganancia</Ui> (con el margen), <Ui>Ventas</Ui> y <Ui>Ticket promedio</Ui>, comparadas con el período anterior.
          </li>
          <li>
            <Ui>Ventas por día</Ui>: tocá o pasá por una barra para ver ese día. <Ui>Ver los datos en una tabla</Ui> los muestra en números.
          </li>
          <li>
            <Ui>Medios de pago</Ui>: cuánto entró en efectivo, transferencia y tarjeta.
          </li>
          <li>
            <Ui>Productos más vendidos</Ui>, ordenados por lo vendido en pesos, con la cantidad y la ganancia.
          </li>
          <li>
            <Ui>Cierres de caja</Ui>: tocá uno para ver el resumen, sus ventas e <Ui>Imprimir cierre</Ui>.
          </li>
        </Bullets>
        <Shot
          name="estadisticas-productos"
          alt="Tabla Productos más vendidos con el puesto, el producto, la cantidad, lo vendido y la ganancia"
          caption="Los productos más vendidos del período."
        />
      </GuideSection>

      <GuideSection id="administracion" title="Administración" intro="Lo que configura la dueña. Todo pide el PIN de administración.">
        <ShotRow>
          <Bullets>
            <li>
              <Ui>Proveedores</Ui>: a quién le comprás. Con <Ui>Actualizar costos por lista</Ui> aplicás un aumento (por ejemplo 8) o una baja (por ejemplo -5) a todos sus productos. Antes de aplicar ves cómo quedan. Dejá marcado <Ui>Actualizar también los precios de venta</Ui> para que los precios cambien juntos.
            </li>
            <li>
              <Ui>Tipos de productos</Ui>: grupos que se venden igual, por peso o por unidad.
            </li>
            <li>
              <Ui>Ganancias</Ui>, <Ui>Descuentos</Ui>, <Ui>Impuestos e IVA</Ui> y <Ui>Fletes</Ui>: los porcentajes que se eligen en la calculadora y en cada producto. Si cambiás uno, los productos que lo usan quedan desactualizados.
            </li>
            <li>
              <Ui>Presentaciones</Ui>: los tamaños en que vendés (100 g, 250 g, un pack).
            </li>
            <li>
              <Ui>Configuración general</Ui>: el nombre del comercio, los datos del comprobante, los decimales, el redondeo comercial, el cambio de PIN y la copia de seguridad.
            </li>
          </Bullets>
          <Shot
            name="proveedores-aumento"
            alt="Ventana Actualizar costos por lista con el proveedor Aromas de la Montaña, aumento del 8 por ciento y la vista previa del costo y el precio nuevos"
            caption="Aumento de costos de un proveedor, con la vista previa."
            maxWidth={560}
          />
        </ShotRow>

        <Sub id="datos-comprobante">Datos del comprobante</Sub>
        <ShotRow>
          <div className="flex flex-col gap-3">
            <Steps>
              <li>
                En <Ui>Configuración general</Ui>, buscá la tarjeta <Ui>Datos del comprobante</Ui>.
              </li>
              <li>
                Completá lo que quieras que salga: <Ui>Dirección</Ui>, <Ui>Teléfono o WhatsApp</Ui>, <Ui>CUIT</Ui> y <Ui>Mensaje al pie</Ui> (por ejemplo, ¡Gracias por tu compra!). Todos son opcionales.
              </li>
              <li>
                Abajo aparece <Ui>Tenés cambios sin guardar</Ui>: tocá <Ui>Guardar cambios</Ui>.
              </li>
            </Steps>
            <P>Desde ahí, cada comprobante (el de la venta y el que se vuelve a imprimir) sale con esos datos debajo del nombre del comercio.</P>
          </div>
          <Shot
            name="datos-comprobante"
            alt="Tarjeta Datos del comprobante con Dirección Av. Siempreviva 742, un teléfono de ejemplo, un CUIT de ejemplo y el mensaje al pie Gracias por tu compra"
            caption="Los datos que salen en el comprobante (valores de ejemplo)."
            maxWidth={560}
          />
        </ShotRow>

        <Sub id="cambiar-pin">Cambiar un PIN</Sub>
        <ShotRow>
          <Shot
            name="configuracion-pin"
            alt="Tarjeta Acceso con PIN con los campos PIN nuevo y Repetí el PIN para el mostrador y para la administración"
            caption="Cambio de PIN en Configuración general."
            maxWidth={560}
          />
          <div className="flex flex-col gap-3">
            <Steps>
              <li>Escribí el PIN nuevo (de 4 a 8 números) y repetilo.</li>
              <li>
                Tocá <Ui>Cambiar PIN de mostrador</Ui> o <Ui>Cambiar PIN de administración</Ui>.
              </li>
            </Steps>
            <P>Si cambiás el de mostrador, los demás dispositivos tienen que volver a entrar. Si cambiás el de administración, los demás salen del modo administración. Los dos PIN tienen que ser distintos.</P>
          </div>
        </ShotRow>

        <Sub id="copia">Copia de seguridad</Sub>
        <Shot
          name="copia-seguridad"
          alt="Tarjeta Copia de seguridad con Exportar, que descarga un archivo con catálogo, fotos, ventas, cajas, stock, historial y configuración, y Restaurar, con el botón Elegir archivo"
          caption="La copia de seguridad en Configuración general."
          maxWidth={560}
        />
        <ShotRow>
          <div className="flex flex-col gap-3">
            <P>
              <Ui>Descargar copia</Ui> guarda todo en un archivo: catálogo, fotos, ventas, cajas, stock, historial y configuración. Los PIN no se guardan en la copia.
            </P>
            <Note>bajá una copia cada tanto y guardala fuera de la compu (un pendrive o tu correo).</Note>
          </div>
          <div className="flex flex-col gap-3">
            <P>Para recuperar los datos:</P>
            <Steps>
              <li>
                Tocá <Ui>Elegir archivo</Ui> y elegí la copia.
              </li>
              <li>Revisá lo que trae: la app muestra cuántos productos, ventas y demás tiene.</li>
              <li>
                Tocá <Ui>Restaurar esta copia</Ui>.
              </li>
            </Steps>
          </div>
        </ShotRow>
        <Note tone="ojo">
          restaurar reemplaza <strong>todos</strong> los datos en <strong>todos</strong> los dispositivos por los de la copia. O se restaura todo, o no cambia nada. Los PIN siguen siendo los mismos. Antes de restaurar, descargá una copia de lo actual. Las copias viejas, que solo tienen el catálogo, también se pueden restaurar: en ese caso las ventas y las cajas no se tocan.
        </Note>
      </GuideSection>

      <GuideSection id="preguntas" title="Si algo falla" intro="Las dudas más comunes y qué hacer.">
        <Faq question="Dice que la caja está cerrada">
          <P>
            Para vender hace falta una caja abierta. Abrila desde Vender o Caja con el fondo inicial (mirá <a href="#abrir-caja" className="font-medium underline">Abrir la caja</a>). Si estabas vendiendo y aparece el aviso, alguien la cerró desde otro dispositivo: abrí una nueva y volvé a cobrar. El ticket no se pierde.
          </P>
        </Faq>
        <Faq question="La campana dice que la caja sigue abierta desde otro día">
          <P>Ayer (o antes) no se cerró la caja. Andá a Caja, contá el efectivo y cerrala con el arqueo. Después abrí una nueva para vender hoy.</P>
        </Faq>
        <Faq question="Me pide el PIN de administración">
          <P>Lo que intentaste hacer es de administración (por ejemplo anular una venta, cambiar el stock o borrar un producto), o el modo administración se cerró después de 30 minutos sin uso. Escribí el PIN de administración o tocá la cruz para cancelar. Si no lo tenés, pedile a la dueña que lo haga ella.</P>
        </Faq>
        <Faq question="Se cortó internet mientras cobraba">
          <P>
            Aparece un aviso rojo y abajo <Ui>Podés reintentar: la venta no se duplica.</Ui>
          </P>
          <Steps>
            <li>Esperá a que vuelva internet.</li>
            <li>
              Tocá otra vez <Ui>Confirmar cobro</Ui> <strong>sin cambiar el ticket</strong>. Si la venta ya se había guardado, la app la reconoce y no la cobra dos veces.
            </li>
            <li>
              Si la app te avisa <Ui>La venta N.º … sí se guardó</Ui>, no la cobres de nuevo: tocá <Ui>Vaciar ticket</Ui>.
            </li>
          </Steps>
          <Note tone="ojo">
            si agregás o sacás productos o cambiás el descuento antes de reintentar, la app primero se fija si la venta anterior llegó. Si no está segura, antes de cobrar fijate en Caja si la venta ya aparece.
          </Note>
        </Faq>
        <Faq question="Me equivoqué en una venta">
          <P>
            Las ventas no se editan. Pedile a la dueña (o entrá a administración) que la anule desde Caja, con el motivo, y hacé la venta de nuevo bien. El stock vuelve solo. Mirá <a href="#anular" className="font-medium underline">Anular una venta</a>.
          </P>
        </Faq>
        <Faq question="Cargué mal un ingreso o un retiro de efectivo">
          <P>
            Con el PIN de administración, anulalo desde Movimientos de efectivo en Caja y cargalo de nuevo bien. Mirá <a href="#caja-anular-movimiento" className="font-medium underline">Anular un movimiento</a>.
          </P>
        </Faq>
        <Faq question="Necesito el comprobante de una venta que ya pasó">
          <P>
            En Caja, tocá la venta y después <Ui>Ver e imprimir comprobante</Ui>. Mirá <a href="#reimprimir" className="font-medium underline">Volver a imprimir un comprobante</a>.
          </P>
        </Faq>
        <Faq question="Cambié el stock y me equivoqué">
          <P>
            Justo después de guardar, tocá <Ui>Deshacer</Ui> en el aviso de abajo. Si ya se fue, tocá la cantidad otra vez y escribí lo que hay de verdad.
          </P>
        </Faq>
        <Faq question="La foto no sube">
          <Bullets>
            <li>Tiene que ser una imagen JPG, PNG o WebP. Algunas fotos HEIC del iPhone no abren: probá sacarla de nuevo o pasarla a JPG.</li>
            <li>No puede pesar más de 15 MB.</li>
            <li>Hace falta conexión a internet. Si falla, esperá un momento y probá otra vez.</li>
          </Bullets>
        </Faq>
        <Faq question="Olvidé el PIN">
          <Bullets>
            <li>PIN de mostrador: la dueña te lo dice, o pone uno nuevo en Configuración general con el PIN de administración.</li>
            <li>PIN de administración: no se puede recuperar desde la app. Pedíselo a soporte desde el signo de pregunta de arriba.</li>
            <li>Si probaste muchas veces y dice que esperes, esperá los minutos que indica antes de probar de nuevo.</li>
          </Bullets>
        </Faq>
        <Faq question="Un producto no aparece en Vender o no lo puedo tocar">
          <P>
            Si no aparece, puede estar desactivado: activalo desde el menú … en Productos. Si aparece pero dice <Ui>sin precio</Ui>, abrilo en Productos y actualizale el precio.
          </P>
        </Faq>
        <Faq question="Dice que no se pudieron cargar los datos">
          <P>
            Es un problema de conexión. Revisá internet y tocá <Ui>Reintentar</Ui>.
          </P>
        </Faq>
      </GuideSection>
    </>
  )
}
