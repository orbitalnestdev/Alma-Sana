# 04 · Supervisión final antes de la demo

Fecha: 2026-12-08 · Rama: `dev` · Alcance: **completo en los cinco puntos**, porque es un proyecto nuevo con acceso por PIN, sesiones y datos del negocio en una base.

**Veredicto: lista para la demo.** No quedan bloqueantes. Lo pendiente son mejoras que no impiden mostrarla (al final).

## 1. Pruebas

Todo se corrió en esta revisión; ningún resultado se da por supuesto.

| Control | Resultado |
|---|---|
| `npm run typecheck` (cliente y servidor) | Sin errores |
| `npm run lint` (oxlint) | Sin errores. Quedan avisos `incompatible-library` por `watch()` de React Hook Form: son informativos, no fallas |
| `npm test` | 5 archivos, **75 pruebas pasan** |
| `npm run build` | Compila la interfaz y el servidor |
| Instalación desde cero en una carpeta limpia | `npm ci`, tipos, pruebas y compilación funcionan |
| Recorrido en navegador (versión de producción con Postgres real) | PIN incorrecto y correcto, cálculo, alta de producto, historial, datos compartidos entre dos dispositivos, bloqueo de administración, cerrar sesión, recarga sin perder la sesión |
| Despliegue de pruebas | Responde, el PIN de mostrador entra y el servidor rechaza un cambio de administración (403) |

Lo importante tiene prueba: los seis casos de aceptación de la planilla original, el orden de aplicación, las validaciones del motor, los servicios de productos y proveedores, y la API contra un Postgres real (PIN, límite de intentos, permisos, CSRF, restauración atómica, guardado en lote).

## 2. Seguridad

Herramientas: revisión manual de `server/` siguiendo seguridad-web, revisión de lo cambiado desde el último commit, semgrep (`p/typescript`, `p/nodejs`, `p/secrets`) con **0 hallazgos**, gitleaks sin claves filtradas y `npm audit --omit=dev` con **0 vulnerabilidades**.

Lo que está bien:
- PIN guardados con argon2id. En la base solo está el sha256 del token de sesión. La cookie es `HttpOnly`, `SameSite=Strict` y `Secure` en producción.
- Límite de intentos: 5 fallos por IP bloquean 5 minutos, el bloqueo se duplica con cada repetición (tope 2 h), y hay un freno general.
- Permisos decididos en el servidor por colección: el mostrador no puede tocar porcentajes, proveedores, configuración, PIN ni copias aunque llame a la API directo (probado).
- Todo lo que entra se valida con Zod en el servidor. El servidor no arma consultas con texto que mande el usuario: todo pasa por Drizzle.
- CSRF: solo se aceptan pedidos JSON desde el mismo origen, además de la cookie `SameSite=Strict`. CSP estricta: en la auditoría bloqueó incluso la inyección de un script de prueba.
- No hay claves en el código. `.env` está ignorado y `.env.ejemplo` no tiene valores reales.

Corregido en esta revisión:
- **Aumento por lista y "Actualizar todos los precios" ahora son todo o nada.** Antes se guardaba producto por producto: si se cortaba la conexión a mitad de camino y se reintentaba, el aumento se aplicaba dos veces a los productos que ya se habían guardado. Ahora va en un solo pedido (`POST /api/c/:coleccion/lote`) dentro de una transacción. Tiene prueba.
- **Borrar un producto pide el PIN de administración.** Antes el mostrador podía borrar el catálogo de a uno. Ahora el servidor responde 403 y la app abre el pedido de PIN sola. Tiene prueba y se recorrió en el navegador. Desactivar sigue disponible para el mostrador.

Riesgos aceptados (para decidir):
- El freno general (más de 30 fallos en 10 minutos desde cualquier IP) frena los intentos de adivinar el PIN desde muchas máquinas a la vez, pero alguien podría usarlo para bloquear el ingreso de dispositivos nuevos. Los dispositivos que ya tienen sesión (que dura 30 días) siguen funcionando.
- La IP se toma del último valor de `X-Forwarded-For`, que agrega Traefik. Si en producción se pone Cloudflare adelante, hay que leer `CF-Connecting-IP`, o todos los usuarios compartirían el mismo límite.
- El mostrador guarda el precio que calcula el navegador y el servidor no lo recalcula. Para un local con empleados de confianza es aceptable.

## 3. Registros y errores

Corregido:
- Los errores 500 se registran con método y ruta (`[api] PUT /c/products/… falló: …`) y la traza completa. Nunca se registran el PIN, la cookie ni el cuerpo del pedido.
- Cada bloqueo por PIN incorrecto se registra con la IP y la duración, para poder detectar intentos de adivinarlo.
- Si el servidor responde con algo que no es JSON (por ejemplo, la página de error del proxy durante un redespliegue), la app muestra "El servidor no está disponible en este momento. Probá de nuevo en unos segundos." en lugar de un error técnico.
- Se quitó un aviso duplicado cuando una acción necesita administración.

Ya estaba bien:
- Los errores de la base (duplicados, datos en uso, valores inválidos) llegan como mensajes claros.
- La sesión vencida vuelve a la pantalla de PIN con aviso.
- Sin conexión, la app avisa "No hay conexión con el servidor".
- Cada acción muestra un aviso de éxito o de error, nunca falla en silencio.
- Los datos se guardan primero en el servidor y después se actualiza la pantalla, así un error no deja la pantalla mostrando algo que no se guardó.

## 4. Interfaz

- **Celular (375 px) y escritorio (1280 px):** ninguna de las 9 pantallas (inicio, calculadora, productos, historial, proveedores, tipos, ganancias, presentaciones, configuración) se desborda horizontalmente. Se revisaron las capturas de cada una.
- **Accesibilidad (axe, WCAG 2 A y AA):** después de las correcciones, **0 problemas** en las 9 pantallas y en la de PIN, en los dos tamaños. Corregido:
  - El nombre de las opciones de la calculadora tenía poco contraste sobre la opción elegida (3,78:1).
  - Los números del orden del cálculo en Ganancias (2,93:1).
  - El bloque de redondeo apagado en Configuración: ahora está deshabilitado de verdad, no solo atenuado.
  - El encabezado "Recientes" dentro de la lista del buscador de productos.
- **Que no se vea genérica:** usa la marca real de Alma Sana (lavanda, dorado, noche y el logo del manual de Canva). La pantalla de PIN usa el logo dorado sobre noche y la tarjeta del precio va en noche con el precio en dorado. Una sola tipografía y nada de decoración de plantilla.
- En la consola solo aparece un 401 esperado: es la comprobación de sesión antes de ingresar el PIN.

## 5. Velocidad

Corregido:
- **El servidor no comprimía.** El paquete principal viajaba en 650 KB y ahora viaja en 206 KB, con gzip vía `hono/compress`. Los archivos de `/assets` se guardan en caché un año (los nombres cambian en cada versión).

Medido:
- Primer byte del servidor de pruebas: unos 40 ms.
- Con sesión iniciada, la calculadora queda lista en el navegador en menos de medio segundo (local).
- Las pantallas se cargan solo cuando se abren, y cada una pesa entre 3 y 8 KB comprimida.

Base de datos: hay índices en todas las claves foráneas, en la fecha del historial y en el vencimiento de las sesiones. Las consultas son lecturas completas de tablas chicas (cientos de filas en un local), así que no hay consultas lentas evidentes. Cada pedido con sesión hace una lectura y una escritura en `sesiones` para extender la sesión, lo que es aceptable para este volumen.

## Pendiente (no bloquea la demo)

1. **Producción con HTTPS y dominio propio.** El entorno de pruebas usa http y por eso `COOKIE_SEGURA=false`. En producción no hay que definir esa variable.
2. **Copias automáticas de la base** desde Dokploy. Hoy existe la copia manual desde Configuración.
3. **Elegir PIN definitivos** antes de usarla en el local. Los de pruebas se cambian desde Administración → Configuración general.
4. El paquete principal (206 KB comprimido) se podría achicar, por ejemplo con `zod/mini` o sacando Radix de la primera carga. No es urgente para una herramienta interna.
5. Si dos dispositivos editan el mismo registro a la vez, queda el último cambio.
