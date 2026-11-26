import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Property } from '../types/property'
import {
  createProperty,
  deleteProperty,
  FALLBACK_STORAGE_KEY,
  getFallbackPropertiesSnapshot,
  listProperties,
  mapPropertyToRow,
  mapRowToProperty,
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
}

describe('propertyRepository', () => {
  beforeEach(() => {
    resetFallbackProperties()
  })

  it('maps database row snake_case to Property camelCase and back', () => {
    const row = {
      id: 'uuid-1',
      code: 'KL-999',
      title: 'Casa Teste',
      headline: null,
      type: 'Casa' as const,
      purpose: 'Venda' as const,
      neighborhood: 'Centro',
      city: 'Balneário Camboriú',
      state: 'SC',
      area_m2: '180.5' as unknown as number,
      built_area_m2: null,
      land_area_m2: 300,
      suites: null,
      bedrooms: 3,
      bathrooms: 2,
      parking_spaces: 2,
      furnished_status: null,
      iptu: null,
      price: '950000' as unknown as number,
      images: ['https://example.com/1.jpg'],
      description: null,
      is_hidden: true,
    }

    const mapped = mapRowToProperty(row)
    expect(mapped).toEqual<Property>({
      id: 'uuid-1',
      code: 'KL-999',
      title: 'Casa Teste',
      headline: undefined,
      type: 'Casa',
      purpose: 'Venda',
      neighborhood: 'Centro',
      city: 'Balneário Camboriú',
      state: 'SC',
      areaM2: 180.5,
      builtAreaM2: undefined,
      landAreaM2: 300,
      suites: undefined,
      bedrooms: 3,
      bathrooms: 2,
      parkingSpaces: 2,
      furnishedStatus: undefined,
      iptu: undefined,
      price: 950000,
      images: ['https://example.com/1.jpg'],
      description: undefined,
      isHidden: true,
    })

    const backToRow = mapPropertyToRow({ ...SAMPLE_INPUT, isHidden: true })
    expect(backToRow).toMatchObject({
      code: 'KL-999',
      area_m2: 180,
      built_area_m2: 150,
      parking_spaces: 2,
      furnished_status: 'Mobiliado',
      is_hidden: true,
    })
    expect(mapPropertyToRow(SAMPLE_INPUT).is_hidden).toBe(false)
  })

  it('supports full CRUD in memory fallback when Supabase client is null', async () => {
    const initial = await listProperties(null)
    expect(initial.length).toBeGreaterThan(0)

    const created = await createProperty(SAMPLE_INPUT, null)
    expect(created.id).toBeTruthy()
    expect(created.code).toBe('KL-999')

    const afterCreate = await listProperties(null)
    expect(afterCreate[0].code).toBe('KL-999')

    const updated = await updateProperty(
      created.id,
      { ...SAMPLE_INPUT, title: 'Casa Editada', price: 990000 },
      null,
    )
    expect(updated.title).toBe('Casa Editada')
    expect(updated.price).toBe(990000)

    await deleteProperty(created.id, null)
    const afterDelete = await listProperties(null)
    expect(afterDelete.find((p) => p.id === created.id)).toBeUndefined()
  })

  it('rejects duplicate property code in fallback mode', async () => {
    await expect(
      createProperty({ ...SAMPLE_INPUT, code: 'kl-101' }, null),
    ).rejects.toThrow('Já existe um imóvel cadastrado com este código.')
  })

  it('persists fallback CRUD changes in localStorage across reads/reloads', async () => {
    await createProperty(SAMPLE_INPUT, null)

    const stored = window.localStorage.getItem(FALLBACK_STORAGE_KEY)
    expect(stored).toContain('KL-999')

    const snapshot = getFallbackPropertiesSnapshot()
    expect(snapshot[0].code).toBe('KL-999')
  })

  it('maps Postgres 23505 unique error from Supabase client into friendly message', async () => {
    const fakeClient = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: '23505', message: 'duplicate key value' },
            }),
          }),
        }),
      }),
    }

    await expect(
      createProperty(SAMPLE_INPUT, fakeClient as never),
    ).rejects.toThrow('Já existe um imóvel cadastrado com este código.')
  })
})
