// Genera los íconos de los accesos directos de la app instalada (manifest) a partir de los íconos de
// lucide que usa el menú, sobre los colores de la marca. Correr con: node scripts/iconos-accesos.mjs
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const LAVANDA = '#7978C2'
const CREMA = '#F4ECB8'

const ICONOS = {
  vender: 'shopping-bag',
  caja: 'wallet',
  productos: 'package',
  calculadora: 'calculator',
}

const attrs = (o) =>
  Object.entries(o)
    .filter(([k]) => k !== 'key')
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ')

/** SVG cuadrado: fondo lavanda y el ícono en crema, ocupando `escala` del lado (centrado). */
function svg(node, escala, redondeo) {
  const lado = 512
  const ic = lado * escala
  const off = (lado - ic) / 2
  const trazos = node.map(([tag, a]) => `<${tag} ${attrs(a)}/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 ${lado} ${lado}">
  <rect width="${lado}" height="${lado}" rx="${lado * redondeo}" fill="${LAVANDA}"/>
  <svg x="${off}" y="${off}" width="${ic}" height="${ic}" viewBox="0 0 24 24" fill="none" stroke="${CREMA}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${trazos}</svg>
</svg>`
}

await mkdir('public/accesos', { recursive: true })
for (const [nombre, archivo] of Object.entries(ICONOS)) {
  const { __iconData } = await import(`lucide-react/dist/esm/icons/${archivo}.mjs`)
  // Acceso directo: 96 px (lo que pide Chrome en Android) con esquinas redondeadas.
  await sharp(Buffer.from(svg(__iconData.node, 0.56, 0.22))).resize(96, 96).png().toFile(`public/accesos/${nombre}-96.png`)
}

// La calculadora también se instala sola (link rápido /calcular): ícono completo y "maskable".
const { __iconData: calc } = await import('lucide-react/dist/esm/icons/calculator.mjs')
const lleno = Buffer.from(svg(calc.node, 0.5, 0))
for (const lado of [192, 512]) await sharp(lleno).resize(lado, lado).png().toFile(`public/accesos/calculadora-${lado}.png`)
await sharp(lleno).resize(180, 180).png().toFile('public/accesos/calculadora-apple.png')
console.log('Íconos generados en public/accesos/')
