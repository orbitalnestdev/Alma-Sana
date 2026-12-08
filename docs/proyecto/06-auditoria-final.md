# Auditoría final: punto de venta, panel y celular

Fecha: 8 de diciembre de 2026 · Rama `dev`

## Veredicto

**Lista para mostrar.** El recorrido completo (PIN, abrir caja, vender, cobro mixto, comprobante, stock, cierre de caja, estadísticas, administración, ayuda) funciona en celular, tablet y escritorio con la versión de producción, sin errores de consola ni problemas de accesibilidad.

## Qué se sumó en esta etapa

| Área | Cambio |
|---|---|
| Marca | Colores medidos del logo en Canva (lavanda `#7978c2`, crema `#f4ecb8`). Las superficies oscuras pasan a una lavanda profunda de la misma tinta. Menú lateral claro. |
| Panel | Barra superior con buscador (Ctrl K), avisos (stock, precios, caja abierta de otro día), ayuda y chip de modo. El menú lateral queda solo con la navegación. |
| Celular | Barra inferior (Vender, Caja, Calculadora, Productos, Más), diálogos como hojas desde abajo, blancos de toque de 44 px y campos de 16 px (sin zoom de iOS). |
| Productos | Stock editable desde la lista: un toque, "10" fija y "+10" suma, Tab al siguiente, Deshacer. ∞ para los que no controlan stock. |
| Vender | Reimprimir comprobante, aviso de venta ya guardada si se corta la conexión, precio redondeado en la tarjeta, una sola forma de abrir la caja. |
| Caja | Anular movimientos de efectivo (administración, con motivo). |
| Soporte | Formulario que arma el mensaje para WhatsApp (variable `SOPORTE_WHATSAPP`) y guía de uso con capturas en `/ayuda`. |
| Respaldo | Copia completa armada por el servidor (catálogo, fotos, ventas, cajas, stock, historial, configuración), restauración todo-o-nada. |
| Acceso | Recuperar un PIN olvidado con `PIN_ADMIN_RESTABLECER` / `PIN_MOSTRADOR_RESTABLECER` (cierra todas las sesiones). |
| Comprobante | Dirección, teléfono, CUIT y mensaje al pie desde Configuración. |

## Verificación

- `npx tsc -b`: sin errores. `npm run lint`: sin errores nuevos.
- `npx vitest run`: 9 archivos, 108 pruebas. Incluyen copia y restauración completas, recuperación de PIN, venta por id, anulación de movimientos, movimientos de stock y estado de sesión.
- Navegador con la versión compilada de producción: 10 pantallas a 375 y 1280 px con axe en cero, sin desborde horizontal ni errores de consola. Recorrido de venta con comprobante y permisos de administración.
- Auditoría táctil en iPhone 13 simulado (390×844), 375×812, tablet 820×1180 y escritorio 1280×800, con antes y después.
- Seguridad: las rutas nuevas sensibles piden administración (copia, restaurar, anular, estadísticas, stock). Las consultas son parametrizadas (`sql.identifier` solo con nombres fijos). La restauración valida el formato y corre en una transacción. semgrep (TypeScript, Node, secretos, OWASP Top 10): 0 hallazgos. `npm audit --omit=dev`: 0 vulnerabilidades.

## Pendiente

- **Probar en un teléfono real**: el comportamiento del teclado de iOS no se puede simular.
- **Producción**: la copia completa se descarga a mano. En producción conviene sumar respaldos automáticos de la base desde Dokploy.
- **Mejoras posibles**: cerrar las hojas deslizando hacia abajo y un ícono propio para cada acceso directo de la app instalada.
