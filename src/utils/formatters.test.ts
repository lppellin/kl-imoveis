import { describe, expect, it } from 'vitest'
import { formatArea, formatPrice, pluralize } from './formatters'

describe('formatters', () => {
  it('formats integer area cleanly without trailing decimals', () => {
    expect(formatArea(180)).toBe('180 m²')
    expect(formatArea(112)).toBe('112 m²')
  })

  it('formats fractional area with Brazilian decimal comma', () => {
    expect(formatArea(112.5)).toBe('112,50 m²')
  })

  it('pluralizes lowercase property labels', () => {
    expect(pluralize(1, 'quarto', 'quartos')).toBe('1 quarto')
    expect(pluralize(3, 'quarto', 'quartos')).toBe('3 quartos')
  })

  it('formats BRL price', () => {
    expect(formatPrice(920000)).toMatch(/R\$\s*920\.000/)
  })
})
