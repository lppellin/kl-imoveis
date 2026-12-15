// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import worker, { TOKEN_TTL_SECONDS, type WorkerEnv } from './index'
import type { D1DatabaseLike, PropertyRow } from './properties'

function createMockD1(initialRows: PropertyRow[] = []) {
  const rows = new Map<string, PropertyRow>()
  for (const row of initialRows) {
    rows.set(row.id, { ...row })
  }

  const db: D1DatabaseLike = {
    prepare(sql: string) {
      let bindings: unknown[] = []
      const normalized = sql.replace(/\s+/g, ' ').trim().toUpperCase()

      const statement = {
        bind(...values: unknown[]) {
          bindings = values
          return statement
        },
        async all<T = unknown>() {
          const list = Array.from(rows.values()).sort((a, b) =>
            b.created_at.localeCompare(a.created_at),
          )
          if (normalized.includes('WHERE IS_HIDDEN = 0')) {
            return { results: list.filter((r) => r.is_hidden === 0) as T[] }
          }
          return { results: list as T[] }
        },
        async first<T = unknown>() {
          if (normalized.startsWith('SELECT') && normalized.includes('WHERE ID = ?')) {
            const id = String(bindings[0])
            const found = rows.get(id)
            return (found ? { ...found } : null) as T | null
          }
          if (
            normalized.startsWith('SELECT') &&
            normalized.includes('WHERE CODE = ?') &&
            normalized.includes('IS_HIDDEN = 0')
          ) {
            const code = String(bindings[0]).toLowerCase()
            const found = Array.from(rows.values()).find(
              (row) => row.code.toLowerCase() === code && row.is_hidden === 0,
            )
            return (found ? { ...found } : null) as T | null
          }
          return null
        },
        async run() {
          if (normalized.startsWith('INSERT INTO PROPERTIES')) {
            const [
              id,
              code,
              title,
              headline,
              type,
              purpose,
              neighborhood,
              city,
              state,
              area_m2,
              built_area_m2,
              land_area_m2,
              suites,
              bedrooms,
              bathrooms,
              parking_spaces,
              furnished_status,
              iptu,
              price,
              images,
              videos,
              description,
              latitude,
              longitude,
              is_hidden,
              created_at,
              updated_at,
            ] = bindings as [
              string,
              string,
              string,
              string | null,
              PropertyRow['type'],
              PropertyRow['purpose'],
              string,
              string,
              string,
              number,
              number | null,
              number | null,
              number | null,
              number,
              number,
              number,
              string | null,
              number | null,
              number,
              string,
              string,
              string | null,
              number | null,
              number | null,
              number,
              string,
              string,
            ]

            for (const existing of rows.values()) {
              if (existing.code === code) {
                throw new Error('D1_ERROR: UNIQUE constraint failed: properties.code')
              }
            }

            rows.set(id, {
              id,
              code,
              title,
              headline,
              type,
              purpose,
              neighborhood,
              city,
              state,
              area_m2,
              built_area_m2,
              land_area_m2,
              suites,
              bedrooms,
              bathrooms,
              parking_spaces,
              furnished_status,
              iptu,
              price,
              images,
              videos,
              description,
              latitude,
              longitude,
              is_hidden,
              created_at,
              updated_at,
            })
            return { success: true, meta: { changes: 1 } }
          }

          if (normalized.startsWith('UPDATE PROPERTIES SET')) {
            const [
              code,
              title,
              headline,
              type,
              purpose,
              neighborhood,
              city,
              state,
              area_m2,
              built_area_m2,
              land_area_m2,
              suites,
              bedrooms,
              bathrooms,
              parking_spaces,
              furnished_status,
              iptu,
              price,
              images,
              videos,
              description,
              latitude,
              longitude,
              is_hidden,
              updated_at,
              id,
            ] = bindings as [
              string,
              string,
              string | null,
              PropertyRow['type'],
              PropertyRow['purpose'],
              string,
              string,
              string,
              number,
              number | null,
              number | null,
              number | null,
              number,
              number,
              number,
              string | null,
              number | null,
              number,
              string,
              string,
              string | null,
              number | null,
              number | null,
              number,
              string,
              string,
            ]

            const current = rows.get(id)
            if (!current) {
              return { success: true, meta: { changes: 0 } }
            }

            for (const existing of rows.values()) {
              if (existing.id !== id && existing.code === code) {
                throw new Error('D1_ERROR: UNIQUE constraint failed: properties.code')
              }
            }

            rows.set(id, {
              ...current,
              code,
              title,
              headline,
              type,
              purpose,
              neighborhood,
              city,
              state,
              area_m2,
              built_area_m2,
              land_area_m2,
              suites,
              bedrooms,
              bathrooms,
              parking_spaces,
              furnished_status,
              iptu,
              price,
              images,
              videos,
              description,
              latitude,
              longitude,
              is_hidden,
              updated_at,
            })
            return { success: true, meta: { changes: 1 } }
          }

          if (normalized.startsWith('DELETE FROM PROPERTIES WHERE ID = ?')) {
            const id = String(bindings[0])
            const deleted = rows.delete(id)
            return { success: true, meta: { changes: deleted ? 1 : 0 } }
          }

          throw new Error(`Unexpected SQL in mock D1: ${sql}`)
        },
      }

      return statement
    },
  }

  return { db, rows }
}

const SAMPLE_PROPERTY_PAYLOAD = {
  code: 'KL-500',
  title: 'Casa moderna',
  headline: 'Casa moderna no Centro',
  type: 'Casa' as const,
  purpose: 'Venda' as const,
  neighborhood: 'Centro',
  city: 'Balneário Camboriú',
  state: 'sc',
  areaM2: 200,
  builtAreaM2: 180,
  landAreaM2: 320,
  suites: 1,
  bedrooms: 3,
  bathrooms: 2,
  parkingSpaces: 2,
  furnishedStatus: 'Mobiliado',
  iptu: 150,
  price: 980000,
  images: ['https://cdn.kelwim.com.br/properties/2026/12/a.webp'],
  description: 'Casa ampla com quintal.',
  latitude: -26.9906,
  longitude: -48.6348,
  isHidden: false,
}

function createMockEnv(
  overrides: Partial<WorkerEnv> = {},
  initialRows: PropertyRow[] = [],
) {
  const put = vi.fn().mockResolvedValue(undefined)
  const del = vi.fn().mockResolvedValue(undefined)
  const { db, rows } = createMockD1(initialRows)
  const env: WorkerEnv = {
    BUCKET: { put, delete: del },
    DB: db,
    ADMIN_USER: 'admin',
    ADMIN_PASS: 'super-secret-pass',
    AUTH_SECRET: '0123456789abcdef0123456789abcdef',
    PUBLIC_BASE_URL: 'https://cdn.kelwim.com.br',
    ALLOWED_ORIGINS: 'http://localhost:5173,https://kelwim.com.br',
    ...overrides,
  }
  return { env, put, del, rows }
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

describe('kelwim-imoveis worker', () => {
  it('handles CORS preflight for allowed origins with full CRUD methods and omits header for disallowed origins', async () => {
    const { env } = createMockEnv()

    const allowedRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'OPTIONS',
        headers: { Origin: 'https://kelwim.com.br' },
      }),
      env,
    )
    expect(allowedRes.status).toBe(204)
    expect(allowedRes.headers.get('Access-Control-Allow-Origin')).toBe('https://kelwim.com.br')
    expect(allowedRes.headers.get('Access-Control-Allow-Methods')).toBe(
      'GET, POST, PUT, DELETE, OPTIONS',
    )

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

    const webpHeader = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ])
    const formData = new FormData()
    formData.append('file', new File([webpHeader], 'sala.webp', { type: 'image/webp' }))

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

  it('lists only visible properties publicly with cache headers, and all properties on authenticated admin route', async () => {
    const { env } = createMockEnv({}, [
      {
        id: 'id-visible',
        code: 'KL-101',
        title: 'Casa Visível',
        headline: null,
        type: 'Casa',
        purpose: 'Venda',
        neighborhood: 'Centro',
        city: 'Itajaí',
        state: 'SC',
        area_m2: 150,
        built_area_m2: 120,
        land_area_m2: 300,
        suites: 1,
        bedrooms: 3,
        bathrooms: 2,
        parking_spaces: 2,
        furnished_status: null,
        iptu: null,
        price: 750000,
        images: '["https://cdn.kelwim.com.br/a.webp"]',
        description: null,
        latitude: -26.9,
        longitude: -48.6,
        is_hidden: 0,
        created_at: '2026-12-01T10:00:00.000Z',
        updated_at: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 'id-hidden',
        code: 'KL-102',
        title: 'Casa Oculta',
        headline: null,
        type: 'Casa',
        purpose: 'Venda',
        neighborhood: 'Fazenda',
        city: 'Itajaí',
        state: 'SC',
        area_m2: 200,
        built_area_m2: null,
        land_area_m2: null,
        suites: null,
        bedrooms: 3,
        bathrooms: 2,
        parking_spaces: 1,
        furnished_status: null,
        iptu: null,
        price: 820000,
        images: '[]',
        description: null,
        latitude: null,
        longitude: null,
        is_hidden: 1,
        created_at: '2026-12-02T10:00:00.000Z',
        updated_at: '2026-12-02T10:00:00.000Z',
      },
    ])

    const publicRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'GET',
        headers: { Origin: 'https://kelwim.com.br' },
      }),
      env,
    )
    expect(publicRes.status).toBe(200)
    expect(publicRes.headers.get('Cache-Control')).toBe('public, max-age=60, s-maxage=300')
    expect(publicRes.headers.get('Access-Control-Allow-Origin')).toBe('https://kelwim.com.br')
    const publicList = (await publicRes.json()) as Array<{
      id: string
      code: string
      images: string[]
      isHidden: boolean
      latitude?: number
      longitude?: number
    }>
    expect(publicList).toHaveLength(1)
    expect(publicList[0]).toMatchObject({
      id: 'id-visible',
      code: 'KL-101',
      images: ['https://cdn.kelwim.com.br/a.webp'],
      isHidden: false,
      latitude: -26.9,
      longitude: -48.6,
    })

    const unauthAdminRes = await worker.fetch(
      new Request('https://worker.test/admin/properties', { method: 'GET' }),
      env,
    )
    expect(unauthAdminRes.status).toBe(401)

    const { token } = await loginAndGetToken(env)
    const adminRes = await worker.fetch(
      new Request('https://worker.test/admin/properties', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
    )
    expect(adminRes.status).toBe(200)
    expect(adminRes.headers.get('Cache-Control')).toBe('no-store')
    const adminList = (await adminRes.json()) as Array<{ id: string; isHidden: boolean }>
    expect(adminList).toHaveLength(2)
    expect(adminList[0]).toMatchObject({ id: 'id-hidden', isHidden: true })
    expect(adminList[1]).toMatchObject({ id: 'id-visible', isHidden: false })
  })

  it('supports authenticated D1 CRUD (POST, PUT, DELETE) with validation, 409 duplicate code, and 404', async () => {
    const { env } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    // Unauthenticated POST rejected
    const unauthPost = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(SAMPLE_PROPERTY_PAYLOAD),
      }),
      env,
    )
    expect(unauthPost.status).toBe(401)

    // Invalid payload rejected with 400
    const badPost = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...SAMPLE_PROPERTY_PAYLOAD, price: -10 }),
      }),
      env,
    )
    expect(badPost.status).toBe(400)

    // Create valid property
    const createRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(SAMPLE_PROPERTY_PAYLOAD),
      }),
      env,
    )
    expect(createRes.status).toBe(201)
    const created = (await createRes.json()) as {
      id: string
      code: string
      state: string
      price: number
    }
    expect(created.id).toBeTruthy()
    expect(created.code).toBe('KL-500')
    expect(created.state).toBe('SC')

    // Duplicate code -> 409
    const dupRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(SAMPLE_PROPERTY_PAYLOAD),
      }),
      env,
    )
    expect(dupRes.status).toBe(409)
    expect(await dupRes.json()).toEqual({
      error: 'Já existe um imóvel cadastrado com este código.',
    })

    // Update property
    const updateRes = await worker.fetch(
      new Request(`https://worker.test/properties/${created.id}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          title: 'Casa Atualizada',
          price: 1050000,
          isHidden: true,
        }),
      }),
      env,
    )
    expect(updateRes.status).toBe(200)
    expect(await updateRes.json()).toMatchObject({
      id: created.id,
      title: 'Casa Atualizada',
      price: 1050000,
      isHidden: true,
    })

    // Update non-existent -> 404
    const missingPut = await worker.fetch(
      new Request('https://worker.test/properties/non-existent-id', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(SAMPLE_PROPERTY_PAYLOAD),
      }),
      env,
    )
    expect(missingPut.status).toBe(404)

    // Delete property
    const deleteRes = await worker.fetch(
      new Request(`https://worker.test/properties/${created.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
    )
    expect(deleteRes.status).toBe(200)
    expect(await deleteRes.json()).toEqual({ deleted: true })

    // Delete again -> 404
    const missingDelete = await worker.fetch(
      new Request(`https://worker.test/properties/${created.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
    )
    expect(missingDelete.status).toBe(404)
  })

  it('rate limits POST /auth/login via LOGIN_RATE_LIMITER and sets no-store + nosniff headers', async () => {
    const limit = vi
      .fn()
      .mockResolvedValueOnce({ success: true })
      .mockResolvedValueOnce({ success: false })
    const { env } = createMockEnv({ LOGIN_RATE_LIMITER: { limit } })

    const okRes = await worker.fetch(
      new Request('https://worker.test/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.10',
        },
        body: JSON.stringify({ username: 'admin', password: 'super-secret-pass' }),
      }),
      env,
    )
    expect(okRes.status).toBe(200)
    expect(okRes.headers.get('Cache-Control')).toBe('no-store')
    expect(okRes.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(limit).toHaveBeenCalledWith({ key: 'login:203.0.113.10' })

    const blockedRes = await worker.fetch(
      new Request('https://worker.test/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.10',
        },
        body: JSON.stringify({ username: 'admin', password: 'super-secret-pass' }),
      }),
      env,
    )
    expect(blockedRes.status).toBe(429)
    expect(blockedRes.headers.get('Cache-Control')).toBe('no-store')
    expect(blockedRes.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })

  it('rejects spoofed image uploads whose magic bytes do not match declared MIME', async () => {
    const { env, put } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    const spoofedForm = new FormData()
    spoofedForm.append(
      'file',
      new File(['<svg onload=alert(1)></svg>'], 'evil.webp', { type: 'image/webp' }),
    )

    const res = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: spoofedForm,
      }),
      env,
    )
    expect(res.status).toBe(415)
    expect(put).not.toHaveBeenCalled()
  })

  it('rejects unsafe image URLs and oversized property fields, and safely handles malformed IDs and D1 failures', async () => {
    const { env } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    const badUrlRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          images: ['javascript:alert(1)'],
        }),
      }),
      env,
    )
    expect(badUrlRes.status).toBe(400)

    const dataUrlRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          images: ['data:image/png;base64,AAAA'],
        }),
      }),
      env,
    )
    expect(dataUrlRes.status).toBe(400)

    const malformedIdRes = await worker.fetch(
      new Request('https://worker.test/properties/%E0%A4%A', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          Origin: 'http://localhost:5173',
        },
      }),
      env,
    )
    expect(malformedIdRes.status).toBe(400)
    expect(malformedIdRes.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    expect(malformedIdRes.headers.get('X-Content-Type-Options')).toBe('nosniff')

    const failingDb: D1DatabaseLike = {
      prepare() {
        throw new Error('SQLITE_INTERNAL_SECRET_DETAIL')
      },
    }
    const { env: failingEnv } = createMockEnv({ DB: failingDb })
    const errRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'GET',
        headers: { Origin: 'http://localhost:5173' },
      }),
      failingEnv,
    )
    expect(errRes.status).toBe(500)
    expect(errRes.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173')
    expect(errRes.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(await errRes.json()).toEqual({ error: 'Erro interno do servidor.' })
  })

  it('serves /robots.txt and /sitemap.xml using SITE_URL and visible D1 properties', async () => {
    const { env } = createMockEnv(
      { SITE_URL: 'https://kelwimlongoimoveis.com.br' },
      [
        {
          id: 'id-visible',
          code: 'KL-101',
          title: 'Casa Visível',
          headline: null,
          type: 'Casa',
          purpose: 'Venda',
          neighborhood: 'Centro',
          city: 'Itajaí',
          state: 'SC',
          area_m2: 150,
          built_area_m2: 120,
          land_area_m2: 300,
          suites: 1,
          bedrooms: 3,
          bathrooms: 2,
          parking_spaces: 2,
          furnished_status: null,
          iptu: null,
          price: 750000,
          images: '["https://cdn.kelwim.com.br/a.webp"]',
          description: null,
          latitude: -26.9,
          longitude: -48.6,
          is_hidden: 0,
          created_at: '2026-12-01T10:00:00.000Z',
          updated_at: '2026-12-01T10:00:00.000Z',
        },
        {
          id: 'id-hidden',
          code: 'KL-102',
          title: 'Casa Oculta',
          headline: null,
          type: 'Casa',
          purpose: 'Venda',
          neighborhood: 'Fazenda',
          city: 'Itajaí',
          state: 'SC',
          area_m2: 200,
          built_area_m2: null,
          land_area_m2: null,
          suites: null,
          bedrooms: 3,
          bathrooms: 2,
          parking_spaces: 1,
          furnished_status: null,
          iptu: null,
          price: 820000,
          images: '[]',
          description: null,
          latitude: null,
          longitude: null,
          is_hidden: 1,
          created_at: '2026-12-02T10:00:00.000Z',
          updated_at: '2026-12-02T10:00:00.000Z',
        },
      ],
    )

    const robotsRes = await worker.fetch(new Request('https://worker.test/robots.txt'), env)
    expect(robotsRes.status).toBe(200)
    expect(robotsRes.headers.get('Content-Type')).toContain('text/plain')
    const robotsText = await robotsRes.text()
    expect(robotsText).toContain('Sitemap: https://kelwimlongoimoveis.com.br/sitemap.xml')

    const sitemapRes = await worker.fetch(new Request('https://worker.test/sitemap.xml'), env)
    expect(sitemapRes.status).toBe(200)
    expect(sitemapRes.headers.get('Content-Type')).toContain('application/xml')
    const sitemapXml = await sitemapRes.text()
    expect(sitemapXml).toContain('<loc>https://kelwimlongoimoveis.com.br/imoveis</loc>')
    expect(sitemapXml).toContain('<loc>https://kelwimlongoimoveis.com.br/imovel/KL-101</loc>')
    expect(sitemapXml).not.toContain('KL-102')
  })

  it('rewrites SPA HTML from ASSETS for /imovel/:code (200 with GA4, 404 when missing/hidden) and handles unknown routes by Accept', async () => {
    const templateHtml =
      '<!doctype html><html lang="pt-BR"><head><title>Default</title><meta name="description" content="Default desc" /></head><body><div id="root"></div></body></html>'
    const assetsFetch = vi.fn(async () => {
      return new Response(templateHtml, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    })

    const { env } = createMockEnv(
      {
        ASSETS: { fetch: assetsFetch },
        SITE_URL: 'https://kelwimlongoimoveis.com.br',
        GA_MEASUREMENT_ID: 'G-TEST1234',
      } as Partial<WorkerEnv>,
      [
        {
          id: 'id-visible',
          code: 'KL-101',
          title: 'Casa Visível',
          headline: 'Casa Frente Mar',
          type: 'Casa',
          purpose: 'Venda',
          neighborhood: 'Centro',
          city: 'Itajaí',
          state: 'SC',
          area_m2: 150,
          built_area_m2: 120,
          land_area_m2: 300,
          suites: 1,
          bedrooms: 3,
          bathrooms: 2,
          parking_spaces: 2,
          furnished_status: null,
          iptu: null,
          price: 750000,
          images: '["https://cdn.kelwim.com.br/a.webp"]',
          description: null,
          latitude: -26.9,
          longitude: -48.6,
          is_hidden: 0,
          created_at: '2026-12-01T10:00:00.000Z',
          updated_at: '2026-12-01T10:00:00.000Z',
        },
        {
          id: 'id-hidden',
          code: 'KL-102',
          title: 'Casa Oculta',
          headline: null,
          type: 'Casa',
          purpose: 'Venda',
          neighborhood: 'Fazenda',
          city: 'Itajaí',
          state: 'SC',
          area_m2: 200,
          built_area_m2: null,
          land_area_m2: null,
          suites: null,
          bedrooms: 3,
          bathrooms: 2,
          parking_spaces: 1,
          furnished_status: null,
          iptu: null,
          price: 820000,
          images: '[]',
          description: null,
          latitude: null,
          longitude: null,
          is_hidden: 1,
          created_at: '2026-12-02T10:00:00.000Z',
          updated_at: '2026-12-02T10:00:00.000Z',
        },
      ],
    )

    const propertyRes = await worker.fetch(new Request('https://worker.test/imovel/KL-101'), env)
    expect(propertyRes.status).toBe(200)
    expect(propertyRes.headers.get('Content-Type')).toContain('text/html')
    const propertyHtml = await propertyRes.text()
    expect(propertyHtml).toContain('<title>Casa Frente Mar — Centro, Itajaí | Kelwim Longo Imóveis</title>')
    expect(propertyHtml).toContain('https://www.googletagmanager.com/gtag/js?id=G-TEST1234')
    expect(propertyHtml).toContain('send_page_view:false')

    const hiddenPropertyRes = await worker.fetch(new Request('https://worker.test/imovel/KL-102'), env)
    expect(hiddenPropertyRes.status).toBe(404)
    expect(hiddenPropertyRes.headers.get('Content-Type')).toContain('text/html')
    expect(await hiddenPropertyRes.text()).toContain('noindex, nofollow')

    const missingPropertyRes = await worker.fetch(new Request('https://worker.test/imovel/KL-999'), env)
    expect(missingPropertyRes.status).toBe(404)
    expect(missingPropertyRes.headers.get('Content-Type')).toContain('text/html')
    expect(await missingPropertyRes.text()).toContain('noindex, nofollow')

    const unknownHtmlRes = await worker.fetch(
      new Request('https://worker.test/rota-desconhecida', {
        headers: { Accept: 'text/html,application/xhtml+xml' },
      }),
      env,
    )
    expect(unknownHtmlRes.status).toBe(404)
    expect(unknownHtmlRes.headers.get('Content-Type')).toContain('text/html')
    expect(await unknownHtmlRes.text()).toContain('noindex, nofollow')

    const unknownJsonRes = await worker.fetch(
      new Request('https://worker.test/rota-desconhecida', {
        headers: { Accept: 'application/json' },
      }),
      env,
    )
    expect(unknownJsonRes.status).toBe(404)
    expect(unknownJsonRes.headers.get('Content-Type')).toContain('application/json')
    expect(await unknownJsonRes.json()).toEqual({ error: 'Rota não encontrada.' })
  })

  it('enforces properties/ prefix and max URL count on DELETE /images', async () => {
    const { env, del } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    // Rejects > 100 URLs
    const tooMany = Array.from(
      { length: 101 },
      (_, i) => `https://cdn.kelwim.com.br/properties/2026/12/${i}.webp`,
    )
    const overLimitRes = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ urls: tooMany }),
      }),
      env,
    )
    expect(overLimitRes.status).toBe(400)
    expect(del).not.toHaveBeenCalled()

    // Ignores keys outside properties/ prefix
    const mixedRes = await worker.fetch(
      new Request('https://worker.test/images', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          urls: [
            'https://cdn.kelwim.com.br/other-folder/file.webp',
            'https://cdn.kelwim.com.br/properties/2026/12/ok.webp',
          ],
        }),
      }),
      env,
    )
    expect(mixedRes.status).toBe(200)
    expect(await mixedRes.json()).toEqual({ deleted: 1 })
    expect(del).toHaveBeenCalledWith(['properties/2026/12/ok.webp'])
  })

  it('persists, validates, and updates property videos via POST, GET, and PUT', async () => {
    const { env } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    const sampleVideos = [
      {
        url: 'https://cdn.example.com/properties/videos/2026/12/a.mp4',
        posterUrl: 'https://cdn.example.com/properties/2026/12/a.webp',
      },
    ]

    // POST with videos stores and returns videos on POST, GET /properties, and GET /admin/properties
    const createWithVideosRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          code: 'KL-VID-1',
          videos: sampleVideos,
        }),
      }),
      env,
    )
    expect(createWithVideosRes.status).toBe(201)
    const createdWithVideos = (await createWithVideosRes.json()) as {
      id: string
      videos: Array<{ url: string; posterUrl?: string }>
    }
    expect(createdWithVideos.videos).toEqual(sampleVideos)

    const publicListRes = await worker.fetch(
      new Request('https://worker.test/properties', { method: 'GET' }),
      env,
    )
    expect(publicListRes.status).toBe(200)
    const publicList = (await publicListRes.json()) as Array<{
      id: string
      videos: Array<{ url: string; posterUrl?: string }>
    }>
    expect(publicList.find((p) => p.id === createdWithVideos.id)?.videos).toEqual(sampleVideos)

    const adminListRes = await worker.fetch(
      new Request('https://worker.test/admin/properties', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      }),
      env,
    )
    expect(adminListRes.status).toBe(200)
    const adminList = (await adminListRes.json()) as Array<{
      id: string
      videos: Array<{ url: string; posterUrl?: string }>
    }>
    expect(adminList.find((p) => p.id === createdWithVideos.id)?.videos).toEqual(sampleVideos)

    // POST without videos returns videos: []
    const createWithoutVideosRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          code: 'KL-VID-2',
        }),
      }),
      env,
    )
    expect(createWithoutVideosRes.status).toBe(201)
    const createdWithoutVideos = (await createWithoutVideosRes.json()) as {
      videos: Array<{ url: string; posterUrl?: string }>
    }
    expect(createdWithoutVideos.videos).toEqual([])

    // POST rejects > 10 videos with 400
    const elevenVideos = Array.from({ length: 11 }, (_, i) => ({
      url: `https://cdn.example.com/properties/videos/2026/12/${i}.mp4`,
    }))
    const tooManyVideosRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          code: 'KL-VID-3',
          videos: elevenVideos,
        }),
      }),
      env,
    )
    expect(tooManyVideosRes.status).toBe(400)

    // POST rejects non-http(s) video URL with 400
    const badVideoUrlRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          code: 'KL-VID-4',
          videos: [{ url: 'javascript:alert(1)' }],
        }),
      }),
      env,
    )
    expect(badVideoUrlRes.status).toBe(400)

    // POST rejects non-http(s) posterUrl with 400
    const badPosterUrlRes = await worker.fetch(
      new Request('https://worker.test/properties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          code: 'KL-VID-5',
          videos: [
            {
              url: 'https://cdn.example.com/properties/videos/2026/12/ok.mp4',
              posterUrl: 'data:image/webp;base64,AAAA',
            },
          ],
        }),
      }),
      env,
    )
    expect(badPosterUrlRes.status).toBe(400)

    // PUT updates videos
    const updatedVideos = [
      { url: 'https://cdn.example.com/properties/videos/2026/12/b.mp4' },
    ]
    const updateRes = await worker.fetch(
      new Request(`https://worker.test/properties/${createdWithVideos.id}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...SAMPLE_PROPERTY_PAYLOAD,
          code: 'KL-VID-1',
          videos: updatedVideos,
        }),
      }),
      env,
    )
    expect(updateRes.status).toBe(200)
    const updatedProperty = (await updateRes.json()) as {
      id: string
      videos: Array<{ url: string; posterUrl?: string }>
    }
    expect(updatedProperty.videos).toEqual(updatedVideos)
  })

  it('uploads valid mp4 video via POST /videos to R2 with cache headers and returns public URL', async () => {
    const { env, put } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    // ISO Base Media File Format header: box size (20 bytes) + 'ftyp' + 'isom'
    const mp4Header = new Uint8Array([
      0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
      0x00, 0x00, 0x02, 0x00, 0x69, 0x73, 0x6f, 0x6d,
    ])
    const formData = new FormData()
    formData.append('file', new File([mp4Header], 'tour.mp4', { type: 'video/mp4' }))

    const res = await worker.fetch(
      new Request('https://worker.test/videos', {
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
    expect(data.key).toMatch(/^properties\/videos\/\d{4}\/\d{2}\/.+\.mp4$/)
    expect(data.url).toBe(`https://cdn.kelwim.com.br/${data.key}`)
    expect(put).toHaveBeenCalledWith(
      data.key,
      expect.any(ArrayBuffer),
      {
        httpMetadata: {
          contentType: 'video/mp4',
          cacheControl: 'public, max-age=31536000, immutable',
        },
      },
    )
  })

  it('rejects POST /videos when unauthenticated, non-MP4 MIME, invalid magic bytes, or oversized (>25 MB)', async () => {
    const { env, put } = createMockEnv()
    const { token } = await loginAndGetToken(env)

    // Unauthenticated -> 401
    const unauthRes = await worker.fetch(
      new Request('https://worker.test/videos', { method: 'POST' }),
      env,
    )
    expect(unauthRes.status).toBe(401)

    // Non-multipart / missing file -> 400
    const missingFileRes = await worker.fetch(
      new Request('https://worker.test/videos', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: new FormData(),
      }),
      env,
    )
    expect(missingFileRes.status).toBe(400)

    // Empty MP4 -> 413
    const emptyForm = new FormData()
    emptyForm.append('file', new File([], 'empty.mp4', { type: 'video/mp4' }))
    const emptyRes = await worker.fetch(
      new Request('https://worker.test/videos', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: emptyForm,
      }),
      env,
    )
    expect(emptyRes.status).toBe(413)

    // Non-MP4 MIME -> 415
    const webmForm = new FormData()
    webmForm.append('file', new File([new Uint8Array(16)], 'tour.webm', { type: 'video/webm' }))
    const webmRes = await worker.fetch(
      new Request('https://worker.test/videos', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: webmForm,
      }),
      env,
    )
    expect(webmRes.status).toBe(415)

    // video/mp4 MIME with invalid magic bytes -> 415
    const spoofedForm = new FormData()
    spoofedForm.append(
      'file',
      new File(['not-an-mp4-video-header'], 'fake.mp4', { type: 'video/mp4' }),
    )
    const spoofedRes = await worker.fetch(
      new Request('https://worker.test/videos', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: spoofedForm,
      }),
      env,
    )
    expect(spoofedRes.status).toBe(415)

    // Exceeding 25 MB (26_214_400 bytes) -> 413
    const oversizedFile = new File([new Uint8Array(20)], 'huge.mp4', { type: 'video/mp4' })
    Object.defineProperty(oversizedFile, 'size', { value: 26_214_401 })
    const oversizedReq = new Request('https://worker.test/videos', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    vi.spyOn(oversizedReq, 'formData').mockResolvedValue({
      get: (name: string) => (name === 'file' ? oversizedFile : null),
    } as unknown as FormData)

    const oversizedRes = await worker.fetch(oversizedReq, env)
    expect(oversizedRes.status).toBe(413)
    expect(put).not.toHaveBeenCalled()
  })

  it('deletes both properties/videos/* and properties/* poster keys via DELETE /images', async () => {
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
            'https://cdn.kelwim.com.br/properties/videos/2026/12/tour.mp4',
            'https://cdn.kelwim.com.br/properties/2026/12/poster.webp',
          ],
        }),
      }),
      env,
    )

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ deleted: 2 })
    expect(del).toHaveBeenCalledWith([
      'properties/videos/2026/12/tour.mp4',
      'properties/2026/12/poster.webp',
    ])
  })
})
