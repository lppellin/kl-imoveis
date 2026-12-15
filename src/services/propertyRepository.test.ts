import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Property } from '../types/property'
import { ADMIN_TOKEN_SESSION_KEY } from '../utils/adminAuth'
import { AdminSessionExpiredError } from './imageUploadService'
import {
  createProperty,
  deleteProperty,
  FALLBACK_STORAGE_KEY,
  getFallbackPropertiesSnapshot,
  listAdminProperties,
  listProperties,
  resetFallbackProperties,
  updateProperty,
  type PropertyInput,
} from './propertyRepository'

const SAMPLE_INPUT: PropertyInput = {
  code: 'KL-999',
  title: 'Casa Teste',
  headline: 'Casa Teste em BC',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Centro',
  city: 'Balneário Camboriú',
  state: 'SC',
  areaM2: 180,
  builtAreaM2: 150,
  landAreaM2: 300,
  suites: 1,
  bedrooms: 3,
  bathrooms: 2,
  parkingSpaces: 2,
  furnishedStatus: 'Mobiliado',
  iptu: 120,
  price: 950000,
  images: ['https://example.com/1.jpg'],
  description: 'Descrição teste',
  latitude: -26.9906,
  longitude: -48.6348,
}

function storeValidAdminToken(token = 'signed.admin.token') {
  window.sessionStorage.setItem(
    ADMIN_TOKEN_SESSION_KEY,
    JSON.stringify({ token, expiresAt: Date.now() + 86_400_000 }),
  )
}

describe('propertyRepository', () => {
  beforeEach(() => {
    resetFallbackProperties()
    window.sessionStorage.clear()
    vi.unstubAllEnvs()
    vi.stubEnv('VITE_API_URL', '')
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
    vi.restoreAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.stubEnv('VITE_API_URL', '')
    vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
    vi.restoreAllMocks()
  })

  it('supports full CRUD in local fallback when API URL is empty', async () => {
    const initial = await listProperties('')
    expect(initial.length).toBeGreaterThan(0)

    const adminInitial = await listAdminProperties('')
    expect(adminInitial.length).toBe(initial.length)

    const created = await createProperty(SAMPLE_INPUT, '')
    expect(created.id).toBeTruthy()
    expect(created.code).toBe('KL-999')

    const afterCreate = await listProperties('')
    expect(afterCreate[0].code).toBe('KL-999')

    const updated = await updateProperty(
      created.id,
      { ...SAMPLE_INPUT, title: 'Casa Editada', price: 990000 },
      '',
    )
    expect(updated.title).toBe('Casa Editada')
    expect(updated.price).toBe(990000)

    await deleteProperty(created.id, '')
    const afterDelete = await listProperties('')
    expect(afterDelete.find((p) => p.id === created.id)).toBeUndefined()
  })

  it('rejects duplicate property code in fallback mode', async () => {
    await expect(
      createProperty({ ...SAMPLE_INPUT, code: 'kl-101' }, ''),
    ).rejects.toThrow('Já existe um imóvel cadastrado com este código.')
  })

  it('persists fallback CRUD changes in localStorage across reads/reloads', async () => {
    await createProperty(SAMPLE_INPUT, '')

    const stored = window.localStorage.getItem(FALLBACK_STORAGE_KEY)
    expect(stored).toContain('KL-999')

    const snapshot = getFallbackPropertiesSnapshot()
    expect(snapshot[0].code).toBe('KL-999')
  })

  it('fetches public properties from GET /properties and admin properties from GET /admin/properties with Bearer token', async () => {
    const sampleProperty: Property = { id: 'uuid-1', ...SAMPLE_INPUT }
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([sampleProperty]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ ...sampleProperty, isHidden: true }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )

    const publicList = await listProperties('https://api.kelwim.test')
    expect(publicList).toEqual([sampleProperty])
    expect(fetchMock).toHaveBeenNthCalledWith(1, 'https://api.kelwim.test/properties')

    storeValidAdminToken('my.token')
    const adminList = await listAdminProperties('https://api.kelwim.test')
    expect(adminList).toEqual([{ ...sampleProperty, isHidden: true }])
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://api.kelwim.test/admin/properties',
      expect.objectContaining({
        headers: { Authorization: 'Bearer my.token' },
      }),
    )
  })

  it('sends POST, PUT, DELETE to Worker API with Bearer token and maps 409/401 errors', async () => {
    storeValidAdminToken('my.token')
    const created: Property = { id: 'uuid-created', ...SAMPLE_INPUT, isHidden: false }

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(created), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: 'Já existe um imóvel cadastrado com este código.' }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...created, title: 'Editada' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ deleted: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Sessão expirada.' }), { status: 401 }),
      )

    const createdRes = await createProperty(SAMPLE_INPUT, 'https://api.kelwim.test')
    expect(createdRes).toEqual(created)
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://api.kelwim.test/properties',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Authorization: 'Bearer my.token',
        }),
      }),
    )

    await expect(
      createProperty(SAMPLE_INPUT, 'https://api.kelwim.test'),
    ).rejects.toThrow('Já existe um imóvel cadastrado com este código.')

    const updatedRes = await updateProperty(
      created.id,
      { ...SAMPLE_INPUT, title: 'Editada' },
      'https://api.kelwim.test',
    )
    expect(updatedRes.title).toBe('Editada')
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      `https://api.kelwim.test/properties/${created.id}`,
      expect.objectContaining({ method: 'PUT' }),
    )

    await deleteProperty(created.id, 'https://api.kelwim.test')
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      `https://api.kelwim.test/properties/${created.id}`,
      expect.objectContaining({ method: 'DELETE' }),
    )

    await expect(
      deleteProperty(created.id, 'https://api.kelwim.test'),
    ).rejects.toBeInstanceOf(AdminSessionExpiredError)
    expect(window.sessionStorage.getItem(ADMIN_TOKEN_SESSION_KEY)).toBeNull()
  })

  it('throws AdminSessionExpiredError without calling fetch when admin token is missing', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
    await expect(
      listAdminProperties('https://api.kelwim.test'),
    ).rejects.toBeInstanceOf(AdminSessionExpiredError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fetches same-origin /properties when VITE_API_URL="/"', async () => {
    vi.stubEnv('VITE_API_URL', '/')
    const sampleProperty: Property = { id: 'uuid-same-origin', ...SAMPLE_INPUT }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify([sampleProperty]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    const result = await listProperties()
    expect(result).toEqual([sampleProperty])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith('/properties')
  })

  it('normalizes, preserves, and cleanly clones videos on createProperty and updateProperty', async () => {
    const inputVideos = [
      {
        url: '  https://cdn.example.com/properties/videos/2026/12/a.mp4  ',
        posterUrl: '  https://cdn.example.com/properties/2026/12/a.webp  ',
      },
      {
        url: '   ',
        posterUrl: 'https://cdn.example.com/properties/2026/12/ignored.webp',
      },
      {
        url: 'https://cdn.example.com/properties/videos/2026/12/b.mp4',
        posterUrl: '   ',
      },
    ]

    const created = await createProperty(
      {
        ...SAMPLE_INPUT,
        code: 'KL-VID-REPO',
        videos: inputVideos,
      },
      '',
    )

    expect(created.videos).toEqual([
      {
        url: 'https://cdn.example.com/properties/videos/2026/12/a.mp4',
        posterUrl: 'https://cdn.example.com/properties/2026/12/a.webp',
      },
      {
        url: 'https://cdn.example.com/properties/videos/2026/12/b.mp4',
      },
    ])

    // Mutating returned array/objects must not corrupt stored fallback state
    created.videos![0].url = 'https://mutated.example.com/x.mp4'
    created.videos!.push({ url: 'https://mutated.example.com/y.mp4' })

    const snapshotAfterCreate = getFallbackPropertiesSnapshot()
    const storedAfterCreate = snapshotAfterCreate.find((p) => p.id === created.id)
    expect(storedAfterCreate?.videos).toEqual([
      {
        url: 'https://cdn.example.com/properties/videos/2026/12/a.mp4',
        posterUrl: 'https://cdn.example.com/properties/2026/12/a.webp',
      },
      {
        url: 'https://cdn.example.com/properties/videos/2026/12/b.mp4',
      },
    ])

    // Update videos and verify normalization & cloning
    const updated = await updateProperty(
      created.id,
      {
        ...SAMPLE_INPUT,
        code: 'KL-VID-REPO',
        videos: [
          { url: '  https://cdn.example.com/properties/videos/2026/12/c.mp4  ' },
          { url: '' },
        ],
      },
      '',
    )
    expect(updated.videos).toEqual([
      { url: 'https://cdn.example.com/properties/videos/2026/12/c.mp4' },
    ])

    updated.videos![0].url = 'https://mutated.example.com/z.mp4'
    const snapshotAfterUpdate = getFallbackPropertiesSnapshot()
    expect(snapshotAfterUpdate.find((p) => p.id === created.id)?.videos).toEqual([
      { url: 'https://cdn.example.com/properties/videos/2026/12/c.mp4' },
    ])
  })
})
