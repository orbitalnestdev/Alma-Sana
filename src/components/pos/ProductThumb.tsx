import { useState } from 'react'
import { imageUrl } from '@/api/pos'
import type { Product, ProductType } from '@/types'
import { TypeIcon } from '@/utils/icons'
import { cn } from '../ui/primitives'

interface Props {
  product: Pick<Product, 'imageId' | 'name'>
  type?: Pick<ProductType, 'icon'> | null
  /** Clases de tamaño y forma, por ejemplo "size-10 rounded-lg". */
  className?: string
  /** 'full' solo para vistas grandes; listas y grillas usan la miniatura de 320 px. */
  size?: 'thumb' | 'full'
}

/** Foto del producto o, si no tiene, el ícono de su tipo sobre fondo de marca. Carga diferida. */
export function ProductThumb({ product, type, className, size = 'thumb' }: Props) {
  const [failed, setFailed] = useState(false)
  const show = product.imageId && !failed
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center overflow-hidden bg-brand-soft text-brand', className)}>
      {show ? (
        <img
          src={imageUrl(product.imageId!, size)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : type ? (
        <TypeIcon icon={type.icon} className="size-[45%] max-h-7 max-w-7" />
      ) : null}
      <span className="sr-only">{product.name}</span>
    </span>
  )
}
