# Upload e Compressão de Vídeos de Imóveis — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable admins to upload multiple compressed 720p MP4 videos (with auto-generated WebP posters) per property using `mediabunny` + Cloudflare R2/D1, and display them first in the property gallery with Play thumbnails, inline/lightbox playback, and a subtle `"Vídeo"` badge on listing cards.

**Architecture:** Videos are stored in a dedicated `videos` JSON column in Cloudflare D1 (`PropertyVideo[]` with `{ url, posterUrl? }`), keeping `images` purely for photos (listing card carousels & SEO/OpenGraph). The admin panel lazy-loads `mediabunny` (WebCodecs) to compress videos client-side to 720p H.264/AAC MP4 (`fastStart: 'in-memory'`) and extract a WebP poster, uploading the MP4 to `POST /videos` (25 MB cap, `ftyp` magic-bytes validation) and the poster to `POST /images`, while reusing `DELETE /images` for R2 orphan cleanup across `properties/*`.

**Tech Stack:** React 19, TypeScript, Vite 8, Tailwind CSS 4, `mediabunny` (WebCodecs), Cloudflare Workers, Cloudflare D1, Cloudflare R2, Vitest + Testing Library.

**Spec:** [docs/superpowers/specs/2026-12-14-property-video-upload-design.md](../specs/2026-12-14-property-video-upload-design.md)

## Global Constraints

- `mediabunny` MUST be lazy-imported (`await import('mediabunny')`) so the public site bundle gains 0 KB.
- Video output format: MP4 (`video/mp4`), H.264 (`avc`), AAC audio (`96 kbps`), max 720p on the short side (no upscale), `fastStart: 'in-memory'`, max 25 MB (`26_214_400` bytes).
- Max input file size before compression: 300 MB (`314_572_800` bytes).
- Max 10 videos per property (`MAX_VIDEOS_PER_PROPERTY = 10`); URLs must use `http://` or `https://` and be at most 2048 characters.
- R2 keys for videos: `properties/videos/<year>/<month>/<uuid>.mp4` with `Cache-Control: public, max-age=31536000, immutable`.
- Admin video upload queue runs sequentially (concurrency = 1) to avoid RAM spikes on mobile devices.
- No automatic video autoplay on page load; clicking Play plays inline (`controls`, `autoPlay`, `playsInline`) or opens in Lightbox, and unmounts/stops audio on slide change or Lightbox close.
- Cards (`PropertyCard`) and SEO/OpenGraph stay photo-only; cards show a subtle `"Vídeo"` badge when `(property.videos?.length ?? 0) > 0`.
- Preserve all existing uncommitted user changes in the repository — only stage files touched by each task.

---

## File Structure

- **Create:**
  - `workers/kelwim-imoveis-worker/migrations/0003_add_property_videos.sql` — adds `videos TEXT NOT NULL DEFAULT '[]'` column to `properties`.
  - `src/utils/videoCompression.ts` — WebCodecs/`mediabunny` 720p MP4 compressor + WebP poster extractor.
  - `src/utils/videoCompression.test.ts` — unit tests for validation, WebCodecs guard, compression, progress, poster extraction, and fallbacks.
- **Modify:**
  - `package.json` — add `mediabunny` dependency.
  - `src/types/property.ts` — add `PropertyVideo` interface and `videos?: PropertyVideo[]` to `Property`.
  - `src/services/propertyRepository.ts` — normalize and clone `videos` in fallback store & API payloads.
  - `workers/kelwim-imoveis-worker/src/properties.ts` — read/write/validate `videos` in D1 rows and payloads.
  - `workers/kelwim-imoveis-worker/src/index.ts` — add `POST /videos` endpoint with MP4 `ftyp` magic-bytes check and 25 MB limit.
  - `workers/kelwim-imoveis-worker/src/index.test.ts` — tests for `POST /videos`, `videos` persistence/validation, and R2 cleanup of video keys.
  - `src/services/imageUploadService.ts` — add `uploadPropertyVideo(file: File)`.
  - `src/services/imageUploadService.test.ts` — unit tests for `uploadPropertyVideo`.
  - `src/components/admin/PropertyFormModal.tsx` — add Videos section (sequential upload queue with progress, poster preview + Play icon, reorder, remove, manual URL fallback, orphan cleanup).
  - `src/components/admin/PropertyFormModal.test.tsx` — tests for video upload, reorder, remove, submit, and orphan cleanup.
  - `src/components/admin/AdminDashboard.tsx` — include video and poster URLs in R2 cleanup on property deletion.
  - `src/components/admin/AdminPage.test.tsx` — verify video + poster cleanup when deleting a property.
  - `src/components/PropertyDetails.tsx` — unified `galleryItems = [...videos, ...images]`, Play overlay on thumbnails, inline play on hero/mobile slider, Lightbox `<video>` player.
  - `src/components/PropertyDetails.test.tsx` — tests for videos-first ordering, Play overlay, inline play, and Lightbox playback.
  - `src/components/PropertyCard.tsx` — subtle `"Vídeo"` badge when property has videos.
  - `src/components/PropertyCard.test.tsx` — tests for `"Vídeo"` badge presence/absence and photo-only carousel.

---

### Task 1: D1 Migration, Property Video Types & Persistence

**Files:**
- Create: `workers/kelwim-imoveis-worker/migrations/0003_add_property_videos.sql`
- Modify: `src/types/property.ts:12-37`
- Modify: `src/services/propertyRepository.ts:12-70,124-130,188-248`
- Modify: `workers/kelwim-imoveis-worker/src/properties.ts:22-88,122-170,247-356,365-594`
- Test: `workers/kelwim-imoveis-worker/src/index.test.ts`
- Test: `src/services/propertyRepository.test.ts`

**Interfaces:**
- Produces:
  - `export interface PropertyVideo { url: string; posterUrl?: string }` in `src/types/property.ts` and `workers/kelwim-imoveis-worker/src/properties.ts`.
  - `Property.videos?: PropertyVideo[]` in `src/types/property.ts`.
  - `PropertyPayload.videos: PropertyVideo[]` and `PropertyResponse.videos: PropertyVideo[]` in `workers/kelwim-imoveis-worker/src/properties.ts`.

- [ ] **Step 1: Write failing tests for `videos` validation and persistence**

In `workers/kelwim-imoveis-worker/src/index.test.ts`, add tests covering:
- `POST /properties` with `videos: [{ url: 'https://cdn.example.com/properties/videos/2026/12/a.mp4', posterUrl: 'https://cdn.example.com/properties/2026/12/a.webp' }]` stores and returns `videos` on `GET /properties` and `GET /admin/properties`.
- `POST /properties` without `videos` returns `videos: []`.
- `POST /properties` rejects more than 10 videos with `400` and rejects non-`http(s)` video or poster URLs with `400`.
- `PUT /properties/:id` updates `videos`.

In `src/services/propertyRepository.test.ts`, add a test verifying `createProperty` and `updateProperty` normalize and preserve `videos` (trimming `url` and optional `posterUrl`, dropping empty entries).

- [ ] **Step 2: Run tests to verify they fail**

Run:
```powershell
npx vitest run workers/kelwim-imoveis-worker/src/index.test.ts src/services/propertyRepository.test.ts
```
Expected: FAIL because `videos` is not yet stored/validated/returned.

- [ ] **Step 3: Create D1 migration and update types + Worker + repository**

1. Create `workers/kelwim-imoveis-worker/migrations/0003_add_property_videos.sql`:
```sql
ALTER TABLE properties ADD COLUMN videos TEXT NOT NULL DEFAULT '[]';
```

2. Update `src/types/property.ts`:
```ts
export interface PropertyVideo {
  url: string
  posterUrl?: string
}
```
and add `videos?: PropertyVideo[]` to `Property`.

3. Update `workers/kelwim-imoveis-worker/src/properties.ts`:
- Add `PropertyVideo` interface, `videos?: string | null` on `PropertyRow`, `videos: PropertyVideo[]` on `PropertyPayload`, and `const MAX_VIDEOS_PER_PROPERTY = 10`.
- Add `parseVideosJson(raw: string | null | undefined): PropertyVideo[]`:
```ts
function parseVideosJson(raw: string | null | undefined): PropertyVideo[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const videos: PropertyVideo[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const candidate = item as { url?: unknown; posterUrl?: unknown }
      if (typeof candidate.url !== 'string' || !candidate.url.trim()) continue
      const video: PropertyVideo = { url: candidate.url.trim() }
      if (typeof candidate.posterUrl === 'string' && candidate.posterUrl.trim()) {
        video.posterUrl = candidate.posterUrl.trim()
      }
      videos.push(video)
    }
    return videos
  } catch {
    return []
  }
}
```
- Update `mapRowToProperty` to include `videos: parseVideosJson(row.videos)`.
- In `validatePropertyPayload`, validate `obj.videos`:
```ts
  if (obj.videos !== undefined && !Array.isArray(obj.videos)) {
    return { ok: false, error: 'Campo "videos" deve ser um array de vídeos.' }
  }
  const rawVideos = Array.isArray(obj.videos) ? obj.videos : []
  if (rawVideos.length > MAX_VIDEOS_PER_PROPERTY) {
    return {
      ok: false,
      error: `Limite máximo de ${MAX_VIDEOS_PER_PROPERTY} vídeos por imóvel.`,
    }
  }
  const videos: PropertyVideo[] = []
  for (const item of rawVideos) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'Cada vídeo em "videos" deve ser um objeto válido.' }
    }
    const record = item as { url?: unknown; posterUrl?: unknown }
    if (typeof record.url !== 'string' || !record.url.trim()) {
      return { ok: false, error: 'Cada vídeo deve informar uma URL válida.' }
    }
    const url = record.url.trim()
    if (!isAllowedImageUrl(url)) {
      return { ok: false, error: 'URLs de vídeo devem usar protocolo http:// ou https://.' }
    }
    const entry: PropertyVideo = { url }
    if (record.posterUrl !== undefined && record.posterUrl !== null && record.posterUrl !== '') {
      if (typeof record.posterUrl !== 'string') {
        return { ok: false, error: 'URL de capa do vídeo deve ser texto.' }
      }
      const posterUrl = record.posterUrl.trim()
      if (posterUrl) {
        if (!isAllowedImageUrl(posterUrl)) {
          return { ok: false, error: 'URLs de capa de vídeo devem usar protocolo http:// ou https://.' }
        }
        entry.posterUrl = posterUrl
      }
    }
    videos.push(entry)
  }
```
- Include `videos` in `INSERT INTO properties (..., images, videos, ...)` and `UPDATE properties SET ..., images = ?, videos = ?, ...` using `JSON.stringify(parsed.data.videos)`, and select `videos` in `SELECT` queries.

4. Update `src/services/propertyRepository.ts`:
- Normalize `videos` in `normalizeInput`:
```ts
    videos: (input.videos ?? [])
      .map((item) => {
        const url = item.url.trim()
        const posterUrl = item.posterUrl?.trim()
        return posterUrl ? { url, posterUrl } : { url }
      })
      .filter((item) => item.url.length > 0),
```
- Clone `videos` in `cloneDefaultProperties`, `getFallbackPropertiesSnapshot`, `createProperty`, and `updateProperty` fallback branches.

- [ ] **Step 4: Run tests to verify they pass**

Run:
```powershell
npx vitest run workers/kelwim-imoveis-worker/src/index.test.ts src/services/propertyRepository.test.ts
```
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add workers/kelwim-imoveis-worker/migrations/0003_add_property_videos.sql src/types/property.ts src/services/propertyRepository.ts src/services/propertyRepository.test.ts workers/kelwim-imoveis-worker/src/properties.ts workers/kelwim-imoveis-worker/src/index.test.ts
git commit -m "feat: add property videos schema, validation, and repository support"
```

---

### Task 2: Worker `POST /videos` Endpoint & R2 Cleanup

**Files:**
- Modify: `workers/kelwim-imoveis-worker/src/index.ts:48-56,180-245,345-380`
- Test: `workers/kelwim-imoveis-worker/src/index.test.ts`

**Interfaces:**
- Produces:
  - `POST /videos` (authenticated `Bearer` token, `multipart/form-data` with `file`, `video/mp4`, `<= 25 MB`, `ftyp` magic bytes) returning `201 { key: string, url: string }`.
  - `DELETE /images` deletes both `properties/...` and `properties/videos/...` keys.

- [ ] **Step 1: Write failing Worker tests for `POST /videos` and video cleanup**

In `workers/kelwim-imoveis-worker/src/index.test.ts`, add tests for:
- `POST /videos` with valid MP4 (`ftyp` at bytes 4..7) and Bearer token → `201`, key matches `/^properties\/videos\/\d{4}\/\d{2}\/.+\.mp4$/`, R2 `put` called with `contentType: 'video/mp4'` and `cacheControl: 'public, max-age=31536000, immutable'`.
- `POST /videos` without auth → `401`.
- `POST /videos` with non-MP4 MIME (e.g., `video/webm`) → `415`.
- `POST /videos` with `video/mp4` MIME but invalid magic bytes → `415`.
- `POST /videos` exceeding 25 MB → `413`.
- `DELETE /images` with a `properties/videos/...` URL and a `properties/...` poster URL deletes both keys from R2.

- [ ] **Step 2: Run tests to verify they fail**

Run:
```powershell
npx vitest run workers/kelwim-imoveis-worker/src/index.test.ts
```
Expected: FAIL (`404 Rota não encontrada` on `POST /videos`).

- [ ] **Step 3: Implement `POST /videos` in `workers/kelwim-imoveis-worker/src/index.ts`**

Add constant & helpers:
```ts
const MAX_VIDEO_UPLOAD_BYTES = 26_214_400 // 25 MB

function matchesMp4MagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  )
}

function buildVideoObjectKey(): string {
  const now = new Date()
  const year = String(now.getUTCFullYear())
  const month = String(now.getUTCMonth() + 1).padStart(2, '0')
  return `properties/videos/${year}/${month}/${crypto.randomUUID()}.mp4`
}
```

Add route handler right after `POST /images`:
```ts
      if (url.pathname === '/videos' && request.method === 'POST') {
        if (!(await isAuthorized(request, env))) {
          return jsonResponse({ error: 'Sessão expirada ou não autorizada.' }, 401, corsHeaders)
        }

        let formData: FormData
        try {
          formData = await request.formData()
        } catch {
          return jsonResponse({ error: 'Envie o arquivo via multipart/form-data.' }, 400, corsHeaders)
        }

        const file = formData.get('file')
        if (!(file instanceof File)) {
          return jsonResponse({ error: 'Campo "file" é obrigatório.' }, 400, corsHeaders)
        }

        if (file.type !== 'video/mp4') {
          return jsonResponse(
            { error: 'Formato não suportado. Envie vídeos MP4.' },
            415,
            corsHeaders,
          )
        }

        if (file.size <= 0 || file.size > MAX_VIDEO_UPLOAD_BYTES) {
          return jsonResponse(
            { error: 'Vídeo excede o limite permitido de 25 MB.' },
            413,
            corsHeaders,
          )
        }

        const buffer = await file.arrayBuffer()
        if (!matchesMp4MagicBytes(new Uint8Array(buffer))) {
          return jsonResponse(
            { error: 'Conteúdo do arquivo não corresponde a um vídeo MP4 válido.' },
            415,
            corsHeaders,
          )
        }

        const key = buildVideoObjectKey()
        await env.BUCKET.put(key, buffer, {
          httpMetadata: {
            contentType: 'video/mp4',
            cacheControl: 'public, max-age=31536000, immutable',
          },
        })

        const publicBase = env.PUBLIC_BASE_URL.replace(/\/+$/, '')
        return jsonResponse({ key, url: `${publicBase}/${key}` }, 201, corsHeaders)
      }
```

- [ ] **Step 4: Run Worker tests to verify they pass**

Run:
```powershell
npx vitest run workers/kelwim-imoveis-worker/src/index.test.ts
```
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add workers/kelwim-imoveis-worker/src/index.ts workers/kelwim-imoveis-worker/src/index.test.ts
git commit -m "feat(worker): add authenticated POST /videos endpoint for R2 MP4 uploads"
```

---

### Task 3: Client-Side Video Compression & Poster Extraction (`mediabunny`)

**Files:**
- Modify: `package.json` (install `mediabunny`)
- Create: `src/utils/videoCompression.ts`
- Create: `src/utils/videoCompression.test.ts`

**Interfaces:**
- Produces in `src/utils/videoCompression.ts`:
  ```ts
  export const MAX_VIDEO_INPUT_BYTES = 314_572_800
  export const MAX_VIDEO_OUTPUT_BYTES = 26_214_400
  export const MAX_VIDEO_SHORT_SIDE_PX = 720

  export interface CompressedVideoResult {
    file: File
    posterFile?: File
    originalSize: number
    compressedSize: number
  }

  export interface CompressVideoOptions {
    onProgress?: (percent: number) => void
  }

  export function isVideoCompressionSupported(): boolean
  export function computeTargetDimensions(
    width: number,
    height: number,
    maxShortSide?: number,
  ): { width: number; height: number } | null
  export async function compressPropertyVideo(
    file: File,
    options?: CompressVideoOptions,
  ): Promise<CompressedVideoResult>
  ```

- [ ] **Step 1: Install `mediabunny`**

Run:
```powershell
npm install mediabunny
```
Verify `mediabunny` appears in `package.json` dependencies.

- [ ] **Step 2: Write failing unit tests in `src/utils/videoCompression.test.ts`**

Create `src/utils/videoCompression.test.ts` mocking `mediabunny` (`vi.mock('mediabunny', ...)`):
- Rejects non-video file (`type: 'image/png'`).
- Rejects video larger than `MAX_VIDEO_INPUT_BYTES`.
- Rejects with helpful browser message when `VideoEncoder` or `VideoDecoder` is missing.
- `computeTargetDimensions`:
  - `1920x1080` → `{ width: 1280, height: 720 }`
  - `1080x1920` (vertical mobile) → `{ width: 720, height: 1280 }`
  - `1280x720` → `null` (no upscale/resize needed)
  - `853x480` → `null` (already <= 720p)
  - Ensures even dimensions for H.264.
- Compresses a valid video, invokes `onProgress` with rounded `0..100` percentages, returns `.mp4` `File` with `type: 'video/mp4'` and WebP `posterFile`, and calls `input.dispose()`.
- Still resolves with `posterFile: undefined` if poster extraction throws.
- Rejects when output MP4 buffer exceeds `MAX_VIDEO_OUTPUT_BYTES`.

- [ ] **Step 3: Run tests to verify they fail**

Run:
```powershell
npx vitest run src/utils/videoCompression.test.ts
```
Expected: FAIL because `src/utils/videoCompression.ts` does not exist yet.

- [ ] **Step 4: Implement `src/utils/videoCompression.ts`**

Create `src/utils/videoCompression.ts`:
```ts
export const MAX_VIDEO_INPUT_BYTES = 314_572_800 // 300 MB
export const MAX_VIDEO_OUTPUT_BYTES = 26_214_400 // 25 MB
export const MAX_VIDEO_SHORT_SIDE_PX = 720
const TARGET_VIDEO_BITRATE = 1_500_000
const TARGET_AUDIO_BITRATE = 96_000
const MAX_POSTER_DIMENSION_PX = 1280

export interface CompressedVideoResult {
  file: File
  posterFile?: File
  originalSize: number
  compressedSize: number
}

export interface CompressVideoOptions {
  onProgress?: (percent: number) => void
}

export function isVideoCompressionSupported(): boolean {
  return (
    typeof globalThis !== 'undefined' &&
    typeof globalThis.VideoEncoder !== 'undefined' &&
    typeof globalThis.VideoDecoder !== 'undefined'
  )
}

function toEven(value: number): number {
  const rounded = Math.max(2, Math.round(value))
  return rounded % 2 === 0 ? rounded : rounded - 1
}

export function computeTargetDimensions(
  width: number,
  height: number,
  maxShortSide = MAX_VIDEO_SHORT_SIDE_PX,
): { width: number; height: number } | null {
  if (width <= 0 || height <= 0) return null
  const shortSide = Math.min(width, height)
  if (shortSide <= maxShortSide) return null
  const scale = maxShortSide / shortSide
  return {
    width: toEven(width * scale),
    height: toEven(height * scale),
  }
}

function toMp4FileName(name: string): string {
  const baseName = name.replace(/\.[^/.]+$/, '') || 'video'
  return `${baseName}.mp4`
}

function toPosterFileName(name: string): string {
  const baseName = name.replace(/\.[^/.]+$/, '') || 'video'
  return `${baseName}-poster.webp`
}

async function extractPosterFile(
  mediabunny: typeof import('mediabunny'),
  videoTrack: NonNullable<Awaited<ReturnType<InstanceType<typeof import('mediabunny').Input>['getPrimaryVideoTrack']>>>,
  durationSeconds: number,
  originalName: string,
): Promise<File | undefined> {
  if (typeof document === 'undefined') return undefined
  try {
    const timestamp =
      Number.isFinite(durationSeconds) && durationSeconds > 0
        ? Math.min(0.5, durationSeconds / 2)
        : 0
    const sink = new mediabunny.VideoSampleSink(videoTrack)
    const sample = await sink.getSample(timestamp)
    if (!sample) return undefined

    try {
      const srcWidth = videoTrack.displayWidth || sample.displayWidth
      const srcHeight = videoTrack.displayHeight || sample.displayHeight
      if (!srcWidth || !srcHeight) return undefined

      const longest = Math.max(srcWidth, srcHeight)
      const scale = longest > MAX_POSTER_DIMENSION_PX ? MAX_POSTER_DIMENSION_PX / longest : 1
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(srcWidth * scale))
      canvas.height = Math.max(1, Math.round(srcHeight * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) return undefined

      sample.draw(ctx, 0, 0, canvas.width, canvas.height)

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob((result) => resolve(result), 'image/webp', 0.8)
      })
      if (!blob || blob.size === 0) return undefined

      return new File([blob], toPosterFileName(originalName), {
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

export async function compressPropertyVideo(
  file: File,
  options: CompressVideoOptions = {},
): Promise<CompressedVideoResult> {
  if (!file.type || !file.type.startsWith('video/')) {
    throw new Error('Formato não suportado. Selecione um arquivo de vídeo válido.')
  }

  if (file.size > MAX_VIDEO_INPUT_BYTES) {
    throw new Error('O vídeo selecionado excede o limite de 300 MB para compressão no navegador.')
  }

  if (!isVideoCompressionSupported()) {
    throw new Error(
      'Seu navegador não suporta compressão de vídeo (WebCodecs). Use Chrome, Safari ou Edge atualizados.',
    )
  }

  const mediabunny = await import('mediabunny')
  const input = new mediabunny.Input({
    formats: mediabunny.ALL_FORMATS,
    source: new mediabunny.BlobSource(file),
  })

  try {
    const videoTrack = await input.getPrimaryVideoTrack()
    if (!videoTrack) {
      throw new Error('Não foi encontrada uma trilha de vídeo válida no arquivo.')
    }

    const duration = await input.computeDuration()
    const targetDimensions = computeTargetDimensions(
      videoTrack.displayWidth,
      videoTrack.displayHeight,
    )

    const target = new mediabunny.BufferTarget()
    const output = new mediabunny.Output({
      format: new mediabunny.Mp4OutputFormat({ fastStart: 'in-memory' }),
      target,
    })

    const conversion = await mediabunny.Conversion.init({
      input,
      output,
      video: {
        codec: 'avc',
        bitrate: TARGET_VIDEO_BITRATE,
        ...(targetDimensions
          ? {
              width: targetDimensions.width,
              height: targetDimensions.height,
            }
          : {}),
      },
      audio: {
        codec: 'aac',
        bitrate: TARGET_AUDIO_BITRATE,
      },
    })

    if (!conversion.isValid) {
      throw new Error('Não foi possível converter este vídeo neste navegador.')
    }

    conversion.onProgress = (progress: number) => {
      options.onProgress?.(Math.min(100, Math.max(0, Math.round(progress * 100))))
    }

    await conversion.execute()

    const mp4Buffer = target.buffer
    if (!mp4Buffer || mp4Buffer.byteLength === 0) {
      throw new Error('Falha ao gerar o vídeo comprimido.')
    }

    if (mp4Buffer.byteLength > MAX_VIDEO_OUTPUT_BYTES) {
      throw new Error(
        'O vídeo ainda excede o limite de 25 MB após compressão. Tente um vídeo mais curto.',
      )
    }

    const posterFile = await extractPosterFile(mediabunny, videoTrack, duration, file.name)
    const compressedFile = new File([mp4Buffer], toMp4FileName(file.name), {
      type: 'video/mp4',
      lastModified: Date.now(),
    })

    options.onProgress?.(100)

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
```
*(Verify exact `mediabunny` TypeScript types with `npx tsc --noEmit` right after writing, adjusting any property name if `mediabunny`'s installed version differs slightly.)*

- [ ] **Step 5: Run tests and typecheck to verify they pass**

Run:
```powershell
npx vitest run src/utils/videoCompression.test.ts; npx tsc --noEmit
```
Expected: PASS and 0 TypeScript errors.

- [ ] **Step 6: Commit**

```powershell
git add package.json package-lock.json src/utils/videoCompression.ts src/utils/videoCompression.test.ts
git commit -m "feat: add client-side 720p MP4 video compression and poster extraction with mediabunny"
```

---

### Task 4: Frontend Video Upload Service (`uploadPropertyVideo`)

**Files:**
- Modify: `src/services/imageUploadService.ts:26-93`
- Test: `src/services/imageUploadService.test.ts`

**Interfaces:**
- Produces:
  `export async function uploadPropertyVideo(file: File): Promise<UploadedImageResult>`

- [ ] **Step 1: Write failing tests in `src/services/imageUploadService.test.ts`**

Add tests for `uploadPropertyVideo`:
- Uploads `FormData` with `file` to `POST ${workerUrl}/videos` with `Authorization: Bearer <token>` and returns `{ key, url }`.
- Throws `AdminSessionExpiredError` and logs out on `401` or missing token.
- Surfaces server JSON error message on `413`/`415` and friendly network error on fetch rejection.

- [ ] **Step 2: Run tests to verify they fail**

Run:
```powershell
npx vitest run src/services/imageUploadService.test.ts
```
Expected: FAIL (`uploadPropertyVideo` is not exported).

- [ ] **Step 3: Implement `uploadPropertyVideo` in `src/services/imageUploadService.ts`**

Extract a small shared internal helper `uploadPropertyMedia(file: File, endpoint: '/images' | '/videos', label: 'imagem' | 'vídeo')` so `uploadPropertyImage` and `uploadPropertyVideo` stay DRY without changing `uploadPropertyImage`'s exact error messages or behavior.

- [ ] **Step 4: Run tests to verify they pass**

Run:
```powershell
npx vitest run src/services/imageUploadService.test.ts
```
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/services/imageUploadService.ts src/services/imageUploadService.test.ts
git commit -m "feat: add uploadPropertyVideo to media upload service"
```

---

### Task 5: Admin Video Upload, Reordering, Removal & Orphan Cleanup

**Files:**
- Modify: `src/components/admin/PropertyFormModal.tsx`
- Modify: `src/components/admin/AdminDashboard.tsx:306-335`
- Test: `src/components/admin/PropertyFormModal.test.tsx`
- Test: `src/components/admin/AdminPage.test.tsx`

**Interfaces:**
- Consumes:
  - `compressPropertyVideo` from `src/utils/videoCompression.ts`
  - `uploadPropertyVideo`, `uploadPropertyImage`, `deletePropertyImages` from `src/services/imageUploadService.ts`
  - `PropertyVideo` from `src/types/property.ts`

- [ ] **Step 1: Write failing tests in `PropertyFormModal.test.tsx` and `AdminPage.test.tsx`**

In `src/components/admin/PropertyFormModal.test.tsx`:
- Uploading a video file calls `compressPropertyVideo`, uploads MP4 via `uploadPropertyVideo` and poster via `uploadPropertyImage`, displays the video item in the list, and submits `videos: [{ url, posterUrl }]` in `onSubmit`.
- Reordering (↑/↓) and removing videos updates the submitted `videos` array.
- Canceling the modal after uploading a video calls `deletePropertyImages` with both the uploaded video URL and poster URL.
- Saving after removing an existing video calls `deletePropertyImages` with the removed video URL and poster URL.
- Submitting is disabled while video upload/compression is in progress.

In `src/components/admin/AdminPage.test.tsx`:
- Deleting a property that has both `images` and `videos` (with `posterUrl`) calls `deletePropertyImages` with all image URLs, video URLs, and poster URLs.

- [ ] **Step 2: Run tests to verify they fail**

Run:
```powershell
npx vitest run src/components/admin/PropertyFormModal.test.tsx src/components/admin/AdminPage.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Implement video section & cleanup in `PropertyFormModal.tsx` and `AdminDashboard.tsx`**

1. In `PropertyFormModal.tsx`:
   - Add `videos: PropertyVideo[]` to `FormState` and `buildInitialState` (default `[]`, cloned from `property.videos ?? []`).
   - Add helper `collectVideoUrls(videos: PropertyVideo[]): string[]` returning `[...url, ...posterUrl]` for orphan tracking.
   - Track `initialMediaUrlsRef` (images + video urls + poster urls) and `uploadedInSessionRef` (all uploaded image/video/poster URLs).
   - Add a sequential video upload queue (`videoUploadQueue` with `status: 'queued' | 'compressing' | 'uploading' | 'error'`, `progress: number`, `error?: string`) with concurrency = 1:
     - Calls `compressPropertyVideo(item.file, { onProgress })` → updates `progress`.
     - Uploads MP4 via `uploadPropertyVideo(compressed.file)` and (if `compressed.posterFile`) poster via `uploadPropertyImage(compressed.posterFile)`.
     - Appends `{ url, posterUrl }` to `form.videos` and records both URLs in `uploadedInSessionRef`.
   - Include `isUploadingVideo` in `isUploading` so the submit button stays disabled until all uploads finish.
   - Render the **"Vídeos do imóvel"** section above **"Imagens"**:
     - Dropzone (`accept="video/*"`, `multiple`, `aria-label="Selecionar vídeos para upload"`) with helper text: *"Vídeos curtos (30s–1 min) são comprimidos automaticamente para 720p MP4 (até 25 MB) e aparecem primeiro na galeria."*
     - Queue rows showing `"Comprimindo 45%..."` / `"Enviando..."` / error + dismiss.
     - Added videos list with thumbnail (`posterUrl` + Play icon overlay, or dark placeholder + Play icon), order label (`Vídeo 1`, `Vídeo 2`, ...), up/down reorder buttons, and remove button.
     - Fallback manual URL input when `!uploadEnabled`.
   - Include `videos: form.videos` in `onSubmit` payload and compute orphan cleanup across `images` + `collectVideoUrls(form.videos)`.

2. In `AdminDashboard.tsx` (`handleConfirmDelete`):
   - Collect `deletedMedia = [...pendingDelete.images, ...(pendingDelete.videos ?? []).flatMap((v) => (v.posterUrl ? [v.url, v.posterUrl] : [v.url]))]` and pass to `deletePropertyImages(deletedMedia)`.

- [ ] **Step 4: Run tests to verify they pass**

Run:
```powershell
npx vitest run src/components/admin/PropertyFormModal.test.tsx src/components/admin/AdminPage.test.tsx
```
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/admin/PropertyFormModal.tsx src/components/admin/PropertyFormModal.test.tsx src/components/admin/AdminDashboard.tsx src/components/admin/AdminPage.test.tsx
git commit -m "feat(admin): add video compression upload queue, ordering, and R2 cleanup"
```

---

### Task 6: Public Gallery (Videos First, Inline Play, Lightbox) & Card Badge

**Files:**
- Modify: `src/components/PropertyDetails.tsx`
- Modify: `src/components/PropertyCard.tsx`
- Test: `src/components/PropertyDetails.test.tsx`
- Test: `src/components/PropertyCard.test.tsx`

**Interfaces:**
- Consumes: `Property.videos?: PropertyVideo[]` from `src/types/property.ts`.

- [ ] **Step 1: Write failing tests in `PropertyDetails.test.tsx` and `PropertyCard.test.tsx`**

In `src/components/PropertyDetails.test.tsx`:
- When `property.videos` has 2 videos and `property.images` has 2 photos:
  - Videos appear first in the gallery (hero slot 0 is video 1 with Play button and `posterUrl`, thumbnail slot 1 is video 2 with Play overlay).
  - No `<video>` element is mounted before the user clicks Play (no eager download / no autoplay).
  - Clicking Play on the hero video mounts an inline `<video controls playsInline>` with `src={video1.url}` and `poster={video1.posterUrl}`.
  - Clicking a lateral video thumbnail opens the Lightbox on that index with a `<video controls playsInline>` player.
  - Navigating in the Lightbox from a video to a photo unmounts the `<video>` and renders the `<img>`.

In `src/components/PropertyCard.test.tsx`:
- When `property.videos` has at least 1 video, renders a `"Vídeo"` badge on the card while keeping the card carousel strictly photo-only (`property.images`).
- When `property.videos` is empty or undefined, does not render the `"Vídeo"` badge.

- [ ] **Step 2: Run tests to verify they fail**

Run:
```powershell
npx vitest run src/components/PropertyDetails.test.tsx src/components/PropertyCard.test.tsx
```
Expected: FAIL.

- [ ] **Step 3: Implement gallery & Lightbox in `PropertyDetails.tsx` and badge in `PropertyCard.tsx`**

1. In `PropertyDetails.tsx`:
   - Import `Play` from `lucide-react`.
   - Build unified gallery list:
     ```ts
     type GalleryItem =
       | { kind: 'video'; url: string; posterUrl?: string }
       | { kind: 'image'; url: string }

     const galleryItems: GalleryItem[] = [
       ...(property.videos ?? []).map(
         (video): GalleryItem => ({
           kind: 'video',
           url: video.url,
           posterUrl: video.posterUrl,
         }),
       ),
       ...property.images.map(
         (url): GalleryItem => ({
           kind: 'image',
           url,
         }),
       ),
     ]
     ```
   - Add `const [playingInlineIndex, setPlayingInlineIndex] = useState<number | null>(null)` (reset to `null` when `activeSlide` changes or when Lightbox opens).
   - **Desktop Hero (slot 0):**
     - If `galleryItems[0]?.kind === 'video'`:
       - When `playingInlineIndex === 0`: render `<video controls autoPlay playsInline poster={item.posterUrl} src={item.url} className="h-full w-full bg-black object-contain" />` plus a subtle expand button (`aria-label="Abrir vídeo em tela cheia"`) that sets `playingInlineIndex(null)` and `setLightboxIndex(0)`.
       - Otherwise: render a button (`aria-label="Reproduzir vídeo 1"`) showing `posterUrl` (or dark fallback) + centered Play circle icon + `"Vídeo"` pill. Clicking sets `setPlayingInlineIndex(0)`.
   - **Desktop Lateral Thumbnails (indices 1..4):**
     - If `item.kind === 'video'`, render `posterUrl` (or dark fallback) + centered Play circle overlay (`aria-hidden="true"`), clicking opens Lightbox at `idx + 1`.
   - **Mobile Carousel:**
     - Iterate over `galleryItems`. For video slides, show thumbnail + Play button; tapping plays inline (`playingInlineIndex === idx`), and scrolling to another slide clears `playingInlineIndex`.
   - **Lightbox:**
     - Iterate/navigate over `galleryItems` (updating keyboard `ArrowLeft`/`ArrowRight`, swipe, and counter `{lightboxIndex + 1} / {galleryItems.length}`).
     - When `activeItem.kind === 'video'`, render `<m.video key={activeItem.url} controls autoPlay playsInline poster={activeItem.posterUrl} src={activeItem.url} onClick={(e) => e.stopPropagation()} className="pointer-events-auto max-h-full max-w-full rounded-xl bg-black object-contain outline-1 -outline-offset-1 outline-white/10" />`.
   - Keep `"Mostrar todas as fotos"` when there are no videos, and `"Mostrar todas as mídias"` when videos exist.

2. In `PropertyCard.tsx`:
   - Import `Play` from `lucide-react`.
   - Next to the `"Venda"` badge at top-left, wrap badges in a `flex items-center gap-1.5` container and conditionally render:
     ```tsx
     {(property.videos?.length ?? 0) > 0 && (
       <span className="inline-flex items-center gap-1 rounded-full bg-[#1E1E40]/85 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-white uppercase shadow-xs backdrop-blur">
         <Play className="h-3 w-3 fill-current" aria-hidden="true" />
         Vídeo
       </span>
     )}
     ```

- [ ] **Step 4: Run full test suite, typecheck, lint, and build**

Run:
```powershell
npx vitest run; npm run build; npm run lint
```
Expected: All tests PASS, TypeScript + Vite build succeeds, oxlint passes with 0 errors.

- [ ] **Step 5: Commit**

```powershell
git add src/components/PropertyDetails.tsx src/components/PropertyDetails.test.tsx src/components/PropertyCard.tsx src/components/PropertyCard.test.tsx
git commit -m "feat(ui): display property videos first in gallery with inline/lightbox playback and card badge"
```
