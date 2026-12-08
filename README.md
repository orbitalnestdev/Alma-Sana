# Alma Sana · Gestión de precios

Calculadora y gestión de precios para el mostrador de Alma Sana Holística: en segundos dice a cuánto vender un producto a partir de su costo, y mantiene al día el catálogo, los proveedores y el historial.

![CI](https://github.com/orbitalnestdev/Alma-Sana/actions/workflows/calidad.yml/badge.svg)
![Node 22](https://img.shields.io/badge/node-22-5F5EAD)
![React 19](https://img.shields.io/badge/react-19-5F5EAD)
![Hono](https://img.shields.io/badge/api-Hono-5F5EAD)
![Postgres](https://img.shields.io/badge/base-Postgres-5F5EAD)

![Calculadora en escritorio](docs/capturas/calculadora-escritorio.png)

<p align="center">
  <img src="docs/capturas/ingreso-pin-celular.png" alt="Ingreso con PIN en el celular" width="260" />
</p>

## Qué hace

- **Precio de venta en un paso:** se carga el costo y se elige con un toque el descuento, el IVA, el flete y la ganancia. El precio sale al instante, junto con el de cada presentación (100 g, 250 g, 1 kg…) y el de cualquier otra cantidad.
- **Cuentas exactas y en orden fijo:** primero el descuento, después el IVA, el flete y la ganancia, sin redondear valores intermedios. Los resultados coinciden con la planilla que se usaba antes.
- **Catálogo de productos con precio vigilado:** avisa qué precios quedaron desactualizados y cuáles necesitan revisión, y los actualiza uno por uno o todos juntos.
- **Proveedores:** CUIT validado, teléfono con enlace a WhatsApp y **actualización de costos por lista**. Cuando llega un aumento, se aplica a todos los productos del proveedor y se muestra antes cómo quedan los costos y los precios.
- **Historial de cálculos:** con búsqueda, detalle, exportación a CSV y la opción de volver a abrir un cálculo en la calculadora.
- **Acceso con PIN:** un PIN para el mostrador y otro para administración. El modo administración se cierra solo a los 30 minutos sin uso.
- **Datos compartidos:** la tablet del local y la computadora de la oficina ven la misma información, y además hay copia de seguridad en un archivo para descargar y restaurar.
- **Pensada para el mostrador:** funciona en celulares de 375 px y se puede instalar como app desde el navegador.

![Proveedores con actualización de costos por lista](docs/capturas/proveedores-escritorio.png)

## Stack

| Capa | Tecnología | Para qué |
|---|---|---|
| Interfaz | React 19, TypeScript estricto, Vite, Tailwind 4 | Pantallas, rutas con carga diferida y estilos con los colores de la marca |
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
NODE_ENV=production COOKIE_SEGURA=false npm start   # COOKIE_SEGURA=false solo porque localhost es http
```

## Variables de entorno

| Variable | Para qué sirve | Ejemplo |
|---|---|---|
| `DATABASE_URL` | Conexión a Postgres | `postgres://usuario:clave@localhost:5432/almasana` |
| `PORT` | Puerto del servidor | `3000` |
| `PIN_MOSTRADOR_INICIAL` | PIN del mostrador, solo para la primera carga (4 a 8 números) | `1234` |
| `PIN_ADMIN_INICIAL` | PIN de administración, solo para la primera carga, distinto del anterior | `987654` |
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
  repositories/  dónde se guardan los datos: localStorage o la API (intercambiables)
  schemas/       esquemas Zod compartidos con el servidor
  auth/          pantalla de PIN, modo administración y sesión
  pages/         pantallas (calculadora, productos, historial, administración)
  components/    piezas de interfaz por área y primitivas en components/ui
  tests/         pruebas del motor y de los servicios
server/
  db/            esquema Drizzle, migraciones y conversión entre tablas y tipos de la app
  acceso.ts      PIN, sesiones, límite de intentos y permisos
  datos.ts       rutas de datos, carga inicial y restauración de copias
  app.ts         armado de Hono: cabeceras de seguridad, CSRF y archivos estáticos
public/marca/    logo e isotipo de Alma Sana
docs/            capturas y documentación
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

Permisos: el mostrador puede calcular, guardar en el historial y cargar, actualizar o desactivar productos. Borrar un producto pide el PIN de administración. Tipos, opciones comerciales, presentaciones, proveedores, configuración, PIN y restauración de copias requieren el PIN de administración, y el servidor lo exige aunque la interfaz oculte esas pantallas.

## Pruebas y calidad

- **Motor de precios:** los seis casos de aceptación de la planilla original (por ejemplo, costo 22.357 por kilo → $52.886,60), el orden de aplicación, que no se redondee en pasos intermedios, las presentaciones, el redondeo comercial y el formato de importes argentinos.
- **Servicios:** productos, opciones, proveedores (CUIT, unicidad, bajas bloqueadas si tienen productos, actualización por lista) y migración de copias viejas.
- **API:** 16 pruebas de integración contra un Postgres real: ingreso con PIN, límite de intentos, permisos por rol, CSRF, restauración atómica y errores de la base.

```bash
npm test
```

Cada commit pasa por un control local (gitleaks, lint y tipos) y cada push por la revisión de GitHub Actions (`.github/workflows/calidad.yml`).

## Despliegue

Corre como un único contenedor (`Dockerfile` multi-etapa sobre `node:22-slim`, usuario sin privilegios, chequeo de salud en `/api/health`) en Dokploy, junto a un Postgres administrado por el mismo panel. Al arrancar aplica las migraciones pendientes. Primero se publica en un entorno de pruebas, que se redespliega en cada push a `dev`, y después en producción.

En producción tiene que servirse por HTTPS: la cookie de sesión es `Secure`.

## Próximos pasos

- Si dos dispositivos editan el mismo registro a la vez, queda el último cambio. Más adelante se puede avisar del conflicto.
- Copias automáticas de la base desde Dokploy.
- Registro de quién cambió cada precio.

## Autora y licencia

Desarrollado por [Eliana Azcurra](https://github.com/orbitalnestdev) (Kaptativa) para Alma Sana Holística.

Todos los derechos reservados.
