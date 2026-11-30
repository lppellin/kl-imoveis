import imageCompression, { type Options } from 'browser-image-compression'

export const MAX_IMAGE_DIMENSION_PX = 1920
export const TARGET_IMAGE_SIZE_MB = 0.8
export const MAX_IMAGE_SIZE_BYTES = 1_048_576

const FIRST_PASS_OPTIONS: Options = {
  maxSizeMB: TARGET_IMAGE_SIZE_MB,
  maxWidthOrHeight: MAX_IMAGE_DIMENSION_PX,
  useWebWorker: true,
  fileType: 'image/webp',
  initialQuality: 0.82,
}

const SECOND_PASS_OPTIONS: Options = {
  maxSizeMB: 0.6,
  maxWidthOrHeight: MAX_IMAGE_DIMENSION_PX,
  useWebWorker: true,
  fileType: 'image/webp',
  initialQuality: 0.72,
}

export interface CompressedImageResult {
  file: File
  originalSize: number
  compressedSize: number
}

function toWebpFileName(name: string): string {
  const baseName = name.replace(/\.[^/.]+$/, '') || 'image'
  return `${baseName}.webp`
}

/**
 * Compresses an image file to Full HD WebP (<= 1 MB) for R2 upload.
 */
export async function compressPropertyImage(file: File): Promise<CompressedImageResult> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Formato não suportado. Selecione um arquivo de imagem válido.')
  }

  let compressed = await imageCompression(file, FIRST_PASS_OPTIONS)

  if (compressed.size > MAX_IMAGE_SIZE_BYTES) {
    compressed = await imageCompression(file, SECOND_PASS_OPTIONS)
  }

  if (compressed.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('A imagem ainda excede o limite de 1 MB após compressão.')
  }

  const normalizedFile = new File([compressed], toWebpFileName(file.name), {
    type: 'image/webp',
    lastModified: compressed.lastModified || Date.now(),
  })

  return {
    file: normalizedFile,
    originalSize: file.size,
    compressedSize: normalizedFile.size,
  }
}
