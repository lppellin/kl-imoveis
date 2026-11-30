// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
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

afterEach(() => {
  vi.useRealTimers()
})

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

  it('rejects unauthenticated, tampered, expired, unsupported MIME, and oversized uploads', async () => {
    const { env, put } = createMockEnv()

    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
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

    // Advance clock past 24h TTL to verify expired token rejection
    vi.advanceTimersByTime((TOKEN_TTL_SECONDS + 1) * 1000)
    const expiredForm = new FormData()
    expiredForm.append('file', new File([new Uint8Array([1, 2, 3])], 'sala.webp', { type: 'image/webp' }))
    const expiredRes = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: expiredForm,
      }),
      env,
    )
    expect(expiredRes.status).toBe(401)
    expect(put).not.toHaveBeenCalled()
  })

  it('deletes only keys belonging to PUBLIC_BASE_URL and ignores external URLs and path traversal', async () => {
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
            'https://cdn.kelwim.com.br//leading-slash.webp',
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
