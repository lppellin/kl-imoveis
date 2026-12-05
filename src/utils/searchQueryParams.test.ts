import { describe, expect, it } from 'vitest'
import type { SearchCriteria } from '../types/property'
import {
  areSearchCriteriaEqual,
  parseSearchCriteria,
  serializeSearchCriteria,
} from './searchQueryParams'

describe('searchQueryParams', () => {
  it('returns empty string when criteria has no active filters', () => {
    expect(serializeSearchCriteria({})).toBe('')
    expect(
      serializeSearchCriteria({
        purpose: '',
        types: [],
        cities: ['   ', ''],
        neighborhoods: [],
        minPrice: 0,
      }),
    ).toBe('')
  })

  it('serializes and parses all SearchCriteria fields including multi-type, multi-city and multi-neighborhood in round-trip', () => {
    const criteria: SearchCriteria = {
      purpose: 'Aluguel',
      types: ['Apartamento', 'Casa'],
      cities: ['Balneário Camboriú', 'Itapema'],
      neighborhoods: ['Centro', 'Meia Praia'],
      locationQuery: 'SC',
      minPrice: 2000,
      maxPrice: 5000,
      minBedrooms: 2,
      minSuites: 1,
      minBathrooms: 2,
      minParkingSpaces: 1,
      minAreaM2: 70,
      maxAreaM2: 140,
      furnishedStatus: 'Mobiliado',
      code: 'KL-107',
    }

    const serialized = serializeSearchCriteria(criteria)
    expect(serialized.startsWith('?')).toBe(true)
    expect(serialized).toContain('finalidade=Aluguel')
    expect(serialized).toContain('tipo=Apartamento')
    expect(serialized).toContain('tipo=Casa')
    expect(serialized).toContain('cidade=Itapema')
    expect(serialized).toContain('bairro=Meia+Praia')
    expect(parseSearchCriteria(serialized)).toEqual(criteria)
  })

  it('ignores invalid purpose, invalid type, and non-positive numeric params', () => {
    const parsed = parseSearchCriteria(
      '?finalidade=Invalido&tipo=Outro&precoMin=0&precoMax=-50&quartos=abc&cidade=Itaja%C3%AD&cidade=Itapema',
    )

    expect(parsed).toEqual({
      cities: ['Itajaí', 'Itapema'],
    })
  })

  it('compares two SearchCriteria objects canonically', () => {
    expect(
      areSearchCriteriaEqual(
        { purpose: 'Venda', cities: [] },
        { purpose: 'Venda' },
      ),
    ).toBe(true)
    expect(
      areSearchCriteriaEqual(
        { purpose: 'Venda', cities: ['Itapema', 'Itajaí'] },
        { purpose: 'Venda', cities: ['Itajaí', 'Itapema'] },
      ),
    ).toBe(true)
    expect(
      areSearchCriteriaEqual(
        { purpose: 'Venda', minPrice: 1000 },
        { purpose: 'Venda', minPrice: 2000 },
      ),
    ).toBe(false)
  })

  it('serializes and parses sort option via ordenar query param', () => {
    expect(serializeSearchCriteria({ sort: 'recent' })).toBe('')
    expect(
      serializeSearchCriteria({ purpose: 'Venda', sort: 'price-asc' }),
    ).toBe('?finalidade=Venda&ordenar=menor-preco')
    expect(serializeSearchCriteria({ sort: 'price-desc' })).toBe(
      '?ordenar=maior-preco',
    )
    expect(serializeSearchCriteria({ sort: 'area-desc' })).toBe(
      '?ordenar=maior-area',
    )
    expect(serializeSearchCriteria({ sort: 'area-asc' })).toBe(
      '?ordenar=menor-area',
    )

    expect(parseSearchCriteria('?ordenar=menor-preco')).toEqual({
      sort: 'price-asc',
    })
    expect(parseSearchCriteria('?ordenar=maior-preco')).toEqual({
      sort: 'price-desc',
    })
    expect(parseSearchCriteria('?ordenar=maior-area')).toEqual({
      sort: 'area-desc',
    })
    expect(parseSearchCriteria('?ordenar=menor-area')).toEqual({
      sort: 'area-asc',
    })
    expect(parseSearchCriteria('?ordenar=invalido')).toEqual({})
  })
})
