# Cloudflare R2 Image Optimization & Upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable multi-file property photo uploads in the admin panel with client-side Full HD WebP compression (`<= 1 MB`) stored in Cloudflare R2 via an authenticated Cloudflare Worker, while keeping the external URL input and adding Cloudflare Pages SPA fallback.

**Architecture:** An isolated Cloudflare Worker (`workers/r2-upload/`) handles admin login (`POST /auth/login` issuing a 24-hour HMAC-SHA256 token via Web Crypto API), authenticated image uploads (`POST /images` via native R2 binding `env.BUCKET.put`), and batch cleanup (`DELETE /images` filtering strictly to `PUBLIC_BASE_URL`). In the Vite React SPA, `browser-image-compression` optimizes selected/dropped photos in a Web Worker before upload, `adminAuth.ts` supports Worker tokens with local fallback when `VITE_UPLOAD_WORKER_URL` is unset, and `PropertyFormModal.tsx` / `AdminDashboard.tsx` manage upload queues, external URLs, and safe R2 cleanup on save, cancel, and property deletion.

**Tech Stack:** React 19, TypeScript, Vite 8, Tailwind CSS 4, `browser-image-compression`, Cloudflare Workers + R2 Binding (Web Crypto API), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-30-r2-image-optimization-design.md`

## Global Constraints

- Client-side compression target: `maxWidthOrHeight: 1920`, `fileType: 'image/webp'`, `maxSizeMB: 0.8`, `initialQuality: 0.82`, `useWebWorker: true`, hard ceiling `<= 1_048_576` bytes (1 MB).
- Worker upload validation: allowed MIME types `image/webp`, `image/jpeg`, `image/png`; max body size `1_572_864` bytes (1.5 MB).
- Admin HMAC-SHA256 token TTL: **24 hours** (`86400` seconds), stored in `sessionStorage`, never exposing Worker secrets in the frontend bundle.
- Keep the existing external URL photo input in `PropertyFormModal.tsx` alongside multi-file upload.
- Local dev fallback when `VITE_UPLOAD_WORKER_URL` is empty: `adminAuth.ts` falls back to `VITE_ADMIN_USER`/`VITE_ADMIN_PASS`, upload dropzone shows a disabled notice, and external URL input continues working.
- R2 deletion (`DELETE /images`) is strictly best-effort and never blocks or reverts confirmed Supabase operations; external URLs not matching `PUBLIC_BASE_URL` are ignored.
- Preserve any pre-existing uncommitted user edits in unrelated files (such as `src/components/PropertyCard.tsx`); only stage files belonging to each task.

---

## File Structure

- Create `workers/r2-upload/src/index.ts` — Cloudflare Worker (`POST /auth/login`, `POST /images`, `DELETE /images`, CORS, Web Crypto HMAC-SHA256).
- Create `workers/r2-upload/src/index.test.ts` — Vitest unit tests (Node environment) for Worker auth, upload, delete, and CORS.
- Create `workers/r2-upload/wrangler.toml` — Wrangler config with R2 bucket binding and vars.
- Create `workers/r2-upload/package.json` — Worker scripts (`dev`, `deploy`, `typecheck`).
- Create `workers/r2-upload/tsconfig.json` — Isolated TypeScript config for the Worker.
- Create `workers/r2-upload/README.md` — Deployment and Cloudflare Pages setup guide.
- Create `src/utils/imageCompression.ts` + `src/utils/imageCompression.test.ts` — `browser-image-compression` wrapper with Full HD WebP settings and 1 MB hard limit.
- Modify `.env.example` — Add `VITE_UPLOAD_WORKER_URL=`.
- Modify `src/utils/adminAuth.ts` + `src/utils/adminAuth.test.ts` — Async `loginAdmin`, `getAdminToken`, Worker `/auth/login` + 24h token persistence + local fallback.
- Modify `src/components/admin/AdminLogin.tsx` — Async login submit with loading state and network error handling.
- Create `src/services/imageUploadService.ts` + `src/services/imageUploadService.test.ts` — `isUploadWorkerConfigured`, `uploadPropertyImage`, `deletePropertyImages`, `AdminSessionExpiredError`.
- Modify `src/components/admin/PropertyFormModal.tsx` + `src/components/admin/PropertyFormModal.test.tsx` — Multi-file drag-and-drop upload queue (concurrency 2), external URL input preserved, safe R2 cleanup on save/cancel.
- Modify `src/components/admin/AdminDashboard.tsx` + `src/components/admin/AdminPage.test.tsx` — Best-effort R2 image cleanup on property delete + async login test updates.
- Create `public/_redirects` — Cloudflare Pages SPA fallback (`/* /index.html 200`).

---

### Task 1: Cloudflare Worker (`workers/r2-upload/`) — Auth HMAC 24h, R2 Upload/Delete & CORS

**Files:**
- Create: `workers/r2-upload/src/index.ts`
- Create: `workers/r2-upload/src/index.test.ts`
- Create: `workers/r2-upload/wrangler.toml`
- Create: `workers/r2-upload/package.json`
- Create: `workers/r2-upload/tsconfig.json`
- Create: `workers/r2-upload/README.md`

**Interfaces:**
- Consumes: Web Crypto API (`crypto.subtle`, `crypto.randomUUID`), Cloudflare `R2Bucket` binding (`put`, `delete`).
- Produces:
  - `POST /auth/login` → `200 { token: string, expiresAt: number }` | `401 { error: string }`
  - `POST /images` (`Authorization: Bearer <token>`, `multipart/form-data` with `file`) → `201 { key: string, url: string }` | `400/401/413/415 { error: string }`
  - `DELETE /images` (`Authorization: Bearer <token>`, `{ urls: string[] }`) → `200 { deleted: number }` | `400/401 { error: string }`

- [ ] **Step 1: Write the failing Worker test suite**

Create `workers/r2-upload/src/index.test.ts`:

```ts
// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import worker, { TOKEN_TTL_SECONDS, type WorkerEnv } from './index'

function createMockEnv(overrides: Partial<WorkerEnv> = {}) {
  const put = vi.fn().mockResolvedValue(undefined)
  const del = vi.fn().mockResolvedValue(undefined)
  const env: WorkerEnv = {
    BUCKET: { put, delete: del },
    ADMIN_USER: 'admin',
    ADMIN_PASS: 'super-secret-pass',
    AUTH_SECRET: '0123456789abcdef0123456789abcdef',
    PUBLIC_BASE_URL: 'https://cdn.kelwim.com.br',
    ALLOWED_ORIGINS: 'http://localhost:5173,https://kelwim.com.br',
    ...overrides,
  }
  return { env, put, del }
}

async function loginAndGetToken(env: WorkerEnv): Promise<{ token: string; expiresAt: number }> {
  const req = new Request('https://worker.test/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:5173',
    },
    body: JSON.stringify({ username: 'admin', password: 'super-secret-pass' }),
  })
  const res = await worker.fetch(req, env)
  expect(res.status).toBe(200)
  return (await res.json()) as { token: string; expiresAt: number }
}

describe('r2-upload worker', () => {
  it('handles CORS preflight for allowed origins and omits header for disallowed origins', async () => {
    const { env } = createMockEnv()

    const allowedRes = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'OPTIONS',
        headers: { Origin: 'https://kelwim.com.br' },
      }),
      env,
    )
    expect(allowedRes.status).toBe(204)
    expect(allowedRes.headers.get('Access-Control-Allow-Origin')).toBe('https://kelwim.com.br')

    const blockedRes = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.example' },
      }),
      env,
    )
    expect(blockedRes.status).toBe(204)
    expect(blockedRes.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it('authenticates valid admin credentials with 24h token and rejects invalid ones', async () => {
    const { env } = createMockEnv()

    const badRes = await worker.fetch(
      new Request('https://worker.test/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'admin', password: 'wrong' }),
      }),
      env,
    )
    expect(badRes.status).toBe(401)

    const before = Date.now()
    const { token, expiresAt } = await loginAndGetToken(env)
    expect(token.split('.')).toHaveLength(2)
    expect(expiresAt).toBeGreaterThanOrEqual(before + (TOKEN_TTL_SECONDS - 5) * 1000)
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + (TOKEN_TTL_SECONDS + 5) * 1000)
  })

  it('uploads valid webp image to R2 with cache headers and returns public URL', async () => {
    const { env, put } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    const formData = new FormData()
    formData.append('file', new File([new Uint8Array([1, 2, 3, 4])], 'sala.webp', { type: 'image/webp' }))

    const res = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Origin: 'http://localhost:5173',
        },
        body: formData,
      }),
      env,
    )

    expect(res.status).toBe(201)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    const data = (await res.json()) as { key: string; url: string }
    expect(data.key).toMatch(/^properties\/\d{4}\/\d{2}\/[0-9a-f-]+\.webp$/)
    expect(data.url).toBe(`https://cdn.kelwim.com.br/${data.key}`)
    expect(put).toHaveBeenCalledWith(
      data.key,
      expect.any(ArrayBuffer),
      {
        httpMetadata: {
          contentType: 'image/webp',
          cacheControl: 'public, max-age=31536000, immutable',
        },
      },
    )
  })

  it('rejects unauthenticated, tampered, unsupported MIME, and oversized uploads', async () => {
    const { env, put } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    const unauthRes = await worker.fetch(
      new Request('https://worker.test/images', { method: 'POST' }),
      env,
    )
    expect(unauthRes.status).toBe(401)

    const tamperedRes = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}tampered` },
      }),
      env,
    )
    expect(tamperedRes.status).toBe(401)

    const badMimeForm = new FormData()
    badMimeForm.append('file', new File(['hello'], 'doc.txt', { type: 'text/plain' }))
    const badMimeRes = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: badMimeForm,
      }),
      env,
    )
    expect(badMimeRes.status).toBe(415)

    const bigForm = new FormData()
    bigForm.append('file', new File([new Uint8Array(1_600_000)], 'huge.webp', { type: 'image/webp' }))
    const bigRes = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: bigForm,
      }),
      env,
    )
    expect(bigRes.status).toBe(413)
    expect(put).not.toHaveBeenCalled()
  })

  it('deletes only keys belonging to PUBLIC_BASE_URL and ignores external URLs', async () => {
    const { env, del } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    const res = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          urls: [
            'https://cdn.kelwim.com.br/properties/2026/11/abc.webp',
            'https://images.unsplash.com/photo-123.jpg',
            'https://cdn.kelwim.com.br/properties/../secret.webp',
          ],
        }),
      }),
      env,
    )

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ deleted: 1 })
    expect(del).toHaveBeenCalledWith(['properties/2026/11/abc.webp'])
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run workers/r2-upload/src/index.test.ts`  
Expected: FAIL because `workers/r2-upload/src/index.ts` does not exist yet.

- [ ] **Step 3: Implement the Cloudflare Worker and config files**

Create `workers/r2-upload/src/index.ts`:

```ts
export interface R2PutOptions {
  httpMetadata?: {
    contentType?: string
    cacheControl?: string
  }
}

export interface R2BucketLike {
  put(key: string, value: ArrayBuffer, options?: R2PutOptions): Promise<unknown>
  delete(keys: string | string[]): Promise<void>
}

export interface WorkerEnv {
  BUCKET: R2BucketLike
  ADMIN_USER: string
  ADMIN_PASS: string
  AUTH_SECRET: string
  PUBLIC_BASE_URL: string
  ALLOWED_ORIGINS?: string
}

export const TOKEN_TTL_SECONDS = 86_400 // 24 hours
const MAX_UPLOAD_BYTES = 1_572_864 // 1.5 MB
const MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/')
    const padLength = (4 - (padded.length % 4)) % 4
    const binary = atob(padded + '='.repeat(padLength))
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i]
  }
  return diff === 0
}

async function constantTimeStringEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ])
  return constantTimeEqual(new Uint8Array(hashA), new Uint8Array(hashB))
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
}

async function signToken(username: string, secret: string): Promise<{ token: string; expiresAt: number }> {
  const iat = Math.floor(Date.now() / 1000)
  const exp = iat + TOKEN_TTL_SECONDS
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify({ sub: username, iat, exp })))
  const key = await importHmacKey(secret)
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64))
  return {
    token: `${payloadB64}.${toBase64Url(new Uint8Array(signature))}`,
    expiresAt: exp * 1000,
  }
}

async function verifyToken(token: string, secret: string): Promise<boolean> {
  const parts = token.split('.')
  if (parts.length !== 2) return false
  const [payloadB64, sigB64] = parts
  const providedSig = fromBase64Url(sigB64)
  if (!providedSig) return false

  const key = await importHmacKey(secret)
  const expectedSig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64)),
  )
  if (!constantTimeEqual(providedSig, expectedSig)) return false

  const payloadBytes = fromBase64Url(payloadB64)
  if (!payloadBytes) return false
  try {
    const payload = JSON.parse(decoder.decode(payloadBytes)) as { exp?: number }
    return typeof payload.exp === 'number' && payload.exp > Math.floor(Date.now() / 1000)
  } catch {
    return false
  }
}

function buildCorsHeaders(request: Request, env: WorkerEnv): Headers {
  const headers = new Headers()
  const origin = request.headers.get('Origin')
  if (!origin) return headers

  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  if (allowed.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Methods', 'POST, DELETE, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    headers.set('Access-Control-Max-Age', '86400')
    headers.set('Vary', 'Origin')
  }
  return headers
}

function jsonResponse(body: unknown, status: number, corsHeaders: Headers): Response {
  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  return new Response(JSON.stringify(body), { status, headers })
}

async function isAuthorized(request: Request, env: WorkerEnv): Promise<boolean> {
  const header = request.headers.get('Authorization') ?? ''
  if (!header.startsWith('Bearer ')) return false
  const token = header.slice('Bearer '.length).trim()
  if (!token || !env.AUTH_SECRET) return false
  return verifyToken(token, env.AUTH_SECRET)
}

function buildObjectKey(extension: string): string {
  const now = new Date()
  const year = String(now.getUTCFullYear())
  const month = String(now.getUTCMonth() + 1).padStart(2, '0')
  return `properties/${year}/${month}/${crypto.randomUUID()}.${extension}`
}

function extractOwnedKeys(urls: unknown, publicBaseUrl: string): string[] {
  if (!Array.isArray(urls)) return []
  const normalizedBase = publicBaseUrl.replace(/\/+$/, '') + '/'
  const keys: string[] = []
  for (const item of urls) {
    if (typeof item !== 'string' || !item.startsWith(normalizedBase)) continue
    const key = item.slice(normalizedBase.length)
    if (!key || key.includes('..') || key.startsWith('/')) continue
    keys.push(key)
  }
  return keys
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const corsHeaders = buildCorsHeaders(request, env)
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    const url = new URL(request.url)

    if (url.pathname === '/auth/login' && request.method === 'POST') {
      let payload: { username?: unknown; password?: unknown }
      try {
        payload = (await request.json()) as { username?: unknown; password?: unknown }
      } catch {
        return jsonResponse({ error: 'Credenciais inválidas.' }, 401, corsHeaders)
      }

      const username = typeof payload.username === 'string' ? payload.username.trim() : ''
      const password = typeof payload.password === 'string' ? payload.password : ''

      const [userOk, passOk] = await Promise.all([
        constantTimeStringEqual(username, (env.ADMIN_USER ?? '').trim()),
        constantTimeStringEqual(password, env.ADMIN_PASS ?? ''),
      ])

      if (!userOk || !passOk || !env.AUTH_SECRET) {
        return jsonResponse({ error: 'Usuário ou senha inválidos.' }, 401, corsHeaders)
      }

      const session = await signToken(username, env.AUTH_SECRET)
      return jsonResponse(session, 200, corsHeaders)
    }

    if (url.pathname === '/images' && request.method === 'POST') {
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

      const ext = MIME_TO_EXT[file.type]
      if (!ext) {
        return jsonResponse(
          { error: 'Formato não suportado. Envie imagens WebP, JPG ou PNG.' },
          415,
          corsHeaders,
        )
      }

      if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
        return jsonResponse(
          { error: 'Imagem excede o limite permitido de 1,5 MB.' },
          413,
          corsHeaders,
        )
      }

      const key = buildObjectKey(ext)
      await env.BUCKET.put(key, await file.arrayBuffer(), {
        httpMetadata: {
          contentType: file.type,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      })

      const publicBase = env.PUBLIC_BASE_URL.replace(/\/+$/, '')
      return jsonResponse({ key, url: `${publicBase}/${key}` }, 201, corsHeaders)
    }

    if (url.pathname === '/images' && request.method === 'DELETE') {
      if (!(await isAuthorized(request, env))) {
        return jsonResponse({ error: 'Sessão expirada ou não autorizada.' }, 401, corsHeaders)
      }

      let payload: { urls?: unknown }
      try {
        payload = (await request.json()) as { urls?: unknown }
      } catch {
        return jsonResponse({ error: 'Payload JSON inválido.' }, 400, corsHeaders)
      }

      const keys = extractOwnedKeys(payload.urls, env.PUBLIC_BASE_URL)
      if (keys.length > 0) {
        await env.BUCKET.delete(keys)
      }
      return jsonResponse({ deleted: keys.length }, 200, corsHeaders)
    }

    return jsonResponse({ error: 'Rota não encontrada.' }, 404, corsHeaders)
  },
}
```

Create `workers/r2-upload/wrangler.toml`:

```toml
name = "kelwim-imoveis-r2-upload"
main = "src/index.ts"
compatibility_date = "2026-11-01"

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "kelwim-imoveis-media"

[vars]
PUBLIC_BASE_URL = "https://pub-SEU_SUBDOMINIO.r2.dev"
ALLOWED_ORIGINS = "http://localhost:5173,https://SEU_DOMINIO.pages.dev"
```

Create `workers/r2-upload/package.json`:

```json
{
  "name": "kelwim-imoveis-r2-upload",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy"
  },
  "devDependencies": {
    "wrangler": "^4.0.0"
  }
}
```

Create `workers/r2-upload/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "lib": ["ES2023", "WebWorker"]
  },
  "include": ["src"]
}
```

Create `workers/r2-upload/README.md`:

```markdown
# Cloudflare Worker — Upload de Imagens R2 (Kelwim Imóveis)

## 1. Criar o bucket R2

```bash
cd workers/r2-upload
npm install
npx wrangler login
npx wrangler r2 bucket create kelwim-imoveis-media
```

No painel da Cloudflare → **R2** → `kelwim-imoveis-media` → **Settings**:
- Conecte um domínio customizado (ex.: `https://midia.seudominio.com.br`) **ou** ative o acesso público `r2.dev`.
- Atualize `PUBLIC_BASE_URL` e `ALLOWED_ORIGINS` em `workers/r2-upload/wrangler.toml`.

## 2. Configurar os secrets do Worker

```bash
npx wrangler secret put ADMIN_USER
npx wrangler secret put ADMIN_PASS
npx wrangler secret put AUTH_SECRET
```

> Dica: gere `AUTH_SECRET` com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## 3. Publicar o Worker

```bash
npm run deploy
```

Copie a URL publicada (ex.: `https://kelwim-imoveis-r2-upload.<sua-conta>.workers.dev`) e defina `VITE_UPLOAD_WORKER_URL` no `.env` local e nas variáveis de ambiente do **Cloudflare Pages**.
```

- [ ] **Step 4: Run Worker tests to verify they pass**

Run: `npx vitest run workers/r2-upload/src/index.test.ts`  
Expected: PASS (5 tests passing).

- [ ] **Step 5: Commit Task 1**

```bash
git add workers/r2-upload
git commit -m "feat(worker): add Cloudflare R2 upload worker with 24h HMAC auth"
```

---

### Task 2: Client-Side Image Compression (`src/utils/imageCompression.ts`)

**Files:**
- Modify: `package.json` (add `browser-image-compression`)
- Create: `src/utils/imageCompression.ts`
- Create: `src/utils/imageCompression.test.ts`

**Interfaces:**
- Consumes: `browser-image-compression`
- Produces:
  - `MAX_IMAGE_DIMENSION_PX = 1920`
  - `MAX_IMAGE_SIZE_BYTES = 1_048_576`
  - `export interface CompressedImageResult { file: File; originalSize: number; compressedSize: number }`
  - `export async function compressPropertyImage(file: File): Promise<CompressedImageResult>`

- [ ] **Step 1: Install `browser-image-compression`**

Run: `npm install browser-image-compression`  
Expected: Package added to `dependencies` in `package.json`.

- [ ] **Step 2: Write the failing compression tests**

Create `src/utils/imageCompression.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockImageCompression = vi.fn()

vi.mock('browser-image-compression', () => ({
  default: (...args: unknown[]) => mockImageCompression(...args),
}))

import {
  compressPropertyImage,
  MAX_IMAGE_DIMENSION_PX,
  MAX_IMAGE_SIZE_BYTES,
} from './imageCompression'

describe('compressPropertyImage', () => {
  beforeEach(() => {
    mockImageCompression.mockReset()
  })

  it('rejects non-image files before invoking compressor', async () => {
    const pdf = new File(['%PDF'], 'contrato.pdf', { type: 'application/pdf' })

    await expect(compressPropertyImage(pdf)).rejects.toThrow(
      /formato não suportado/i,
    )
    expect(mockImageCompression).not.toHaveBeenCalled()
  })

  it('compresses valid images to Full HD WebP under 1 MB', async () => {
    const original = new File([new Uint8Array(2_000_000)], 'fachada.jpg', {
      type: 'image/jpeg',
    })
    const compressedBlob = new File([new Uint8Array(320_000)], 'fachada.webp', {
      type: 'image/webp',
    })
    mockImageCompression.mockResolvedValueOnce(compressedBlob)

    const result = await compressPropertyImage(original)

    expect(mockImageCompression).toHaveBeenCalledWith(original, {
      maxSizeMB: 0.8,
      maxWidthOrHeight: MAX_IMAGE_DIMENSION_PX,
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: 0.82,
    })
    expect(result.file.type).toBe('image/webp')
    expect(result.file.name).toBe('fachada.webp')
    expect(result.originalSize).toBe(2_000_000)
    expect(result.compressedSize).toBe(320_000)
  })

  it('runs a second more aggressive pass if first pass exceeds 1 MB', async () => {
    const original = new File([new Uint8Array(5_000_000)], 'panorama.png', {
      type: 'image/png',
    })
    const firstPass = new File([new Uint8Array(1_200_000)], 'panorama.webp', {
      type: 'image/webp',
    })
    const secondPass = new File([new Uint8Array(700_000)], 'panorama.webp', {
      type: 'image/webp',
    })
    mockImageCompression
      .mockResolvedValueOnce(firstPass)
      .mockResolvedValueOnce(secondPass)

    const result = await compressPropertyImage(original)

    expect(mockImageCompression).toHaveBeenCalledTimes(2)
    expect(mockImageCompression).toHaveBeenLastCalledWith(firstPass, {
      maxSizeMB: 0.6,
      maxWidthOrHeight: MAX_IMAGE_DIMENSION_PX,
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: 0.72,
    })
    expect(result.compressedSize).toBe(700_000)
  })

  it('throws a clear error if image still exceeds 1 MB after second pass', async () => {
    const original = new File([new Uint8Array(8_000_000)], 'raw.png', {
      type: 'image/png',
    })
    const stillBig = new File([new Uint8Array(MAX_IMAGE_SIZE_BYTES + 10)], 'raw.webp', {
      type: 'image/webp',
    })
    mockImageCompression
      .mockResolvedValueOnce(stillBig)
      .mockResolvedValueOnce(stillBig)

    await expect(compressPropertyImage(original)).rejects.toThrow(/limite de 1 MB/i)
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/utils/imageCompression.test.ts`  
Expected: FAIL because `src/utils/imageCompression.ts` does not exist.

- [ ] **Step 4: Implement `src/utils/imageCompression.ts`**

Create `src/utils/imageCompression.ts`:

```ts
import imageCompression from 'browser-image-compression'

export const MAX_IMAGE_DIMENSION_PX = 1920
export const TARGET_IMAGE_SIZE_MB = 0.8
export const MAX_IMAGE_SIZE_BYTES = 1_048_576

export interface CompressedImageResult {
  file: File
  originalSize: number
  compressedSize: number
}

function toWebpFileName(originalName: string): string {
  const base = originalName.replace(/\.[^.]+$/, '') || 'imagem'
  return `${base}.webp`
}

export async function compressPropertyImage(
  file: File,
): Promise<CompressedImageResult> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Formato não suportado. Envie imagens JPG, PNG ou WebP.')
  }

  let compressed = await imageCompression(file, {
    maxSizeMB: TARGET_IMAGE_SIZE_MB,
    maxWidthOrHeight: MAX_IMAGE_DIMENSION_PX,
    useWebWorker: true,
    fileType: 'image/webp',
    initialQuality: 0.82,
  })

  if (compressed.size > MAX_IMAGE_SIZE_BYTES) {
    compressed = await imageCompression(compressed, {
      maxSizeMB: 0.6,
      maxWidthOrHeight: MAX_IMAGE_DIMENSION_PX,
      useWebWorker: true,
      fileType: 'image/webp',
      initialQuality: 0.72,
    })
  }

  if (compressed.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Não foi possível reduzir a imagem abaixo do limite de 1 MB.')
  }

  const normalizedFile = new File([compressed], toWebpFileName(file.name), {
    type: 'image/webp',
  })

  return {
    file: normalizedFile,
    originalSize: file.size,
    compressedSize: normalizedFile.size,
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/utils/imageCompression.test.ts`  
Expected: PASS (4 tests passing).

- [ ] **Step 6: Commit Task 2**

```bash
git add package.json package-lock.json src/utils/imageCompression.ts src/utils/imageCompression.test.ts
git commit -m "feat(images): add client-side Full HD WebP image compression utility"
```

---

### Task 3: Admin Auth with Worker Token (24h) & Fallback (`src/utils/adminAuth.ts`, `src/components/admin/AdminLogin.tsx`)

**Files:**
- Modify: `.env.example`
- Modify: `src/utils/adminAuth.ts`
- Modify: `src/utils/adminAuth.test.ts`
- Modify: `src/components/admin/AdminLogin.tsx`

**Interfaces:**
- Consumes: `VITE_UPLOAD_WORKER_URL`, `POST /auth/login` from Task 1.
- Produces:
  - `export const ADMIN_SESSION_KEY = 'kelwim_admin_authenticated'`
  - `export const ADMIN_TOKEN_SESSION_KEY = 'kelwim_admin_token_session'`
  - `export function getUploadWorkerUrl(): string`
  - `export function getAdminToken(): string | null`
  - `export function isAdminAuthenticated(): boolean`
  - `export async function loginAdmin(username: string, password: string): Promise<boolean>`
  - `export function logoutAdmin(): void`

- [ ] **Step 1: Update `.env.example` and write failing auth tests**

Update `.env.example` to include:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_ADMIN_USER=admin
VITE_ADMIN_PASS=admin
VITE_UPLOAD_WORKER_URL=
```

Update `src/utils/adminAuth.test.ts`:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ADMIN_SESSION_KEY,
  ADMIN_TOKEN_SESSION_KEY,
  getAdminToken,
  isAdminAuthenticated,
  loginAdmin,
  logoutAdmin,
  validateAdminCredentials,
} from './adminAuth'

describe('adminAuth', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('validates default admin/admin credentials in local fallback mode', () => {
    expect(validateAdminCredentials('admin', 'admin')).toBe(true)
    expect(validateAdminCredentials(' admin ', 'admin')).toBe(true)
    expect(validateAdminCredentials('admin', 'wrong')).toBe(false)
    expect(validateAdminCredentials('user', 'admin')).toBe(false)
  })

  it('persists local session in sessionStorage when Worker URL is not configured', async () => {
    expect(isAdminAuthenticated()).toBe(false)
    expect(await loginAdmin('admin', 'wrong')).toBe(false)
    expect(isAdminAuthenticated()).toBe(false)

    expect(await loginAdmin('admin', 'admin')).toBe(true)
    expect(window.sessionStorage.getItem(ADMIN_SESSION_KEY)).toBe('true')
    expect(isAdminAuthenticated()).toBe(true)
    expect(getAdminToken()).toBeNull()

    logoutAdmin()
    expect(isAdminAuthenticated()).toBe(false)
  })

  it('authenticates against Worker /auth/login and manages 24h token expiration', async () => {
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev/')
    const futureExp = Date.now() + 86_400_000
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ token: 'signed.token', expiresAt: futureExp }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    expect(await loginAdmin('admin', 'secret')).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://upload.kelwim.workers.dev/auth/login',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(getAdminToken()).toBe('signed.token')
    expect(isAdminAuthenticated()).toBe(true)

    // Expired token clears session
    window.sessionStorage.setItem(
      ADMIN_TOKEN_SESSION_KEY,
      JSON.stringify({ token: 'expired.token', expiresAt: Date.now() - 1000 }),
    )
    expect(getAdminToken()).toBeNull()
    expect(isAdminAuthenticated()).toBe(false)
  })

  it('returns false on Worker 401 and throws on network failure', async () => {
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Usuário ou senha inválidos.' }), {
        status: 401,
      }),
    )

    expect(await loginAdmin('admin', 'wrong')).toBe(false)
    expect(isAdminAuthenticated()).toBe(false)

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Failed to fetch'))
    await expect(loginAdmin('admin', 'secret')).rejects.toThrow(
      /não foi possível conectar/i,
    )
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/adminAuth.test.ts`  
Expected: FAIL because `ADMIN_TOKEN_SESSION_KEY` / `getAdminToken` / async Worker login are not implemented yet.

- [ ] **Step 3: Implement `src/utils/adminAuth.ts` and update `src/components/admin/AdminLogin.tsx`**

Update `src/utils/adminAuth.ts`:

```ts
export const ADMIN_SESSION_KEY = 'kelwim_admin_authenticated'
export const ADMIN_TOKEN_SESSION_KEY = 'kelwim_admin_token_session'

interface AdminTokenSession {
  token: string
  expiresAt: number
}

export function getUploadWorkerUrl(): string {
  return (import.meta.env.VITE_UPLOAD_WORKER_URL ?? '').trim().replace(/\/+$/, '')
}

function getExpectedCredentials(): { username: string; password: string } {
  const username = (import.meta.env.VITE_ADMIN_USER ?? 'admin').trim() || 'admin'
  const password = import.meta.env.VITE_ADMIN_PASS ?? 'admin'
  return { username, password }
}

export function validateAdminCredentials(
  username: string,
  password: string,
): boolean {
  const expected = getExpectedCredentials()
  return username.trim() === expected.username && password === expected.password
}

export function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null
  const raw = window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<AdminTokenSession>
    if (
      typeof parsed.token === 'string' &&
      parsed.token.length > 0 &&
      typeof parsed.expiresAt === 'number' &&
      parsed.expiresAt > Date.now()
    ) {
      return parsed.token
    }
  } catch {
    // Malformed session entry
  }
  window.sessionStorage.removeItem(ADMIN_TOKEN_SESSION_KEY)
  return null
}

export function isAdminAuthenticated(): boolean {
  if (typeof window === 'undefined') return false
  if (getUploadWorkerUrl()) {
    return getAdminToken() !== null
  }
  return window.sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true'
}

export async function loginAdmin(
  username: string,
  password: string,
): Promise<boolean> {
  const workerUrl = getUploadWorkerUrl()
  if (!workerUrl) {
    if (!validateAdminCredentials(username, password)) {
      return false
    }
    window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')
    return true
  }

  let response: Response
  try {
    response = await fetch(`${workerUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    })
  } catch {
    throw new Error('Não foi possível conectar ao servidor de autenticação.')
  }

  if (response.status === 401) {
    return false
  }
  if (!response.ok) {
    throw new Error('Erro ao autenticar no painel administrativo.')
  }

  const data = (await response.json()) as Partial<AdminTokenSession>
  if (typeof data.token !== 'string' || typeof data.expiresAt !== 'number') {
    throw new Error('Resposta de autenticação inválida.')
  }

  window.sessionStorage.setItem(
    ADMIN_TOKEN_SESSION_KEY,
    JSON.stringify({ token: data.token, expiresAt: data.expiresAt }),
  )
  window.sessionStorage.setItem(ADMIN_SESSION_KEY, 'true')
  return true
}

export function logoutAdmin(): void {
  if (typeof window === 'undefined') return
  window.sessionStorage.removeItem(ADMIN_SESSION_KEY)
  window.sessionStorage.removeItem(ADMIN_TOKEN_SESSION_KEY)
}
```

Update `src/components/admin/AdminLogin.tsx`:
- Add `const [submitting, setSubmitting] = useState(false)`
- Make `handleSubmit` async, `await loginAdmin(username, password)`, catch errors into `setError(...)`, and disable the submit button with label `{submitting ? 'Entrando...' : 'Entrar'}`.

- [ ] **Step 4: Run auth and AdminPage tests**

Run: `npx vitest run src/utils/adminAuth.test.ts src/components/admin/AdminPage.test.tsx`  
Expected: PASS (note: if `AdminPage.test.tsx` checks `screen.getByRole('alert')` synchronously right after clicking `Entrar`, update that assertion to `await screen.findByRole('alert')` since `loginAdmin` is now async).

- [ ] **Step 5: Commit Task 3**

```bash
git add .env.example src/utils/adminAuth.ts src/utils/adminAuth.test.ts src/components/admin/AdminLogin.tsx src/components/admin/AdminPage.test.tsx
git commit -m "feat(auth): support Worker 24h HMAC token login with local fallback"
```

---

### Task 4: Image Upload Service (`src/services/imageUploadService.ts`)

**Files:**
- Create: `src/services/imageUploadService.ts`
- Create: `src/services/imageUploadService.test.ts`

**Interfaces:**
- Consumes: `getUploadWorkerUrl`, `getAdminToken`, `logoutAdmin` from `src/utils/adminAuth.ts`.
- Produces:
  - `export class AdminSessionExpiredError extends Error`
  - `export interface UploadedImageResult { key: string; url: string }`
  - `export function isUploadWorkerConfigured(): boolean`
  - `export async function uploadPropertyImage(file: File): Promise<UploadedImageResult>`
  - `export async function deletePropertyImages(urls: string[]): Promise<void>`

- [ ] **Step 1: Write the failing upload service tests**

Create `src/services/imageUploadService.test.ts`:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ADMIN_TOKEN_SESSION_KEY } from '../utils/adminAuth'
import {
  AdminSessionExpiredError,
  deletePropertyImages,
  isUploadWorkerConfigured,
  uploadPropertyImage,
} from './imageUploadService'

function setValidToken(token = 'valid.token') {
  window.sessionStorage.setItem(
    ADMIN_TOKEN_SESSION_KEY,
    JSON.stringify({ token, expiresAt: Date.now() + 86_400_000 }),
  )
}

describe('imageUploadService', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('reports whether VITE_UPLOAD_WORKER_URL is configured', () => {
    expect(isUploadWorkerConfigured()).toBe(false)
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
    expect(isUploadWorkerConfigured()).toBe(true)
  })

  it('uploads compressed file via FormData with Bearer token', async () => {
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev/')
    setValidToken('my.jwt')

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          key: 'properties/2026/11/a.webp',
          url: 'https://cdn.kelwim.com.br/properties/2026/11/a.webp',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const file = new File([new Uint8Array([1, 2, 3])], 'foto.webp', {
      type: 'image/webp',
    })
    const result = await uploadPropertyImage(file)

    expect(result).toEqual({
      key: 'properties/2026/11/a.webp',
      url: 'https://cdn.kelwim.com.br/properties/2026/11/a.webp',
    })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://upload.kelwim.workers.dev/images')
    expect(init?.method).toBe('POST')
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer my.jwt')
    expect(init?.body).toBeInstanceOf(FormData)
  })

  it('clears session and throws AdminSessionExpiredError on 401', async () => {
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
    setValidToken('stale.token')
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Sessão expirada.' }), { status: 401 }),
    )

    const file = new File([new Uint8Array([1])], 'foto.webp', { type: 'image/webp' })
    await expect(uploadPropertyImage(file)).rejects.toBeInstanceOf(
      AdminSessionExpiredError,
    )
    expect(window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)).toBeNull()
  })

  it('deletes images in best-effort mode without throwing on network error', async () => {
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', 'https://upload.kelwim.workers.dev')
    setValidToken('valid.token')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'))

    await expect(
      deletePropertyImages(['https://cdn.kelwim.com.br/properties/2026/11/a.webp']),
    ).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith(
      'https://upload.kelwim.workers.dev/images',
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ Authorization: 'Bearer valid.token' }),
      }),
    )
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/services/imageUploadService.test.ts`  
Expected: FAIL because `src/services/imageUploadService.ts` does not exist.

- [ ] **Step 3: Implement `src/services/imageUploadService.ts`**

Create `src/services/imageUploadService.ts`:

```ts
import {
  getAdminToken,
  getUploadWorkerUrl,
  logoutAdmin,
} from '../utils/adminAuth'

export class AdminSessionExpiredError extends Error {
  constructor(
    message = 'Sua sessão expirou. Faça login novamente para enviar fotos.',
  ) {
    super(message)
    this.name = 'AdminSessionExpiredError'
  }
}

export interface UploadedImageResult {
  key: string
  url: string
}

export function isUploadWorkerConfigured(): boolean {
  return getUploadWorkerUrl().length > 0
}

export async function uploadPropertyImage(
  file: File,
): Promise<UploadedImageResult> {
  const workerUrl = getUploadWorkerUrl()
  if (!workerUrl) {
    throw new Error('Upload direto para R2 não está configurado neste ambiente.')
  }

  const token = getAdminToken()
  if (!token) {
    logoutAdmin()
    throw new AdminSessionExpiredError()
  }

  const formData = new FormData()
  formData.append('file', file)

  let response: Response
  try {
    response = await fetch(`${workerUrl}/images`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    })
  } catch {
    throw new Error('Falha de rede ao enviar a imagem.')
  }

  if (response.status === 401) {
    logoutAdmin()
    throw new AdminSessionExpiredError()
  }

  if (!response.ok) {
    let errorMessage = 'Não foi possível enviar a imagem.'
    try {
      const body = (await response.json()) as { error?: string }
      if (body.error) errorMessage = body.error
    } catch {
      // Keep default error message
    }
    throw new Error(errorMessage)
  }

  return (await response.json()) as UploadedImageResult
}

export async function deletePropertyImages(urls: string[]): Promise<void> {
  const workerUrl = getUploadWorkerUrl()
  if (!workerUrl || urls.length === 0) return

  const token = getAdminToken()
  if (!token) return

  try {
    await fetch(`${workerUrl}/images`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ urls }),
    })
  } catch {
    // Best-effort cleanup; never block confirmed DB operations
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/services/imageUploadService.test.ts`  
Expected: PASS (4 tests passing).

- [ ] **Step 5: Commit Task 4**

```bash
git add src/services/imageUploadService.ts src/services/imageUploadService.test.ts
git commit -m "feat(images): add R2 image upload and best-effort cleanup service"
```

---

### Task 5: Admin Photo Upload UI, R2 Lifecycle Cleanup & Cloudflare Pages SPA Fallback

**Files:**
- Modify: `src/components/admin/PropertyFormModal.tsx`
- Modify: `src/components/admin/PropertyFormModal.test.tsx`
- Modify: `src/components/admin/AdminDashboard.tsx`
- Modify: `src/components/admin/AdminPage.test.tsx`
- Create: `public/_redirects`

**Interfaces:**
- Consumes:
  - `compressPropertyImage` from `src/utils/imageCompression.ts`
  - `isUploadWorkerConfigured`, `uploadPropertyImage`, `deletePropertyImages` from `src/services/imageUploadService.ts`
- Produces:
  - Multi-file upload UI (file picker + drag-and-drop, max 2 concurrent uploads, per-file status/error queue) + secondary external URL input in `PropertyFormModal.tsx`
  - Safe R2 cleanup on modal save (removed URLs), modal cancel (newly uploaded URLs), and property delete (`AdminDashboard.tsx`)
  - `public/_redirects` for Cloudflare Pages SPA routing

- [ ] **Step 1: Add failing UI and lifecycle tests**

In `src/components/admin/PropertyFormModal.test.tsx`, mock `../../utils/imageCompression` and `../../services/imageUploadService` and add tests for:
1. Multi-file upload compresses and uploads files, appends returned URLs to `form.images`, disables `Salvar imóvel` while uploading, and submits them alongside external URLs.
2. Partial batch failure keeps successful uploads and shows an error item with a dismiss button for the failed file.
3. Removing a saved photo during edit only calls `deletePropertyImages([removedUrl])` **after** `onSubmit` succeeds; canceling the modal after uploading a new photo calls `deletePropertyImages([newlyUploadedUrl])` without deleting original photos.
4. When `isUploadWorkerConfigured()` returns `false`, displays the disabled upload notice while keeping the external URL input usable.

In `src/components/admin/AdminPage.test.tsx`, spy on `deletePropertyImages` and verify it is called with the deleted property's images after confirming deletion.

- [ ] **Step 2: Run tests to verify the new cases fail**

Run: `npx vitest run src/components/admin/PropertyFormModal.test.tsx src/components/admin/AdminPage.test.tsx`  
Expected: FAIL on the newly added upload/cleanup assertions.

- [ ] **Step 3: Implement upload UI & lifecycle cleanup in `PropertyFormModal.tsx`, `AdminDashboard.tsx`, and `public/_redirects`**

In `src/components/admin/PropertyFormModal.tsx`:
- Add `Upload` icon from `lucide-react`.
- Track:
  - `initialImagesRef = useRef<string[]>(property ? [...property.images] : [])`
  - `uploadedInSessionRef = useRef<string[]>([])`
  - `uploadQueue` state: `Array<{ id: string; name: string; status: 'compressing' | 'uploading' | 'error'; error?: string }>`
  - `isDragging` state for drag-and-drop highlight.
- Implement `handleFilesSelected(fileList: FileList | File[])`:
  - Creates queue entries and processes files with a simple concurrency limit of 2 (`compressPropertyImage(file)` → status `'uploading'` → `uploadPropertyImage(compressed.file)` → append `url` to `form.images` & `uploadedInSessionRef.current`, remove from queue; on error, mark entry `status: 'error'` with `err.message`).
- Compute `hasActiveUploads = uploadQueue.some((item) => item.status !== 'error')`.
- Disable `Salvar imóvel` while `submitting || hasActiveUploads` (showing `'Enviando fotos...'` when `hasActiveUploads`).
- In `handleSubmit`: after `await onSubmit(payload)` succeeds, compute `removedUrls = [...new Set([...initialImagesRef.current, ...uploadedInSessionRef.current])].filter((url) => !payload.images.includes(url))` and call `void deletePropertyImages(removedUrls)` (and clear `uploadedInSessionRef.current = []`).
- Implement `handleClose()`: if `uploadedInSessionRef.current.length > 0`, call `void deletePropertyImages(uploadedInSessionRef.current)` before `onClose()`. Use `handleClose` on both the X button and `Cancelar` button.
- Render the **Fotos** section with:
  1. Drag-and-drop zone + `<input id="prop-image-files" type="file" accept="image/jpeg,image/png,image/webp" multiple />` (disabled with clear notice if `!isUploadWorkerConfigured()`).
  2. Queue list showing active `Comprimindo...` / `Enviando...` states and error rows with a dismiss button (`aria-label="Dispensar erro"`).
  3. Existing secondary URL input (`Ou adicionar por URL externa`, keeping `id="prop-new-image-url"`, label `URL da foto`, and button `Adicionar foto`).
  4. Existing ordered photo list (`Subir foto`, `Descer foto`, `Remover foto`).

In `src/components/admin/AdminDashboard.tsx`:
- In `handleConfirmDelete`, capture `const imagesToDelete = [...pendingDelete.images]` before deleting; after `await deleteProperty(pendingDelete.id)` succeeds, call `void deletePropertyImages(imagesToDelete)`.

Create `public/_redirects`:

```
/* /index.html 200
```

- [ ] **Step 4: Run full verification suite**

Run: `npx vitest run && npm run lint && npm run build`  
Expected: All frontend + Worker tests PASS, `oxlint` passes with 0 errors, and `tsc -b && vite build` succeeds cleanly.

- [ ] **Step 5: Commit Task 5**

```bash
git add public/_redirects src/components/admin/PropertyFormModal.tsx src/components/admin/PropertyFormModal.test.tsx src/components/admin/AdminDashboard.tsx src/components/admin/AdminPage.test.tsx
git commit -m "feat(admin): add multi-file R2 photo upload, compression queue, cleanup, and SPA redirects"
```
