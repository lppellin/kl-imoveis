import { describe, expect, it } from 'vitest'
import type { Property } from '../types/property'
import {
  countActiveAdvancedFilters,
  filterProperties,
  getCatalogSearchOptions,
  hasAnySearchCriteria,
  sortProperties,
} from './filterProperties'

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
    suites: 1,
    bedrooms: 2,
    bathrooms: 1,
    parkingSpaces: 1,
    furnishedStatus: 'Mobília parcial',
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
    suites: 1,
    bedrooms: 3,
    bathrooms: 2,
    parkingSpaces: 2,
    furnishedStatus: 'Mobiliado',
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
    suites: 3,
    bedrooms: 4,
    bathrooms: 3,
    parkingSpaces: 3,
    furnishedStatus: 'Sem mobília',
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

  it('filters by single or multiple property types', () => {
    const single = filterProperties(sampleProperties, { types: ['Casa'] })
    expect(single).toHaveLength(1)
    expect(single[0].code).toBe('KL-101')

    const multi = filterProperties(sampleProperties, {
      types: ['Casa', 'Cobertura'],
    })
    expect(multi.map((p) => p.code)).toEqual(['KL-101', 'KL-103'])
  })

  it('filters by city or neighborhood case-insensitively', () => {
    expect(
      filterProperties(sampleProperties, { locationQuery: 'praia brava' }),
    ).toHaveLength(1)
    expect(
      filterProperties(sampleProperties, { locationQuery: 'balneário' }),
    ).toHaveLength(2)
  })

  it('filters by multiple structured cities and optional neighborhoods', () => {
    expect(
      filterProperties(sampleProperties, { cities: ['balneário camboriú'] }),
    ).toHaveLength(2)

    expect(
      filterProperties(sampleProperties, {
        cities: ['Balneário Camboriú', 'Itajaí'],
      }),
    ).toHaveLength(3)

    const exact = filterProperties(sampleProperties, {
      cities: ['Balneário Camboriú', 'Itajaí'],
      neighborhoods: ['barra sul', 'Praia Brava'],
    })
    expect(exact).toHaveLength(2)
    expect(exact.map((p) => p.code)).toEqual(['KL-102', 'KL-103'])
  })

  it('filters by minBedrooms, minSuites, minBathrooms, minParkingSpaces, area range, price range, and furnishedStatus', () => {
    const byRoomsAndArea = filterProperties(sampleProperties, {
      purpose: 'Venda',
      minBedrooms: 3,
      minSuites: 2,
      minBathrooms: 3,
      minParkingSpaces: 3,
      minAreaM2: 200,
      maxAreaM2: 300,
      minPrice: 1000000,
      maxPrice: 2000000,
      furnishedStatus: 'Sem mobília',
    })
    expect(byRoomsAndArea).toHaveLength(1)
    expect(byRoomsAndArea[0].code).toBe('KL-103')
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

describe('getCatalogSearchOptions', () => {
  it('computes counts, sorted cities, multi-city scoped neighborhoods, and furnished statuses from properties', () => {
    const options = getCatalogSearchOptions(
      sampleProperties,
      'Venda',
      [],
      ['Balneário Camboriú'],
    )

    expect(options.purposeCounts).toEqual({ Venda: 2, Aluguel: 1 })
    expect(options.typeCounts).toEqual({
      Casa: 1,
      Apartamento: 0,
      Cobertura: 1,
      Terreno: 0,
    })
    expect(options.cities).toEqual(['Balneário Camboriú'])
    expect(options.neighborhoods).toEqual(['Barra Sul', 'Centro'])
    expect(options.furnishedStatuses).toEqual([
      'Mobília parcial',
      'Mobiliado',
      'Sem mobília',
    ])

    const multiTypeOptions = getCatalogSearchOptions(
      sampleProperties,
      '',
      ['Casa', 'Apartamento'],
      [],
    )
    expect(multiTypeOptions.cities).toEqual(['Balneário Camboriú', 'Itajaí'])
    expect(multiTypeOptions.neighborhoods).toEqual(['Centro', 'Praia Brava'])

    const multiCityOptions = getCatalogSearchOptions(
      sampleProperties,
      '',
      [],
      ['Balneário Camboriú', 'Itajaí'],
    )
    expect(multiCityOptions.neighborhoods).toEqual([
      'Barra Sul',
      'Centro',
      'Praia Brava',
    ])
  })

  it('falls back to all catalog cities when selected purpose/type has no matches', () => {
    const options = getCatalogSearchOptions(
      sampleProperties,
      'Aluguel',
      ['Terreno'],
      [],
    )
    expect(options.cities).toEqual(['Balneário Camboriú', 'Itajaí'])
    expect(options.neighborhoods).toEqual(['Barra Sul', 'Centro', 'Praia Brava'])
  })
})

describe('criteria helpers', () => {
  it('counts active advanced filters and detects active criteria', () => {
    expect(countActiveAdvancedFilters({})).toBe(0)
    expect(hasAnySearchCriteria({})).toBe(false)

    const advanced = {
      purpose: 'Venda' as const,
      minBedrooms: 2,
      minParkingSpaces: 1,
      minAreaM2: 80,
      code: 'KL-101',
    }
    expect(countActiveAdvancedFilters(advanced)).toBe(4)
    expect(hasAnySearchCriteria(advanced)).toBe(true)
    expect(hasAnySearchCriteria({ sort: 'price-asc' })).toBe(false)
  })
})

describe('sortProperties', () => {
  it('preserves original order for default or recent sort without mutating input', () => {
    const original = [...sampleProperties]
    const sortedDefault = sortProperties(original)
    const sortedRecent = sortProperties(original, 'recent')

    expect(sortedDefault.map((p) => p.code)).toEqual([
      'KL-101',
      'KL-102',
      'KL-103',
    ])
    expect(sortedRecent.map((p) => p.code)).toEqual([
      'KL-101',
      'KL-102',
      'KL-103',
    ])
    expect(sortedDefault).not.toBe(original)
  })

  it('sorts by price ascending and descending', () => {
    expect(
      sortProperties(sampleProperties, 'price-asc').map((p) => p.code),
    ).toEqual(['KL-102', 'KL-101', 'KL-103'])
    expect(
      sortProperties(sampleProperties, 'price-desc').map((p) => p.code),
    ).toEqual(['KL-103', 'KL-101', 'KL-102'])
  })

  it('sorts by area descending and ascending', () => {
    expect(
      sortProperties(sampleProperties, 'area-desc').map((p) => p.code),
    ).toEqual(['KL-103', 'KL-101', 'KL-102'])
    expect(
      sortProperties(sampleProperties, 'area-asc').map((p) => p.code),
    ).toEqual(['KL-102', 'KL-101', 'KL-103'])
  })
})
