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
        type: '',
        city: '   ',
        minPrice: 0,
      }),
    ).toBe('')
  })

  it('serializes and parses all SearchCriteria fields in round-trip', () => {
    const criteria: SearchCriteria = {
      purpose: 'Aluguel',
      type: 'Apartamento',
      city: 'Itapema',
      neighborhood: 'Meia Praia',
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
    expect(serialized).toContain('cidade=Itapema')
    expect(parseSearchCriteria(serialized)).toEqual(criteria)
  })

  it('ignores invalid purpose, invalid type, and non-positive numeric params', () => {
    const parsed = parseSearchCriteria(
      '?finalidade=Invalido&tipo=Outro&precoMin=0&precoMax=-50&quartos=abc&cidade=Itaja%C3%AD',
    )

    expect(parsed).toEqual({
      city: 'Itajaí',
    })
  })

  it('compares two SearchCriteria objects canonically', () => {
    expect(
      areSearchCriteriaEqual(
        { purpose: 'Venda', city: '' },
        { purpose: 'Venda' },
      ),
    ).toBe(true)
    expect(
      areSearchCriteriaEqual(
        { purpose: 'Venda', minPrice: 1000 },
        { purpose: 'Venda', minPrice: 2000 },
      ),
    ).toBe(false)
  })
})
