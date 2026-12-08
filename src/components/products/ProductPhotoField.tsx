import { Camera, ImageOff, Loader2, Upload } from 'lucide-react'
import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { pos } from '@/api/pos'
import { ProductThumb } from '@/components/pos/ProductThumb'
import { LOCAL_DATA } from '@/components/pos/ServerOnly'
import type { ProductType } from '@/types'
import { Button, cn } from '../ui/primitives'
import { checkImageFile, ImageError, imageErrorMessage, prepareImage } from './image'

interface Props {
  name: string
  type?: Pick<ProductType, 'icon'> | null
  imageId: string | null
  onChange: (imageId: string | null) => void
  onBusyChange?: (busy: boolean) => void
}

type Status = { kind: 'idle' } | { kind: 'working'; step: 'processing' | 'uploading' } | { kind: 'error'; message: string }

/** Bloque de foto del formulario: vista previa grande, subir/cambiar/quitar y arrastrar y soltar. */
export function ProductPhotoField({ name, type, imageId, onChange, onBusyChange }: Props) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const busy = status.kind === 'working'

  useEffect(() => () => {
    if (localPreview) URL.revokeObjectURL(localPreview)
  }, [localPreview])

  const handleFile = async (file: File | undefined) => {
    if (!file || busy) return
    setStatus({ kind: 'working', step: 'processing' })
    onBusyChange?.(true)
    try {
      const problem = checkImageFile(file)
      if (problem) throw new ImageError(problem)
      setLocalPreview(URL.createObjectURL(file))
      const dataUrl = await prepareImage(file)
      setStatus({ kind: 'working', step: 'uploading' })
      const { id } = await pos.subirImagen(dataUrl)
      onChange(id)
      setStatus({ kind: 'idle' })
    } catch (error) {
      setLocalPreview(null)
      setStatus({ kind: 'error', message: imageErrorMessage(error) })
    } finally {
      onBusyChange?.(false)
    }
  }

  const remove = () => {
    setLocalPreview(null)
    setStatus({ kind: 'idle' })
    onChange(null)
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    if (LOCAL_DATA) return
    void handleFile(e.dataTransfer.files[0])
  }

  const hasPhoto = imageId !== null || localPreview !== null

  return (
    <div
      className={cn(
        'flex flex-row items-center gap-3 rounded-xl border border-dashed p-3 transition-colors duration-150 sm:gap-4',
        dragging ? 'border-brand bg-brand-soft/60' : 'border-line',
      )}
      onDragOver={(e) => {
        if (LOCAL_DATA) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <div className="relative size-24 shrink-0 overflow-hidden rounded-lg sm:size-32">
        {localPreview ? (
          <img src={localPreview} alt="" className="size-full object-cover" />
        ) : (
          <ProductThumb key={imageId ?? 'none'} product={{ imageId, name }} type={type} size="full" className="size-full rounded-lg" />
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-noche/55 text-crema">
            <Loader2 className="size-6 motion-safe:animate-spin" aria-hidden />
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <p className="text-[13.5px] font-medium">Foto del producto</p>
          {LOCAL_DATA ? (
            <p className="text-[12.5px] text-muted">Las fotos se cargan cuando la app funciona con el servidor.</p>
          ) : (
            <p className="text-[12.5px] text-muted">
              {hasPhoto ? (
                'Se ve en la lista y en el buscador de la calculadora.'
              ) : (
                <>
                  <span className="pointer-coarse:hidden">Arrastrala acá o subila. En el celular podés sacarla con la cámara.</span>
                  <span className="pointer-fine:hidden">Sacala con la cámara o elegila de la galería.</span>
                </>
              )}
            </p>
          )}
        </div>

        {!LOCAL_DATA && (
          <>
            <div className="flex flex-wrap gap-2">
              <input
                ref={inputRef}
                id={inputId}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => {
                  void handleFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
              <Button size="sm" variant={hasPhoto ? 'secondary' : 'primary'} disabled={busy} onClick={() => inputRef.current?.click()}>
                {hasPhoto ? <Camera /> : <Upload />}
                {hasPhoto ? 'Cambiar' : 'Subir foto'}
                {hasPhoto && <span className="sr-only"> foto</span>}
              </Button>
              {hasPhoto && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={remove}>
                  <ImageOff /> Quitar
                </Button>
              )}
            </div>
            <p className="min-h-[18px] text-[12.5px]" aria-live="polite">
              {status.kind === 'working' && (
                <span className="text-muted">{status.step === 'processing' ? 'Preparando la foto…' : 'Subiendo…'}</span>
              )}
              {status.kind === 'error' && (
                <span role="alert" className="text-danger">
                  {status.message}
                </span>
              )}
            </p>
          </>
        )}
      </div>
    </div>
  )
}
