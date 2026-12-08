import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Property } from '../types/property'
import {
  trackPageView,
  trackPropertyView,
  trackWhatsAppClick,
} from './analytics'

const sampleProperty: Property = {
  id: 'prop-1',
  code: 'KW-101',
  title: 'Casa no Jardim América',
  headline: 'Casa Alto Padrão Jardim América',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Jardim América',
  city: 'São José dos Campos',
  state: 'SP',
  areaM2: 240,
  bedrooms: 3,
  bathrooms: 3,
  parkingSpaces: 2,
  price: 1250000,
  images: [],
}

describe('analytics', () => {
  beforeEach(() => {
    delete window.gtag
  })

  afterEach(() => {
    delete window.gtag
    vi.restoreAllMocks()
  })

  it('is a safe no-op when window.gtag is undefined', () => {
    expect(() => {
      trackPageView('/imoveis', 'Imóveis')
      trackPropertyView(sampleProperty)
      trackWhatsAppClick('header')
      trackWhatsAppClick('property_details', sampleProperty)
    }).not.toThrow()
  })

  it('tracks page_view events for public routes', () => {
    const gtag = vi.fn()
    window.gtag = gtag

    trackPageView(
      '/imoveis?finalidade=Venda',
      'Imóveis à Venda | Kelwim Imóveis',
    )

    expect(gtag).toHaveBeenCalledTimes(1)
    expect(gtag).toHaveBeenCalledWith('event', 'page_view', {
      page_path: '/imoveis?finalidade=Venda',
      page_title: 'Imóveis à Venda | Kelwim Imóveis',
    })
  })

  it('skips page_view tracking for /admin routes', () => {
    const gtag = vi.fn()
    window.gtag = gtag

    trackPageView('/admin', 'Admin | Kelwim Imóveis')
    trackPageView('/admin/novo', 'Novo Imóvel | Kelwim Imóveis')

    expect(gtag).not.toHaveBeenCalled()
  })

  it('tracks view_item with property metadata', () => {
    const gtag = vi.fn()
    window.gtag = gtag

    trackPropertyView(sampleProperty)

    expect(gtag).toHaveBeenCalledTimes(1)
    expect(gtag).toHaveBeenCalledWith('event', 'view_item', {
      currency: 'BRL',
      value: 1250000,
      items: [
        {
          item_id: 'KW-101',
          item_name: 'Casa Alto Padrão Jardim América',
          item_category: 'Casa',
          item_variant: 'Venda',
          price: 1250000,
        },
      ],
    })

    gtag.mockClear()
    const propertyWithoutHeadline: Property = {
      ...sampleProperty,
      headline: undefined,
    }
    trackPropertyView(propertyWithoutHeadline)

    expect(gtag).toHaveBeenCalledWith('event', 'view_item', {
      currency: 'BRL',
      value: 1250000,
      items: [
        {
          item_id: 'KW-101',
          item_name: 'Casa no Jardim América',
          item_category: 'Casa',
          item_variant: 'Venda',
          price: 1250000,
        },
      ],
    })
  })

  it('tracks generate_lead on WhatsApp clicks with and without property', () => {
    const gtag = vi.fn()
    window.gtag = gtag

    trackWhatsAppClick('property_details', sampleProperty)

    expect(gtag).toHaveBeenCalledWith('event', 'generate_lead', {
      method: 'whatsapp',
      lead_source: 'property_details',
      item_id: 'KW-101',
      value: 1250000,
      currency: 'BRL',
    })

    gtag.mockClear()
    trackWhatsAppClick('header')

    expect(gtag).toHaveBeenCalledWith('event', 'generate_lead', {
      method: 'whatsapp',
      lead_source: 'header',
    })
  })
})
