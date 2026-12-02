import { describe, expect, it } from 'vitest'
import type { Property } from '../types/property'
import {
  getGoogleMapsEmbedUrl,
  getGoogleMapsExternalUrl,
} from './propertyLocation'

const baseProperty: Property = {
  id: '1',
  code: 'KL-101',
  title: 'Casa para venda',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Cruzeiro',
  city: 'Rio dos Cedros',
  state: 'SC',
  areaM2: 250,
  bedrooms: 3,
  bathrooms: 2,
  parkingSpaces: 2,
  price: 400000,
  images: [],
}

describe('propertyLocation', () => {
  it('uses explicit coordinates when present on property', () => {
    const property = {
      ...baseProperty,
      latitude: -26.9906,
      longitude: -48.6348,
    }

    expect(getGoogleMapsEmbedUrl(property)).toBe(
      'https://maps.google.com/maps?q=-26.9906,-48.6348&z=15&output=embed',
    )
    expect(getGoogleMapsExternalUrl(property)).toBe(
      'https://www.google.com/maps/search/?api=1&query=-26.9906,-48.6348',
    )
  })

  it('falls back to neighborhood, city, and state query when coordinates are missing', () => {
    const expectedQuery = encodeURIComponent(
      'Cruzeiro, Rio dos Cedros - SC, Brasil',
    )

    expect(getGoogleMapsEmbedUrl(baseProperty)).toBe(
      `https://maps.google.com/maps?q=${expectedQuery}&z=15&output=embed`,
    )
    expect(getGoogleMapsExternalUrl(baseProperty)).toBe(
      `https://www.google.com/maps/search/?api=1&query=${expectedQuery}`,
    )
  })
})
