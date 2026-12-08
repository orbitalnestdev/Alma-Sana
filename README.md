# Alma Sana · Gestión del local

Punto de venta y gestión para el mostrador de Alma Sana Holística, una herboristería: vende y cobra, lleva la caja con su arqueo y el stock, calcula a cuánto vender cada producto a partir de su costo y mantiene al día el catálogo, los proveedores y las estadísticas.

![CI](https://github.com/orbitalnestdev/Alma-Sana/actions/workflows/calidad.yml/badge.svg)
![Node 22](https://img.shields.io/badge/node-22-5F5EAD)
![React 19](https://img.shields.io/badge/react-19-5F5EAD)
![Hono](https://img.shields.io/badge/api-Hono-5F5EAD)
![Postgres](https://img.shields.io/badge/base-Postgres-5F5EAD)

![Punto de venta en escritorio: productos con foto, precio y stock, y el ticket con el total y el botón Cobrar](docs/capturas/vender-escritorio.png)

<p align="center">
  <img src="docs/capturas/vender-celular.png" alt="Punto de venta en el celular, con la barra del total y Cobrar" width="240" />
  <img src="docs/capturas/caja-celular.png" alt="Caja en el celular, con la barra de navegación inferior" width="240" />
  <img src="docs/capturas/productos-celular.png" alt="Stock editado desde la lista de productos en el celular" width="240" />
</p>

## Qué hace

- **Punto de venta:** buscador con lector de códigos de barras, sueltos por gramos y paquetes por unidad, descuento y nota, cobro en efectivo con vuelto, transferencia, tarjeta o pago dividido, y comprobante interno numerado para la ticketera (58/80 mm) o A4, que se puede volver a imprimir desde la caja. Si se corta la conexión al cobrar, la venta no se duplica y la app avisa si ya había quedado guardada.
- **Caja y arqueo:** apertura con fondo inicial, ingresos y retiros con motivo, anulación de movimientos mal cargados (administración), cierre con el efectivo contado, la diferencia y el resumen para imprimir.
- **Stock:** se descuenta con cada venta y vuelve al anular. Se corrige desde la misma lista de productos (`10` fija, `+10` suma, con Deshacer) o con ingresos y ajustes con motivo, y avisa cuando un producto llega al mínimo.
- **Estadísticas:** vendido, ganancia y margen por período, ventas por día, medios de pago, productos más vendidos y los cierres de caja anteriores.
- **Precio de venta en un paso:** se carga el costo y se elige el descuento, el IVA, el flete y la ganancia, sin redondear valores intermedios. El precio sale junto con el de cada presentación (100 g, 250 g, 1 kg…). El catálogo avisa qué precios quedaron desactualizados y los actualiza uno por uno o todos juntos.
- **Proveedores:** CUIT validado, teléfono con enlace a WhatsApp y actualización de costos por lista, con vista previa de cómo quedan los costos y los precios.
- **Fotos de productos:** se suben desde el formulario o la lista (en el celular, con la cámara) y el servidor las guarda en dos tamaños webp.
- **Buscador y avisos:** buscador general (`Ctrl K` o `/`) con productos, precio y stock, pantallas y acciones; campana con stock bajo, precios desactualizados, productos para revisar y caja abierta desde otro día.
- **Acceso con PIN:** un PIN para el mostrador y otro para administración. El modo administración se cierra solo a los 30 minutos sin uso.
- **Soporte por WhatsApp:** el botón de ayuda arma el mensaje con la pantalla en la que estaba la usuaria y lo abre en WhatsApp.
- **Guía de uso con capturas:** dentro de la app (`/ayuda`) y en [docs/GUIA-DE-USO.md](docs/GUIA-DE-USO.md).
- **Copia de seguridad completa:** un archivo con catálogo, fotos, ventas, cajas, stock, historial y configuración (sin PINs). Restaurar reemplaza todo o no cambia nada, y acepta las copias viejas que solo tenían el catálogo.
- **Pensada para el mostrador:** la tablet y la compu ven los mismos datos. En el celular hay barra de navegación inferior, ventanas que suben desde abajo y blancos de toque de 44 px. Se puede instalar como app desde el navegador.

![Caja con lo cobrado, el efectivo que debería haber y las ventas del día](docs/capturas/caja-escritorio.png)

![Productos con foto, precio guardado, estado del precio y stock](docs/capturas/productos-escritorio.png)

![Calculadora con el precio de venta por kilo y por presentación](docs/capturas/calculadora-escritorio.png)

## Stack

| Capa | Tecnología | Para qué |
|---|---|---|
| Interfaz | React 19, TypeScript estricto, Vite, Tailwind 4 | Pantallas, rutas con carga diferida y estilos con los colores de la marca |
| Imágenes | sharp | Fotos de productos en dos tamaños webp |
| Formularios | React Hook Form + Zod | El mismo esquema valida en el navegador y en el servidor |
| Cálculo | Decimal.js | Importes exactos, sin errores de coma flotante |
| API | Hono sobre Node 22 | Sesiones con PIN, permisos por rol y datos |
| Base | Postgres + Drizzle ORM | Tablas, migraciones versionadas e importes `numeric` sin pérdida |
| Seguridad | argon2id, cookie `HttpOnly`/`SameSite=Strict`, CSP | Los PIN se guardan como hash, con límite de intentos y protección CSRF |
| Pruebas | Vitest, embedded-postgres | Motor de precios, servicios y API contra un Postgres real |

## Cómo levantarlo

Requisitos: Node 22 y un Postgres (para probar solo la interfaz no hace falta).

```bash
git clone https://github.com/orbitalnestdev/Alma-Sana.git
cd Alma-Sana
npm ci
```

### Opción A: solo la interfaz, con datos en el navegador

Sirve para trabajar en las pantallas sin base de datos. Los datos quedan en el `localStorage` del navegador y se entra directo como administración, sin pedir PIN.

```bash
echo "VITE_LOCAL_DATA=1" > .env.development.local
npm run dev
```

Abrí `http://localhost:5173`.

### Opción B: completa, con API y Postgres

```bash
cp .env.ejemplo .env      # completá DATABASE_URL y los dos PIN iniciales
npm run dev:server        # API en el puerto 3000: aplica las migraciones y carga los datos iniciales
npm run dev               # en otra terminal: interfaz en http://localhost:5173 (pasa /api al servidor)
```

La primera vez que arranca con la base vacía, el servidor crea las tablas, carga los tipos de producto y las opciones comerciales de ejemplo, y guarda los PIN de `.env`. Después, los PIN se cambian desde **Administración → Configuración general**.

Para que `.env.development.local` no fuerce el modo local, borralo o dejalo sin `VITE_LOCAL_DATA`.

### Versión de producción en la máquina

```bash
npm run build
NODE_ENV=production COOKIE_SEGURA=false node --env-file=.env dist-server/index.mjs   # COOKIE_SEGURA=false solo porque localhost es http
```

`npm start` arranca lo mismo pero no lee `.env`: sirve cuando las variables ya están en el entorno (como en el contenedor).

## Variables de entorno

| Variable | Para qué sirve | Ejemplo |
|---|---|---|
| `DATABASE_URL` | Conexión a Postgres | `postgres://usuario:clave@localhost:5432/almasana` |
| `PORT` | Puerto del servidor | `3000` |
| `PIN_MOSTRADOR_INICIAL` | PIN del mostrador, solo para la primera carga (4 a 8 números) | `1234` |
| `PIN_ADMIN_INICIAL` | PIN de administración, solo para la primera carga, distinto del anterior | `987654` |
| `PIN_ADMIN_RESTABLECER` | Recupera un PIN de administración olvidado: se aplica al reiniciar y cierra todas las sesiones. Se borra después de usarla | `246813` |
| `PIN_MOSTRADOR_RESTABLECER` | Lo mismo para el PIN del mostrador | `1357` |
| `SOPORTE_WHATSAPP` | WhatsApp de soporte para el botón de ayuda: código de país, área y número, sin signos. Sin ella, la ventana de ayuda ofrece la guía y kaptativa.com | `5491100000000` |
| `COOKIE_SEGURA` | `false` solo en entornos servidos por http. En producción con HTTPS, no se define | `false` |
| `STATIC_DIR` | Carpeta con la interfaz compilada (el Dockerfile ya la define) | `dist` |
| `VITE_LOCAL_DATA` | `1` en desarrollo para usar datos del navegador sin servidor | `1` |

Los valores reales nunca se suben al repo: `.env` y `.env.*` están en `.gitignore`.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Interfaz con recarga en vivo |
| `npm run dev:server` | API con recarga en vivo (lee `.env`) |
| `npm run build` | Revisa tipos y compila la interfaz (`dist/`) y el servidor (`dist-server/`) |
| `npm start` | Arranca la versión compilada |
| `npm test` | Pruebas del cliente y del servidor |
| `npm run typecheck` | Revisa los tipos del cliente y del servidor |
| `npm run lint` | oxlint |
| `npm run db:generar` | Genera una migración nueva a partir de `server/db/esquema.ts` |

## Estructura

```
src/
  domain/        motor de precios (cálculo exacto, orden de aplicación, redondeo comercial)
  services/      reglas de negocio: productos, proveedores, opciones, historial, copias
  api/           cliente de la API del punto de venta (ventas, caja, stock, estadísticas)
  repositories/  dónde se guardan los datos: localStorage o la API (intercambiables)
  schemas/       esquemas Zod compartidos con el servidor
  auth/          pantalla de PIN, modo administración y sesión
  pages/         pantallas (vender, caja, calculadora, productos, historial, guía, administración)
  components/    piezas de interfaz por área (pos, products, layout, guide, support…) y primitivas en components/ui
  tests/         pruebas del motor y de los servicios
server/
  db/            esquema Drizzle, migraciones y conversión entre tablas y tipos de la app
  acceso.ts      PIN, sesiones, límite de intentos y permisos
  datos.ts       rutas de datos, carga inicial y restauración de copias
  pos.ts         ventas, caja, stock, estadísticas y fotos
  respaldo.ts    copia de seguridad completa y su restauración
  app.ts         armado de Hono: cabeceras de seguridad, CSRF y archivos estáticos
public/marca/    logo e isotipo de Alma Sana
public/guia/     capturas de la guía de uso
docs/            guía de uso, capturas y documentación
```

## Arquitectura

La interfaz y la API se sirven desde el mismo contenedor y el mismo dominio. Las reglas de negocio viven en los servicios del cliente, que trabajan contra un repositorio intercambiable: en desarrollo puede ser el `localStorage` y en producción es la API. El servidor vuelve a validar todo con los mismos esquemas Zod, aplica los permisos según el rol de la sesión (mostrador o administración) y guarda en Postgres. Al volver a la pestaña, la app recarga los datos, así un cambio hecho en otro dispositivo aparece enseguida.

```mermaid
flowchart LR
  subgraph Navegador
    UI[Pantallas React] --> S[Servicios y motor de precios]
    S --> R{Repositorio}
    R -->|desarrollo| LS[(localStorage)]
  end
  R -->|producción| API[API Hono]
  API --> A[PIN, sesión y permisos]
  API --> Z[Validación Zod]
  Z --> DB[(Postgres)]
  A --> DB
```

El punto de venta (ventas, caja, stock, estadísticas y fotos) va siempre contra la API: el servidor calcula los importes con los precios guardados, numera los comprobantes y usa el id de la venta para no duplicarla si el cobro se reintenta.

Permisos: el mostrador puede vender, abrir y cerrar la caja, registrar ingresos y retiros, calcular, guardar en el historial y cargar, actualizar o desactivar productos. Anular ventas o movimientos de efectivo, cargar o corregir stock, ver costos, ganancia y estadísticas, borrar productos, tipos, opciones comerciales, presentaciones, proveedores, configuración, PIN y copias requieren el PIN de administración, y el servidor lo exige aunque la interfaz oculte esas pantallas.

## Pruebas y calidad

- **Motor de precios:** los seis casos de aceptación de la planilla original (por ejemplo, costo 22.357 por kilo → $52.886,60), el orden de aplicación, que no se redondee en pasos intermedios, las presentaciones, el redondeo comercial y el formato de importes argentinos.
- **Servicios:** productos, opciones, proveedores (CUIT, unicidad, bajas bloqueadas si tienen productos, actualización por lista) y migración de copias viejas.
- **Stock desde la lista:** cómo se interpreta lo escrito (`10`, `+10`, `250 g`) y sus errores.
- **API:** 38 pruebas de integración contra un Postgres real: ingreso con PIN, límite de intentos, permisos por rol y CSRF; ventas con pago mixto, caja cerrada, stock negativo, anulación de ventas y de movimientos, cierre con arqueo y estadísticas; copia completa, restauración atómica y restablecimiento de PIN.

```bash
npm test
```

Cada commit pasa por un control local (gitleaks, lint y tipos) y cada push por la revisión de GitHub Actions (`.github/workflows/calidad.yml`).

## Despliegue

Corre como un único contenedor (`Dockerfile` multi-etapa sobre `node:22-slim`, usuario sin privilegios, chequeo de salud en `/api/health`) en Dokploy, junto a un Postgres administrado por el mismo panel. Al arrancar aplica las migraciones pendientes. Primero se publica en un entorno de pruebas, que se redespliega en cada push a `dev`, y después en producción.

En producción tiene que servirse por HTTPS: la cookie de sesión es `Secure`.

## Próximos pasos

- Si dos dispositivos editan el mismo producto a la vez, queda el último cambio. Más adelante se puede avisar del conflicto.
- Copias automáticas de la base desde Dokploy.
- Registro de quién cambió cada precio.

## Autora y licencia

Desarrollado por [Eliana Azcurra](https://github.com/orbitalnestdev) (Kaptativa) para Alma Sana Holística.

Todos los derechos reservados.
