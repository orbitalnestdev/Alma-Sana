# DESIGN.md — Alma Sana · Gestión de precios

**Dirección:** "Mostrador sereno". Herramienta de trabajo para el mostrador de Alma Sana Holística:
densa pero respirada, sin decoración. Toma la identidad de la marca (lavanda + crema del logo, medidos del Canva)
y la aplica con sobriedad: el color fuerte aparece solo en la acción principal y en la tarjeta del precio.

Fuente de la marca: diseños "AlmaSana" y "logo" en Canva (cuenta de Eliana). Colores medidos sobre el logo.

## Marca
| Nombre | Valor | Uso |
|---|---|---|
| Lavanda (logo) | `#7978C2` | Íconos, bordes de selección, foco. **Nunca** fondo de texto blanco (3,98:1, no pasa AA) |
| Crema de marca (`dorado`) | `#F4ECB8` | Letras del logo. Precio y montos grandes sobre lavanda profunda (6,5:1) |
| Crema claro | `#FAF6DC` | Hover sobre crema |
| Lavanda profunda (`noche`) | `#4B4A91` | Tarjeta de precio, cobro, resumen de caja, barra del ticket en celular, pantalla de PIN. Es la misma tinta que el lavanda del logo, más oscura para que el texto se lea |
| Lavanda profunda alta | `#5F5EAD` | Hover y superficies sobre lavanda profunda |
| Lavanda claro | `#E4E3F6` | Texto secundario sobre lavanda profunda (6,2:1) |
| Lavanda medio | `#CFCEF0` | Etiquetas chicas sobre lavanda profunda |

## Roles (tokens de Tailwind en `src/index.css`)
| Token | Valor | Uso |
|---|---|---|
| `brand` | `#5F5EAD` | Acción principal (texto blanco 5,7:1) |
| `brand-hover` | `#55549F` | Hover |
| `brand-dark` | `#4B4A91` | Activo; texto sobre `brand-soft` (6,7:1) |
| `brand-soft` | `#EEEDF8` | Selección, badges, ítem activo del menú |
| `canvas` | `#FBFAF6` | Fondo general (blanco cálido) |
| `surface` | `#FFFFFF` | Tarjetas, tablas, modales |
| `ink` | `#1F1E33` | Texto principal |
| `muted` | `#6B6880` | Texto secundario (5,1:1) |
| `line` | `#E7E5EE` | Bordes |
| `danger` | `#C62828` | Error |

Los grises `slate-*` de Tailwind están redefinidos con tinte lavanda: se pueden usar libremente.
Nada de verdes (`green-*`) ni azules fríos (`sky-*`) nuevos: los avisos usan `amber-*` y los errores `red-*`.

## Panel
- Menú lateral **claro** (blanco con borde): íconos en `lavanda`, texto `slate-700`; el activo en `brand-dark` sobre `brand-soft` con una barra lavanda a la izquierda. Isotipo blanco sobre una tarjeta `lavanda`, como el logo. "Administración" se pliega para que el menú entre sin barra de desplazamiento. Nada de fondos oscuros en el menú (pedido de la clienta).
- Secciones del menú: **Mostrador** (Vender, Caja, Calculadora), **Gestión** e **Administración** (con candado sin PIN de admin).
- La acción principal de la barra superior es **Vender**.
- Pie: "Desarrollado por Kaptativa" (https://kaptativa.com) al final del contenido y en el menú. La pantalla de venta no lleva pie y usa todo el ancho.

## Logo
- `public/marca/logo-alma-sana.png` (lavanda, fondo transparente) y `logo-alma-sana-dorado.png` (para fondo noche).
- `public/marca/isotipo.png` / `isotipo-dorado.png` / `isotipo-blanco.png`: cristal sobre la mano, para el menú y espacios chicos.
- Favicon e íconos de app: isotipo dorado sobre `brand`.

## Tipografía
Geist Variable (local, sin CDN), una sola familia. Números siempre `tnum` (tabular).
Escala: 12 / 13 / 13.5 / 14 (base) / 15 / 16 / 20 / 22 (título de página) / 38–44 (precio principal).

## Espaciado y forma
Múltiplos de 4/8 px. Sidebar 240 px (colapsado 68 px), header 64 px.
Radio: tarjetas 12 px (`rounded-xl`), controles 8 px (`rounded-lg`). Sombras: solo `shadow-xs` y `shadow-pop` (modales).

## Movimiento
150–200 ms en color, opacidad y transform. Sin animaciones de entrada decorativas. Respeta `prefers-reduced-motion`.

## Componentes (usar siempre los existentes)
`src/components/ui/primitives.tsx`: Button, Input, Select, SearchInput, Field, Switch, Checkbox, Badge, StatusBadge,
Card, CardHeader, Tooltip, InfoTip, PageHeader, EmptyState, Kbd.
`dialog.tsx`: Dialog, useConfirm. `choice.tsx`: ChoiceGroup. `table.tsx`: Table, Th, Td, Tr.

## Decisiones
- Iconos Lucide, trazo 1.75, siempre con texto salvo en el sidebar colapsado (con tooltip).
- `<select>` nativos estilizados: en el celular abren el selector del sistema, más cómodo en el mostrador.
- Textos en castellano rioplatense, sin tecnicismos ("Guardá", "Elegí").
- Todo se prueba en 375 px además de escritorio. Tablas: en celular pasan a lista de tarjetas.

## Celular y táctil

- **Blancos de toque de 44 px y letra de 16 px en los campos** en pantallas táctiles (`max-lg:` y `pointer-coarse:`), para que iOS no haga zoom. El escritorio con mouse conserva su densidad.
- **Barra inferior** (`MobileTabBar`) con Vender, Caja, Calculadora, Productos y Más (abre el menú). No aparece en Vender, que tiene su propia barra con el total y Cobrar, y se oculta mientras se escribe en un campo.
- **Diálogos como hojas inferiores** debajo de 640 px: suben desde abajo, al alcance del pulgar, y respetan la barra de gestos (`env(safe-area-inset-bottom)`). Desde 640 px van centrados.
- **Barra superior:** buscador (Ctrl K o "/"; en el celular, una lupa a pantalla completa), avisos, ayuda y chip de modo. En Vender no hay buscador global: manda el de la venta.
- `touch-action: manipulation`, sin resaltado gris al tocar y estados `active:` en todo lo tocable (Tailwind 4 solo aplica `hover:` con mouse).
- Las animaciones respetan `prefers-reduced-motion`.
