import { describe, expect, it } from 'vitest'
import type { Property } from '../types/property'
import { filterProperties } from './filterProperties'

const sampleProperties: Property[] = [
  {
    id: '1',
    code: 'KL-101',
    title: 'Casa para venda',
    type: 'Casa',
    purpose: 'Venda',
    neighborhood: 'Centro',
    city: 'Balneário Camboriú',
    state: 'SC',
    areaM2: 150,
    bedrooms: 2,
    bathrooms: 1,
    parkingSpaces: 1,
    price: 350000,
    images: ['https://example.com/1.jpg'],
  },
  {
    id: '2',
    code: 'KL-102',
    title: 'Apartamento frente mar',
    type: 'Apartamento',
    purpose: 'Aluguel',
    neighborhood: 'Praia Brava',
    city: 'Itajaí',
    state: 'SC',
    areaM2: 95,
    bedrooms: 3,
    bathrooms: 2,
    parkingSpaces: 2,
    price: 4500,
    images: ['https://example.com/2.jpg'],
  },
  {
    id: '3',
    code: 'KL-103',
    title: 'Cobertura duplex',
    type: 'Cobertura',
    purpose: 'Venda',
    neighborhood: 'Barra Sul',
    city: 'Balneário Camboriú',
    state: 'SC',
    areaM2: 240,
    bedrooms: 4,
    bathrooms: 3,
    parkingSpaces: 3,
    price: 1850000,
    images: ['https://example.com/3.jpg'],
  },
]

describe('filterProperties', () => {
  it('returns all properties when criteria is empty', () => {
    expect(filterProperties(sampleProperties, {})).toHaveLength(3)
  })

  it('filters by purpose (Venda or Aluguel)', () => {
    const result = filterProperties(sampleProperties, { purpose: 'Aluguel' })
    expect(result).toHaveLength(1)
    expect(result[0].code).toBe('KL-102')
  })

  it('filters by property type', () => {
    const result = filterProperties(sampleProperties, { type: 'Casa' })
    expect(result).toHaveLength(1)
    expect(result[0].code).toBe('KL-101')
  })

  it('filters by city or neighborhood case-insensitively', () => {
    expect(filterProperties(sampleProperties, { locationQuery: 'praia brava' })).toHaveLength(1)
    expect(filterProperties(sampleProperties, { locationQuery: 'balneário' })).toHaveLength(2)
  })

  it('filters by minBedrooms and maxPrice', () => {
    const result = filterProperties(sampleProperties, {
      purpose: 'Venda',
      minBedrooms: 3,
      maxPrice: 2000000,
    })
    expect(result).toHaveLength(1)
    expect(result[0].code).toBe('KL-103')
  })

  it('filters by property code case-insensitively and ignores other filters when code is set', () => {
    const result = filterProperties(sampleProperties, {
      purpose: 'Aluguel',
      code: '  kl-101 ',
    })
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('1')
  })
})
