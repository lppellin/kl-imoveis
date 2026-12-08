import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { getFallbackPropertiesSnapshot, resetFallbackProperties } from '../services/propertyRepository'
import { Footer } from './Footer'
import { Header } from './Header'
import { PropertyDetails } from './PropertyDetails'
import { SellRentCta } from './SellRentCta'

describe('Crawlable Navigation SEO Links', () => {
  it('renders Header Comprar and Alugar as real links with Portuguese query params and intercepts unmodified clicks', () => {
    const onFilterPurpose = vi.fn()
    render(<Header onFilterPurpose={onFilterPurpose} />)

    const mainNav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    const buyLink = within(mainNav).getByRole('link', { name: 'Comprar' })
    const rentLink = within(mainNav).getByRole('link', { name: 'Alugar' })

    expect(buyLink).toHaveAttribute('href', '/imoveis?finalidade=Venda')
    expect(rentLink).toHaveAttribute('href', '/imoveis?finalidade=Aluguel')

    const buyClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
    })
    fireEvent(buyLink, buyClick)
    expect(buyClick.defaultPrevented).toBe(true)
    expect(onFilterPurpose).toHaveBeenNthCalledWith(1, 'Venda')

    const rentClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
    })
    fireEvent(rentLink, rentClick)
    expect(rentClick.defaultPrevented).toBe(true)
    expect(onFilterPurpose).toHaveBeenNthCalledWith(2, 'Aluguel')

    const modifiedClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      ctrlKey: true,
    })
    fireEvent(buyLink, modifiedClick)
    expect(modifiedClick.defaultPrevented).toBe(false)
    expect(onFilterPurpose).toHaveBeenCalledTimes(2)

    // Mobile menu links also render as crawlable <a> tags and close the menu on click
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }))
    const mobileNav = screen.getByRole('navigation', { name: 'Menu mobile' })
    const mobileBuyLink = within(mobileNav).getByRole('link', {
      name: 'Comprar',
    })
    const mobileRentLink = within(mobileNav).getByRole('link', {
      name: 'Alugar',
    })
    expect(mobileBuyLink).toHaveAttribute('href', '/imoveis?finalidade=Venda')
    expect(mobileRentLink).toHaveAttribute(
      'href',
      '/imoveis?finalidade=Aluguel',
    )

    const mobileBuyClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
    })
    fireEvent(mobileBuyLink, mobileBuyClick)
    expect(mobileBuyClick.defaultPrevented).toBe(true)
    expect(onFilterPurpose).toHaveBeenNthCalledWith(3, 'Venda')
  })

  it('renders Footer Comprar and Alugar as real links with Portuguese query params and intercepts unmodified clicks', () => {
    const onFilterPurpose = vi.fn()
    render(<Footer onFilterPurpose={onFilterPurpose} />)

    const buyLink = screen.getByRole('link', { name: 'Comprar' })
    const rentLink = screen.getByRole('link', { name: 'Alugar' })

    expect(buyLink).toHaveAttribute('href', '/imoveis?finalidade=Venda')
    expect(rentLink).toHaveAttribute('href', '/imoveis?finalidade=Aluguel')

    const rentClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
    })
    fireEvent(rentLink, rentClick)
    expect(rentClick.defaultPrevented).toBe(true)
    expect(onFilterPurpose).toHaveBeenCalledWith('Aluguel')

    const modifiedClick = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      metaKey: true,
    })
    fireEvent(buyLink, modifiedClick)
    expect(modifiedClick.defaultPrevented).toBe(false)
    expect(onFilterPurpose).toHaveBeenCalledTimes(1)
  })
})

describe('WhatsApp Lead Tracking', () => {
  let gtagMock: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>

  beforeEach(() => {
    gtagMock = vi.fn<(...args: unknown[]) => void>()
    window.gtag = gtagMock
  })

  afterEach(() => {
    delete window.gtag
  })

  it('fires generate_lead for Header, Footer, SellRentCta, and PropertyDetails WhatsApp links', () => {
    const property = getFallbackPropertiesSnapshot()[0]

    const { unmount: unmountHeader } = render(<Header />)
    fireEvent.click(screen.getByRole('link', { name: /Fale com o corretor/i }))
    expect(gtagMock).toHaveBeenCalledWith('event', 'generate_lead', {
      method: 'whatsapp',
      lead_source: 'header',
    })
    unmountHeader()

    const { unmount: unmountFooter } = render(<Footer />)
    fireEvent.click(screen.getByRole('link', { name: /\(47\) 99123-4561/i }))
    expect(gtagMock).toHaveBeenCalledWith('event', 'generate_lead', {
      method: 'whatsapp',
      lead_source: 'footer',
    })
    unmountFooter()

    const { unmount: unmountCta } = render(<SellRentCta />)
    fireEvent.click(screen.getByRole('link', { name: /Entrar em contato/i }))
    expect(gtagMock).toHaveBeenCalledWith('event', 'generate_lead', {
      method: 'whatsapp',
      lead_source: 'sell_rent_cta',
    })
    unmountCta()

    render(<PropertyDetails property={property} />)
    fireEvent.click(screen.getByRole('link', { name: /Entrar em contato/i }))
    expect(gtagMock).toHaveBeenCalledWith('event', 'generate_lead', {
      method: 'whatsapp',
      lead_source: 'property_details',
      item_id: property.code,
      value: property.price,
      currency: 'BRL',
    })
  })
})

describe('App document.title sync & GA4 page/property tracking', () => {
  let gtagMock: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>

  beforeEach(() => {
    window.history.pushState({}, '', '/')
    window.scrollTo = vi.fn()
    Element.prototype.scrollIntoView = vi.fn()
    window.sessionStorage.clear()
    window.localStorage.clear()
    resetFallbackProperties()
    gtagMock = vi.fn<(...args: unknown[]) => void>()
    window.gtag = gtagMock
  })

  afterEach(() => {
    delete window.gtag
  })

  it('syncs document.title and fires deduplicated page_view and view_item events across routes while skipping /admin page_view', () => {
    render(<App />)

    expect(document.title).toBe('Kelwim Longo Imóveis — Encontre seu imóvel')
    expect(gtagMock).toHaveBeenCalledWith('event', 'page_view', {
      page_path: '/',
      page_title: 'Kelwim Longo Imóveis — Encontre seu imóvel',
    })

    // Navigate to /imoveis?finalidade=Venda
    const mainNav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    fireEvent.click(within(mainNav).getByRole('link', { name: 'Comprar' }))
    expect(document.title).toBe('Imóveis à venda | Kelwim Longo Imóveis')
    expect(gtagMock).toHaveBeenCalledWith('event', 'page_view', {
      page_path: '/imoveis?finalidade=Venda',
      page_title: 'Imóveis à venda | Kelwim Longo Imóveis',
    })

    // Navigate to /favoritos
    fireEvent.click(within(mainNav).getByRole('button', { name: 'Favoritos' }))
    expect(document.title).toBe('Meus Favoritos | Kelwim Longo Imóveis')
    expect(gtagMock).toHaveBeenCalledWith('event', 'page_view', {
      page_path: '/favoritos',
      page_title: 'Meus Favoritos | Kelwim Longo Imóveis',
    })

    // Navigate to property detail via popstate
    window.history.pushState({}, '', '/imovel/KL-101')
    fireEvent(window, new PopStateEvent('popstate'))

    const property = getFallbackPropertiesSnapshot().find(
      (p) => p.code === 'KL-101',
    )!
    const expectedPropertyTitle = `${property.headline ?? property.title} — ${property.neighborhood}, ${property.city} | Kelwim Longo Imóveis`
    expect(document.title).toBe(expectedPropertyTitle)
    expect(gtagMock).toHaveBeenCalledWith('event', 'page_view', {
      page_path: '/imovel/KL-101',
      page_title: expectedPropertyTitle,
    })
    expect(gtagMock).toHaveBeenCalledWith('event', 'view_item', {
      currency: 'BRL',
      value: property.price,
      items: [
        {
          item_id: property.code,
          item_name: property.headline ?? property.title,
          item_category: property.type,
          item_variant: property.purpose,
          price: property.price,
        },
      ],
    })

    const viewItemCalls = gtagMock.mock.calls.filter(
      (call) => call[0] === 'event' && call[1] === 'view_item',
    )
    expect(viewItemCalls).toHaveLength(1)

    // Navigate to unknown property
    window.history.pushState({}, '', '/imovel/NAO-EXISTE')
    fireEvent(window, new PopStateEvent('popstate'))
    expect(document.title).toBe('Imóvel não encontrado | Kelwim Longo Imóveis')

    // Navigate to /admin — title updates, page_view is skipped
    const pageViewCallsBeforeAdmin = gtagMock.mock.calls.filter(
      (call) => call[0] === 'event' && call[1] === 'page_view',
    ).length
    window.history.pushState({}, '', '/admin')
    fireEvent(window, new PopStateEvent('popstate'))
    expect(document.title).toBe('Painel Administrativo | Kelwim Longo Imóveis')
    const pageViewCallsAfterAdmin = gtagMock.mock.calls.filter(
      (call) => call[0] === 'event' && call[1] === 'page_view',
    ).length
    expect(pageViewCallsAfterAdmin).toBe(pageViewCallsBeforeAdmin)
  })
})
