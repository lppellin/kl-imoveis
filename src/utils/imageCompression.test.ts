import { beforeEach, describe, expect, it, vi } from 'vitest'
import imageCompression from 'browser-image-compression'
import {
  compressPropertyImage,
  MAX_IMAGE_DIMENSION_PX,
  MAX_IMAGE_SIZE_BYTES,
  TARGET_IMAGE_SIZE_MB,
} from './imageCompression'

vi.mock('browser-image-compression', () => ({
  default: vi.fn(),
}))

const mockedImageCompression = vi.mocked(imageCompression)

function createMockFile(name: string, type: string, sizeBytes: number): File {
  const buffer = new Uint8Array(sizeBytes)
  return new File([buffer], name, { type })
}

describe('compressPropertyImage', () => {
  beforeEach(() => {
    mockedImageCompression.mockReset()
  })

  it('exposes expected dimension and size constants', () => {
    expect(MAX_IMAGE_DIMENSION_PX).toBe(1920)
    expect(TARGET_IMAGE_SIZE_MB).toBe(0.8)
    expect(MAX_IMAGE_SIZE_BYTES).toBe(1_048_576)
  })

  it('rejects non-image files without calling the compressor', async () => {
    const pdfFile = createMockFile('documento.pdf', 'application/pdf', 1024)
    const unknownFile = createMockFile('arquivo', '', 1024)

    await expect(compressPropertyImage(pdfFile)).rejects.toThrow(/formato não suportado/i)
    await expect(compressPropertyImage(unknownFile)).rejects.toThrow(/formato não suportado/i)
    expect(mockedImageCompression).not.toHaveBeenCalled()
  })

  it('compresses a valid image to Full HD WebP and normalizes name and type', async () => {
    const inputFile = createMockFile('sala.de.estar.JPG', 'image/jpeg', 2_500_000)
    const compressedPayload = createMockFile('sala.de.estar.JPG', 'image/jpeg', 420_000)
    mockedImageCompression.mockResolvedValueOnce(compressedPayload)

    const result = await compressPropertyImage(inputFile)

    expect(mockedImageCompression).toHaveBeenCalledTimes(1)
    expect(mockedImageCompression).toHaveBeenCalledWith(inputFile, {
      maxSizeMB: 0.8,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: 0.82,
    })

    expect(result.file.name).toBe('sala.de.estar.webp')
    expect(result.file.type).toBe('image/webp')
    expect(result.originalSize).toBe(2_500_000)
    expect(result.compressedSize).toBe(420_000)
    expect(result.file.size).toBe(420_000)
  })

  it('normalizes filenames without extension to .webp', async () => {
    const inputFile = createMockFile('fachada', 'image/png', 500_000)
    const compressedPayload = createMockFile('fachada', 'image/webp', 200_000)
    mockedImageCompression.mockResolvedValueOnce(compressedPayload)

    const result = await compressPropertyImage(inputFile)

    expect(result.file.name).toBe('fachada.webp')
    expect(result.file.type).toBe('image/webp')
  })

  it('runs a second more aggressive pass when first pass exceeds 1 MB', async () => {
    const inputFile = createMockFile('fachada.png', 'image/png', 5_000_000)
    const firstPassResult = createMockFile('fachada.webp', 'image/webp', MAX_IMAGE_SIZE_BYTES + 1)
    const secondPassResult = createMockFile('fachada.webp', 'image/webp', 750_000)

    mockedImageCompression
      .mockResolvedValueOnce(firstPassResult)
      .mockResolvedValueOnce(secondPassResult)

    const result = await compressPropertyImage(inputFile)

    expect(mockedImageCompression).toHaveBeenCalledTimes(2)
    expect(mockedImageCompression).toHaveBeenNthCalledWith(1, inputFile, {
      maxSizeMB: 0.8,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: 0.82,
    })
    expect(mockedImageCompression).toHaveBeenNthCalledWith(2, inputFile, {
      maxSizeMB: 0.6,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: 0.72,
    })

    expect(result.file.name).toBe('fachada.webp')
    expect(result.file.type).toBe('image/webp')
    expect(result.originalSize).toBe(5_000_000)
    expect(result.compressedSize).toBe(750_000)
  })

  it('throws a clear error if image still exceeds 1 MB after the second pass', async () => {
    const inputFile = createMockFile('panoramica.png', 'image/png', 10_000_000)
    const oversizedFirst = createMockFile('panoramica.webp', 'image/webp', MAX_IMAGE_SIZE_BYTES + 500)
    const oversizedSecond = createMockFile('panoramica.webp', 'image/webp', MAX_IMAGE_SIZE_BYTES + 1)

    mockedImageCompression
      .mockResolvedValueOnce(oversizedFirst)
      .mockResolvedValueOnce(oversizedSecond)

    await expect(compressPropertyImage(inputFile)).rejects.toThrow(/limite de 1 MB/i)
    expect(mockedImageCompression).toHaveBeenCalledTimes(2)
  })
})
