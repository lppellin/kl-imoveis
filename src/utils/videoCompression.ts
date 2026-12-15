import type { InputVideoTrack, VideoSampleSink as VideoSampleSinkClass } from 'mediabunny'

export const MAX_VIDEO_INPUT_BYTES = 314_572_800 // 300 MB
export const MAX_VIDEO_OUTPUT_BYTES = 26_214_400 // 25 MB
export const MAX_VIDEO_SHORT_SIDE_PX = 720

const VIDEO_TARGET_BITRATE_BPS = 1_500_000
const AUDIO_TARGET_BITRATE_BPS = 96_000
const POSTER_MAX_LONG_SIDE_PX = 1280
const POSTER_WEBP_QUALITY = 0.8

export interface CompressedVideoResult {
  file: File
  posterFile?: File
  originalSize: number
  compressedSize: number
}

export interface CompressVideoOptions {
  onProgress?: (percent: number) => void
}

function toBaseName(name: string): string {
  return name.replace(/\.[^/.]+$/, '') || 'video'
}

function toMp4FileName(name: string): string {
  return `${toBaseName(name)}.mp4`
}

function toPosterFileName(name: string): string {
  return `${toBaseName(name)}-poster.webp`
}

function toEvenDimension(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2)
}

export function isVideoCompressionSupported(): boolean {
  return (
    typeof globalThis.VideoEncoder === 'function' &&
    typeof globalThis.VideoDecoder === 'function'
  )
}

export function computeTargetDimensions(
  width: number,
  height: number,
  maxShortSide = MAX_VIDEO_SHORT_SIDE_PX,
): { width: number; height: number } | null {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(maxShortSide) ||
    width <= 0 ||
    height <= 0 ||
    maxShortSide <= 0
  ) {
    return null
  }

  const shortSide = Math.min(width, height)
  if (shortSide <= maxShortSide) {
    return null
  }

  const scale = maxShortSide / shortSide
  return {
    width: toEvenDimension(width * scale),
    height: toEvenDimension(height * scale),
  }
}

async function extractPosterFrame(
  VideoSampleSink: typeof VideoSampleSinkClass,
  videoTrack: InputVideoTrack,
  fileName: string,
): Promise<File | undefined> {
  if (typeof document === 'undefined') {
    return undefined
  }

  try {
    const duration = await videoTrack.computeDuration()
    const timestamp = Number.isFinite(duration) && duration > 0 ? Math.min(0.5, duration / 2) : 0
    const sink = new VideoSampleSink(videoTrack)
    const sample = await sink.getSample(timestamp)
    if (!sample) {
      return undefined
    }

    try {
      const sourceWidth = sample.displayWidth
      const sourceHeight = sample.displayHeight
      if (sourceWidth <= 0 || sourceHeight <= 0) {
        return undefined
      }

      const longestSide = Math.max(sourceWidth, sourceHeight)
      const scale = longestSide > POSTER_MAX_LONG_SIDE_PX ? POSTER_MAX_LONG_SIDE_PX / longestSide : 1
      const canvasWidth = Math.max(1, Math.round(sourceWidth * scale))
      const canvasHeight = Math.max(1, Math.round(sourceHeight * scale))

      const canvas = document.createElement('canvas')
      canvas.width = canvasWidth
      canvas.height = canvasHeight

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        return undefined
      }

      sample.draw(ctx, 0, 0, canvasWidth, canvasHeight)

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/webp', POSTER_WEBP_QUALITY)
      })
      if (!blob || blob.size === 0) {
        return undefined
      }

      return new File([blob], toPosterFileName(fileName), {
        type: 'image/webp',
        lastModified: Date.now(),
      })
    } finally {
      sample.close()
    }
  } catch {
    return undefined
  }
}

/**
 * Compresses a property video to 720p H.264/AAC MP4 (<= 25 MB) and extracts a WebP poster frame.
 */
export async function compressPropertyVideo(
  file: File,
  options?: CompressVideoOptions,
): Promise<CompressedVideoResult> {
  if (!file.type || !file.type.startsWith('video/')) {
    throw new Error('Formato não suportado. Selecione um arquivo de vídeo válido.')
  }

  if (file.size > MAX_VIDEO_INPUT_BYTES) {
    throw new Error('O vídeo excede o limite máximo de 300 MB antes da compressão.')
  }

  if (!isVideoCompressionSupported()) {
    throw new Error(
      'Seu navegador não suporta compressão de vídeo (WebCodecs). Use uma versão recente do Chrome, Edge, Safari ou Firefox.',
    )
  }

  const {
    ALL_FORMATS,
    BlobSource,
    BufferTarget,
    Conversion,
    Input,
    Mp4OutputFormat,
    Output,
    VideoSampleSink,
  } = await import('mediabunny')

  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file),
  })

  try {
    const videoTrack = await input.getPrimaryVideoTrack()
    if (!videoTrack) {
      throw new Error('Não foi possível encontrar uma faixa de vídeo válida no arquivo.')
    }

    const [displayWidth, displayHeight] = await Promise.all([
      videoTrack.getDisplayWidth(),
      videoTrack.getDisplayHeight(),
    ])
    const targetDimensions = computeTargetDimensions(displayWidth, displayHeight)

    const target = new BufferTarget()
    const output = new Output({
      format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
      target,
    })

    const conversion = await Conversion.init({
      input,
      output,
      video: {
        codec: 'avc',
        bitrate: VIDEO_TARGET_BITRATE_BPS,
        ...(targetDimensions ? { ...targetDimensions, fit: 'fill' as const } : {}),
      },
      audio: {
        codec: 'aac',
        bitrate: AUDIO_TARGET_BITRATE_BPS,
      },
    })

    if (!conversion.isValid) {
      throw new Error('Não foi possível converter este vídeo para MP4 (H.264/AAC).')
    }

    conversion.onProgress = (progress: number) => {
      options?.onProgress?.(Math.min(100, Math.max(0, Math.round(progress * 100))))
    }

    await conversion.execute()

    const buffer = target.buffer
    if (!buffer || buffer.byteLength === 0) {
      throw new Error('A compressão do vídeo falhou ao gerar o arquivo MP4.')
    }

    if (buffer.byteLength > MAX_VIDEO_OUTPUT_BYTES) {
      throw new Error('O vídeo comprimido ainda excede o limite de 25 MB. Tente um vídeo mais curto.')
    }

    const posterFile = await extractPosterFrame(VideoSampleSink, videoTrack, file.name)

    const compressedFile = new File([buffer], toMp4FileName(file.name), {
      type: 'video/mp4',
      lastModified: Date.now(),
    })

    return {
      file: compressedFile,
      posterFile,
      originalSize: file.size,
      compressedSize: compressedFile.size,
    }
  } finally {
    input.dispose()
  }
}
