# DESIGN.md — HerboGestión

**Dirección:** "Mostrador sobrio". Herramienta de trabajo para el mostrador de una herboristería:
densa pero respirada, sin decoración. Referencias: Linear, Stripe Dashboard, shadcn/ui.
El único momento de color fuerte es la tarjeta del precio de venta (verde oscuro).

## Paleta (roles)
| Rol | Valor |
|---|---|
| Marca / acción principal | `#166534` |
| Marca oscura / tarjeta de precio | `#14532D` |
| Hover / interacción | `#15803D` |
| Verde suave (selección, badges) | `#DCFCE7` |
| Fondo general | `#F8FAFC` |
| Superficies | `#FFFFFF` |
| Texto principal | `#0F172A` |
| Texto secundario | `#64748B` |
| Bordes | `#E2E8F0` |
| Error | `#DC2626` |

## Tipografía
Geist Variable (local, sin CDN), una sola familia. Números siempre `tabular-nums`.
Escala: 12 / 13 / 14 (base) / 16 / 20 / 24 / 36–44 (precio principal).

## Espaciado y forma
Múltiplos de 4/8 px. Sidebar 240 px (colapsado 68 px), header 64 px.
Radio: tarjetas 12 px, controles 8 px. Sombras: solo `0 1px 2px rgb(15 23 42 / .04)`.

## Movimiento
Transiciones de 150–200 ms en color/opacidad/transform (sidebar, modales, hover).
Sin animaciones de entrada decorativas. Respeta `prefers-reduced-motion`.

## Decisiones justificadas
- Iconos Lucide, trazo 1.75, siempre acompañados de texto salvo en el sidebar colapsado (con tooltip).
- Se usan `<select>` nativos estilizados: en celular abren el selector del sistema, más cómodo en mostrador.
