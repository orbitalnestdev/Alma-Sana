import { pos } from '@/api/pos'
import { errorMessage } from '@/hooks/useApp'

/** Preparación de fotos en el navegador antes de subirlas: así una foto de 12 MP del celular sube en segundos. */

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const MAX_SIDE = 1600
const JPEG_QUALITY = 0.85

export class ImageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImageError'
  }
}

/** Revisa el archivo antes de procesarlo. Devuelve el mensaje de error o null si está bien. */
export function checkImageFile(file: File): string | null {
  if (!file.type.startsWith('image/')) return 'El archivo no es una imagen. Elegí una foto JPG, PNG o WebP.'
  if (file.size > MAX_IMAGE_BYTES) return 'La foto pesa más de 15 MB. Probá con una más liviana.'
  return null
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if ('createImageBitmap' in window) {
    try {
      // imageOrientation respeta la rotación EXIF de las fotos del celular.
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() }
    } catch {
      // Algunos formatos (HEIC en ciertos navegadores) no los decodifica createImageBitmap: probamos con <img>.
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
  } catch {
    URL.revokeObjectURL(url)
    throw new ImageError('No pudimos abrir esa foto. Probá con una JPG o PNG.')
  }
}

/** Achica la foto a 1600 px de lado como máximo y la devuelve como data URL JPEG (calidad 0,85). */
export async function prepareImage(file: File): Promise<string> {
  const problem = checkImageFile(file)
  if (problem) throw new ImageError(problem)
  const img = await decode(file)
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new ImageError('Tu navegador no pudo procesar la foto.')
    // Fondo blanco: los PNG con transparencia no quedan negros al pasar a JPEG.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img.source, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', JPEG_QUALITY)
  } finally {
    img.close()
  }
}

/** Achica y sube una foto. Devuelve el id de la imagen en el servidor. */
export async function uploadProductImage(file: File): Promise<string> {
  const dataUrl = await prepareImage(file)
  const { id } = await pos.subirImagen(dataUrl)
  return id
}

export function imageErrorMessage(error: unknown): string {
  return error instanceof ImageError ? error.message : errorMessage(error)
}
