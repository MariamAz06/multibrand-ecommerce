/** Limite acceptée par l'API pour une image (data URL base64 comprise). */
export const MAX_IMAGE_DATA_URL_LENGTH = 1_500_000
/** Poids maximum du fichier source accepté avant compression. */
export const MAX_SOURCE_FILE_BYTES = 15 * 1024 * 1024
const MAX_DIMENSION = 1600
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

export type ImageCompressError = 'type' | 'size' | 'decode' | 'tooLarge'

export class ImageCompressFailure extends Error {
  readonly reason: ImageCompressError
  constructor(reason: ImageCompressError) {
    super(reason)
    this.reason = reason
  }
}

function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file)
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('decode'))
    }
    img.src = url
  })
}

/**
 * Redimensionne (≤ 1600 px) et recompresse en WebP/JPEG pour tenir dans la limite de l'API
 * (les photos de téléphone font 3–10 Mo, donc dépassent sans cela et sont rejetées).
 */
export async function compressImageFile(file: File): Promise<string> {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new ImageCompressFailure('type')
  if (file.size > MAX_SOURCE_FILE_BYTES) throw new ImageCompressFailure('size')

  let source: ImageBitmap | HTMLImageElement
  try {
    source = await loadBitmap(file)
  } catch {
    throw new ImageCompressFailure('decode')
  }

  const width = 'naturalWidth' in source ? source.naturalWidth : source.width
  const height = 'naturalHeight' in source ? source.naturalHeight : source.height
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ImageCompressFailure('decode')
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  if ('close' in source) source.close()

  for (const quality of [0.85, 0.72, 0.6, 0.45]) {
    const dataUrl = canvas.toDataURL('image/webp', quality)
    if (dataUrl.length <= MAX_IMAGE_DATA_URL_LENGTH) return dataUrl
  }
  throw new ImageCompressFailure('tooLarge')
}
