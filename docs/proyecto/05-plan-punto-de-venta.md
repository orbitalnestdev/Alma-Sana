# 05 · Punto de venta, stock, caja, estadísticas e imágenes

Pedido (2026-12-08): revisar los colores del panel, sumar punto de venta con stock, cierres de caja con ganancia del día, la semana y el mes, pagos mixtos (efectivo, transferencia, tarjeta), fotos de productos que carguen rápido en la calculadora y "Kaptativa" en el pie. La vendedora tiene que vender rápido y de forma intuitiva. El comprobante es **interno** (sin factura ARCA).

## Decisiones (de quien construye; Eliana puede corregirlas)

- **Colores:** menú lateral en `noche` (#2E2D5C) con texto crema y el ítem activo en dorado. Así la marca se ve en todas las pantallas. El contenido sigue sobre `canvas`.
- **Pie:** "Alma Sana · Gestión de precios — Desarrollado por Kaptativa" (https://kaptativa.com) al final del contenido y en el menú.
- **Imágenes en Postgres** (`bytea`): `full` de 800 px webp y `thumb` de 160 px webp, procesadas con sharp en el servidor. Re-codificar con sharp valida que el archivo sea de verdad una imagen. Se sirven con caché inmutable (cada subida tiene id nuevo). Entran en los respaldos de la base sin configurar un volumen.
- **Stock por producto:** `stock` y `stockMin` decimales y opcionales. `null` quiere decir que no controla stock. Los sueltos se cuentan en **kg**; los paquetes, en **unidades**. Una venta **nunca se bloquea** por falta de stock: sale con aviso y el stock queda negativo. Solo administración carga ingresos o ajustes. Cada cambio queda en `movimientos_stock`.
- **El guardado de producto no pisa el stock:** el stock solo cambia con ventas, anulaciones y movimientos de stock.
- **Ventas del lado del servidor, en una transacción:**
  - El precio unitario sale del precio guardado del producto, con el redondeo comercial de la configuración si está activo.
  - El costo unitario es el costo acumulado del motor (con descuento, IVA y flete). La ganancia es el subtotal menos el costo.
  - La suma de los pagos tiene que igualar el total. En efectivo se registran lo recibido y el vuelto.
  - El id de la venta lo genera el cliente, así un reintento no duplica la venta.
- **Caja:** una sola abierta a la vez. Se abre con un fondo inicial y admite ingresos y egresos con motivo (por ejemplo, el pago a un proveedor). Al cerrar se compara el efectivo esperado con el contado. Abren y cierran tanto el mostrador como administración. Para vender hace falta la caja abierta.
- **Ganancia y costos solo en modo administración.** El mostrador ve lo cobrado por medio de pago.
- **Anular ventas** requiere administración: devuelve el stock y la venta deja de contar en las estadísticas.
- **Estadísticas (administración):** día, semana, mes o rango, en hora de Argentina. Muestran total, ganancia, cantidad de ventas, ticket promedio, el desglose por medio de pago, la evolución por día, los productos más vendidos y los cierres de caja.
- **Comprobante interno numerado**, imprimible en ticketera de 58/80 mm o en A4, con los datos del local de la configuración.
- **Modo local** (`VITE_LOCAL_DATA`): el punto de venta, la caja y las estadísticas necesitan el servidor y muestran un aviso.

## API nueva (`/api`)

| Método y ruta | Quién | Qué hace |
|---|---|---|
| `GET /pos/caja` | sesión | Caja abierta con su resumen (o null). La ganancia, solo para admin |
| `POST /pos/caja/abrir` `{openingCash}` | sesión | Abre la caja |
| `POST /pos/caja/movimiento` `{kind:'in'\|'out', amount, reason}` | sesión | Registra un ingreso o egreso de efectivo |
| `POST /pos/caja/cerrar` `{countedCash, note}` | sesión | Cierra la caja con el arqueo |
| `GET /pos/cajas?desde&hasta` | admin | Cierres anteriores |
| `POST /pos/ventas` `SaleInput` | sesión | Registra una venta (idempotente por id) |
| `GET /pos/ventas?desde&hasta&cajaId` | sesión | Ventas. Sin costo ni ganancia para el mostrador |
| `POST /pos/ventas/:id/anular` `{reason}` | admin | Anula la venta y devuelve el stock |
| `GET /pos/estadisticas?desde&hasta` | admin | Resumen, serie por día, medios de pago y productos más vendidos |
| `POST /pos/stock/:productId` `{kind:'in'\|'adjust', quantity, reason}` | admin | Ingreso o ajuste (el ajuste fija el valor) |
| `GET /pos/stock/:productId` | sesión | Últimos movimientos |
| `POST /imagenes` `{data: base64}` | sesión | Sube una imagen y devuelve `{id}` |
| `GET /imagenes/:id/:tamano` | sesión | `thumb` o `full`, webp |

Los tipos compartidos están en `src/types/pos.ts` y el cliente en `src/api/pos.ts`.

## Pantallas

1. **Vender (`/vender`)**, la pantalla principal de la vendedora:
   - **Escritorio:** a la izquierda, el buscador (con foco al entrar; el lector de códigos que escribe el SKU exacto agrega el producto) y una grilla de productos con foto, precio y stock. A la derecha, el ticket: líneas con cantidad, el total grande y el botón Cobrar.
   - **Sueltos:** se cargan por gramos, con botones de 100, 250, 500 y 1000 g y la opción de escribir otra cantidad. **Paquetes:** con botones de menos y más.
   - **Cobrar:** se elige uno o varios medios de pago. En efectivo hay botones rápidos de monto y se calcula el vuelto. Al confirmar sale el comprobante, con las opciones de imprimirlo o empezar una venta nueva.
   - **Celular:** la grilla ocupa la pantalla y abajo queda una barra fija con el ticket ("3 productos · $12.300", Cobrar).
2. **Caja (`/caja`):** abrir, ver lo cobrado por medio de pago, registrar ingresos y egresos, ver las ventas de la caja (y anularlas en modo administración) y cerrar con el arqueo.
3. **Estadísticas (`/admin/estadisticas`):** selector de período, tarjetas, gráfico por día, medios de pago, productos más vendidos y cierres de caja.
4. **Productos:**
   - Foto en el formulario (subir, cambiar o quitar).
   - Stock y stock mínimo en el formulario, con una columna de stock y el filtro "Stock bajo".
   - Acción "Cargar stock o ajustar" (administración) con los últimos movimientos.
   - Miniatura en la tabla, en el buscador de la calculadora y en la venta.

## Orden

1. Base: tipos, esquema y migración, API con pruebas, cliente. **Colores y pie.**
2. En paralelo: Vender, Caja y Estadísticas, Productos (foto y stock).
3. Integración, recorrido en el navegador en 375 y 1280 px, supervisión, documentación y commits.
