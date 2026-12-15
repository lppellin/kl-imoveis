import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  compressPropertyVideo,
  computeTargetDimensions,
  isVideoCompressionSupported,
  MAX_VIDEO_INPUT_BYTES,
  MAX_VIDEO_OUTPUT_BYTES,
  MAX_VIDEO_SHORT_SIDE_PX,
} from './videoCompression'

const mockState = vi.hoisted(() => ({
  inputDispose: vi.fn(),
  getPrimaryVideoTrack: vi.fn(),
  conversionInit: vi.fn(),
  conversionExecute: vi.fn(),
  conversionIsValid: true,
  progressSamples: [0, 0.254, 0.756, 1] as number[],
  outputBuffer: new ArrayBuffer(1024) as ArrayBuffer | null,
  mp4OutputFormatCalls: [] as unknown[],
  blobSourceCalls: [] as unknown[],
  videoSampleSinkCalls: [] as unknown[],
  getSample: vi.fn(),
  sampleDraw: vi.fn(),
  sampleClose: vi.fn(),
}))

vi.mock('mediabunny', () => {
  class MockBlobSource {
    blob: Blob
    constructor(blob: Blob) {
      this.blob = blob
      mockState.blobSourceCalls.push(blob)
    }
  }

  class MockInput {
    options: unknown
    constructor(options: unknown) {
      this.options = options
    }
    getPrimaryVideoTrack = mockState.getPrimaryVideoTrack
    dispose = mockState.inputDispose
  }

  class MockMp4OutputFormat {
    options: unknown
    constructor(options?: unknown) {
      this.options = options
      mockState.mp4OutputFormatCalls.push(options)
    }
  }

  class MockBufferTarget {
    buffer: ArrayBuffer | null = null
  }

  class MockOutput {
    format: unknown
    target: MockBufferTarget
    constructor(options: { format: unknown; target: MockBufferTarget }) {
      this.format = options.format
      this.target = options.target
    }
  }

  class MockConversion {
    isValid = mockState.conversionIsValid
    onProgress?: (progress: number, processedTime: number) => unknown
    output: MockOutput

    constructor(output: MockOutput) {
      this.output = output
    }

    static init = vi.fn(
      async (options: {
        output: MockOutput
        video?: { width?: number; height?: number; fit?: string }
      }) => {
        if (
          options.video?.width !== undefined &&
          options.video.height !== undefined &&
          options.video.fit === undefined
        ) {
          throw new TypeError(
            'When both options.video.width and options.video.height are provided, options.video.fit must also be provided.',
          )
        }
        mockState.conversionInit(options)
        return new MockConversion(options.output)
      },
    )

    execute = vi.fn(async () => {
      mockState.conversionExecute()
      for (const p of mockState.progressSamples) {
        this.onProgress?.(p, p * 10)
      }
      this.output.target.buffer = mockState.outputBuffer
    })
  }

  class MockVideoSampleSink {
    track: unknown
    constructor(track: unknown) {
      this.track = track
      mockState.videoSampleSinkCalls.push(track)
    }
    getSample = mockState.getSample
  }

  return {
    ALL_FORMATS: ['mock-format'],
    BlobSource: MockBlobSource,
    Input: MockInput,
    Mp4OutputFormat: MockMp4OutputFormat,
    BufferTarget: MockBufferTarget,
    Output: MockOutput,
    Conversion: MockConversion,
    VideoSampleSink: MockVideoSampleSink,
  }
})

function createMockFile(name: string, type: string, sizeBytes: number): File {
  const file = new File([new Uint8Array(Math.min(sizeBytes, 16))], name, { type })
  if (file.size !== sizeBytes) {
    Object.defineProperty(file, 'size', { value: sizeBytes })
  }
  return file
}

describe('videoCompression', () => {
  const originalVideoEncoder = (globalThis as Record<string, unknown>).VideoEncoder
  const originalVideoDecoder = (globalThis as Record<string, unknown>).VideoDecoder

  let getContextSpy: ReturnType<typeof vi.spyOn>
  let toBlobSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()

    mockState.conversionIsValid = true
    mockState.progressSamples = [0, 0.254, 0.756, 1]
    mockState.outputBuffer = new ArrayBuffer(512_000)
    mockState.mp4OutputFormatCalls = []
    mockState.blobSourceCalls = []
    mockState.videoSampleSinkCalls = []

    mockState.getPrimaryVideoTrack.mockResolvedValue({
      getDisplayWidth: vi.fn().mockResolvedValue(1920),
      getDisplayHeight: vi.fn().mockResolvedValue(1080),
      computeDuration: vi.fn().mockResolvedValue(12),
    })

    mockState.getSample.mockResolvedValue({
      displayWidth: 1920,
      displayHeight: 1080,
      draw: mockState.sampleDraw,
      close: mockState.sampleClose,
    })

    ;(globalThis as Record<string, unknown>).VideoEncoder = function VideoEncoder() {}
    ;(globalThis as Record<string, unknown>).VideoDecoder = function VideoDecoder() {}

    const mockCtx = {} as CanvasRenderingContext2D
    getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(mockCtx)
    toBlobSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation((callback: BlobCallback, type?: string) => {
        callback(new Blob([new Uint8Array(2048)], { type: type ?? 'image/webp' }))
      })
  })

  afterEach(() => {
    getContextSpy.mockRestore()
    toBlobSpy.mockRestore()

    if (originalVideoEncoder === undefined) {
      delete (globalThis as Record<string, unknown>).VideoEncoder
    } else {
      ;(globalThis as Record<string, unknown>).VideoEncoder = originalVideoEncoder
    }

    if (originalVideoDecoder === undefined) {
      delete (globalThis as Record<string, unknown>).VideoDecoder
    } else {
      ;(globalThis as Record<string, unknown>).VideoDecoder = originalVideoDecoder
    }
  })

  it('exposes expected size and dimension constants', () => {
    expect(MAX_VIDEO_INPUT_BYTES).toBe(314_572_800)
    expect(MAX_VIDEO_OUTPUT_BYTES).toBe(36_700_160)
    expect(MAX_VIDEO_SHORT_SIDE_PX).toBe(720)
  })

  describe('isVideoCompressionSupported', () => {
    it('returns true when VideoEncoder and VideoDecoder are available', () => {
      expect(isVideoCompressionSupported()).toBe(true)
    })

    it('returns false when VideoEncoder or VideoDecoder is missing', () => {
      delete (globalThis as Record<string, unknown>).VideoEncoder
      expect(isVideoCompressionSupported()).toBe(false)

      ;(globalThis as Record<string, unknown>).VideoEncoder = function VideoEncoder() {}
      delete (globalThis as Record<string, unknown>).VideoDecoder
      expect(isVideoCompressionSupported()).toBe(false)
    })
  })

  describe('computeTargetDimensions', () => {
    it('scales landscape 1920x1080 to 1280x720', () => {
      expect(computeTargetDimensions(1920, 1080)).toEqual({ width: 1280, height: 720 })
    })

    it('scales vertical mobile 1080x1920 to 720x1280', () => {
      expect(computeTargetDimensions(1080, 1920)).toEqual({ width: 720, height: 1280 })
    })

    it('returns null when video is already 720p or smaller (no upscale)', () => {
      expect(computeTargetDimensions(1280, 720)).toBeNull()
      expect(computeTargetDimensions(853, 480)).toBeNull()
    })

    it('rounds odd scaled dimensions to even numbers for H.264', () => {
      const dims = computeTargetDimensions(1001, 1000, 720)
      expect(dims).not.toBeNull()
      expect(dims!.width % 2).toBe(0)
      expect(dims!.height % 2).toBe(0)
      expect(dims!.height).toBe(720)
    })

    it('returns null for non-finite or non-positive dimensions', () => {
      expect(computeTargetDimensions(Number.NaN, 1080)).toBeNull()
      expect(computeTargetDimensions(1920, Number.POSITIVE_INFINITY)).toBeNull()
      expect(computeTargetDimensions(1920, 1080, Number.NaN)).toBeNull()
      expect(computeTargetDimensions(0, 1080)).toBeNull()
    })
  })

  describe('compressPropertyVideo', () => {
    it('rejects non-video files without initializing conversion', async () => {
      const imageFile = createMockFile('foto.png', 'image/png', 1024)

      await expect(compressPropertyVideo(imageFile)).rejects.toThrow(/vídeo/i)
      expect(mockState.conversionInit).not.toHaveBeenCalled()
    })

    it('rejects videos larger than MAX_VIDEO_INPUT_BYTES', async () => {
      const hugeVideo = createMockFile('tour-4k.mov', 'video/quicktime', MAX_VIDEO_INPUT_BYTES + 1)

      await expect(compressPropertyVideo(hugeVideo)).rejects.toThrow(/300 MB/i)
      expect(mockState.conversionInit).not.toHaveBeenCalled()
    })

    it('rejects with a helpful browser message when VideoEncoder or VideoDecoder is missing', async () => {
      delete (globalThis as Record<string, unknown>).VideoEncoder
      const videoFile = createMockFile('tour.mp4', 'video/mp4', 5_000_000)

      await expect(compressPropertyVideo(videoFile)).rejects.toThrow(/navegador|WebCodecs/i)
      expect(mockState.conversionInit).not.toHaveBeenCalled()

      ;(globalThis as Record<string, unknown>).VideoEncoder = function VideoEncoder() {}
      delete (globalThis as Record<string, unknown>).VideoDecoder

      await expect(compressPropertyVideo(videoFile)).rejects.toThrow(/navegador|WebCodecs/i)
      expect(mockState.conversionInit).not.toHaveBeenCalled()
    })

    it('compresses a valid video to 720p H.264/AAC MP4, extracts WebP poster, reports progress, and disposes input', async () => {
      const videoFile = createMockFile('tour-apartamento.mov', 'video/quicktime', 12_000_000)
      const progressValues: number[] = []

      const result = await compressPropertyVideo(videoFile, {
        onProgress: (percent) => progressValues.push(percent),
      })

      expect(mockState.mp4OutputFormatCalls).toEqual([{ fastStart: 'in-memory' }])
      expect(mockState.conversionInit).toHaveBeenCalledTimes(1)
      expect(mockState.conversionInit).toHaveBeenCalledWith(
        expect.objectContaining({
          video: {
            codec: 'avc',
            bitrate: 1_500_000,
            width: 1280,
            height: 720,
            fit: 'fill',
          },
          audio: {
            codec: 'aac',
            bitrate: 96_000,
          },
        }),
      )

      expect(progressValues).toEqual([0, 25, 76, 100])
      expect(result.file.name).toBe('tour-apartamento.mp4')
      expect(result.file.type).toBe('video/mp4')
      expect(result.originalSize).toBe(12_000_000)
      expect(result.compressedSize).toBe(512_000)
      expect(result.file.size).toBe(512_000)

      expect(result.posterFile).toBeDefined()
      expect(result.posterFile?.type).toBe('image/webp')
      expect(result.posterFile?.name).toBe('tour-apartamento-poster.webp')
      expect(mockState.getSample).toHaveBeenCalledWith(0.5)
      expect(mockState.sampleDraw).toHaveBeenCalledTimes(1)
      expect(mockState.sampleClose).toHaveBeenCalledTimes(1)
      expect(mockState.inputDispose).toHaveBeenCalledTimes(1)
    })

    it('resolves with posterFile undefined if poster extraction throws', async () => {
      mockState.getSample.mockRejectedValueOnce(new Error('decode error'))
      const videoFile = createMockFile('fachada.mp4', 'video/mp4', 4_000_000)

      const result = await compressPropertyVideo(videoFile)

      expect(result.file.type).toBe('video/mp4')
      expect(result.posterFile).toBeUndefined()
      expect(mockState.inputDispose).toHaveBeenCalledTimes(1)
    })

    it('runs a second more aggressive pass (480p + lower bitrate) when first pass exceeds 35 MB', async () => {
      let passCount = 0
      const originalExecute = mockState.conversionExecute
      mockState.conversionExecute = vi.fn(async () => {
        passCount += 1
        mockState.outputBuffer =
          passCount === 1
            ? new ArrayBuffer(MAX_VIDEO_OUTPUT_BYTES + 1)
            : new ArrayBuffer(18_000_000)
        await originalExecute()
      })
      mockState.getPrimaryVideoTrack.mockResolvedValueOnce({
        getDisplayWidth: vi.fn().mockResolvedValue(1920),
        getDisplayHeight: vi.fn().mockResolvedValue(1080),
        computeDuration: vi.fn().mockResolvedValue(240),
      })

      try {
        const videoFile = createMockFile('tour-completo.mp4', 'video/mp4', 120_000_000)
        const result = await compressPropertyVideo(videoFile)

        expect(mockState.conversionInit).toHaveBeenCalledTimes(2)
        expect(mockState.conversionInit).toHaveBeenNthCalledWith(
          2,
          expect.objectContaining({
            video: expect.objectContaining({
              codec: 'avc',
              width: 854,
              height: 480,
              fit: 'fill',
            }),
            audio: {
              codec: 'aac',
              bitrate: 64_000,
            },
          }),
        )
        const secondPassBitrate = mockState.conversionInit.mock.calls[1][0].video.bitrate as number
        expect(secondPassBitrate).toBeLessThan(1_500_000)
        expect(secondPassBitrate).toBeGreaterThanOrEqual(400_000)
        expect(result.compressedSize).toBe(18_000_000)
        expect(mockState.inputDispose).toHaveBeenCalledTimes(1)
      } finally {
        mockState.conversionExecute = originalExecute
      }
    })

    it('rejects when output MP4 buffer still exceeds 35 MB after second pass and disposes input', async () => {
      mockState.outputBuffer = new ArrayBuffer(MAX_VIDEO_OUTPUT_BYTES + 1)
      const videoFile = createMockFile('tour-longo.mp4', 'video/mp4', 80_000_000)

      await expect(compressPropertyVideo(videoFile)).rejects.toThrow(/35 MB/i)
      expect(MAX_VIDEO_OUTPUT_BYTES).toBe(36_700_160)
      expect(mockState.conversionInit).toHaveBeenCalledTimes(2)
      expect(mockState.inputDispose).toHaveBeenCalledTimes(1)
    })
  })
})
