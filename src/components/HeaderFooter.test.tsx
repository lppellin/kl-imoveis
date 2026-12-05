import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Footer } from './Footer'
import { Header } from './Header'

describe('Header', () => {
  it('renders brand, navigation links, and WhatsApp CTA', () => {
    const onNavigateHome = vi.fn()
    const onFilterPurpose = vi.fn()
    const onNavigateFavorites = vi.fn()

    render(
      <Header
        onNavigateHome={onNavigateHome}
        onFilterPurpose={onFilterPurpose}
        onNavigateFavorites={onNavigateFavorites}
      />,
    )

    const brandLink = screen.getByRole('link', { name: /Kelwim Longo Imóveis/i })
    expect(brandLink).toHaveAttribute('href', '/')
    expect(within(brandLink).getByRole('img')).toHaveAttribute(
      'src',
      '/logo-kelwim-light.png',
    )
    fireEvent.click(brandLink)
    expect(onNavigateHome).toHaveBeenCalledTimes(1)

    const mainNav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    const homeNavLink = within(mainNav).getByRole('link', { name: 'Início' })
    expect(homeNavLink).toHaveAttribute('href', '/')
    expect(mainNav.firstElementChild).toBe(homeNavLink)
    fireEvent.click(homeNavLink)
    expect(onNavigateHome).toHaveBeenCalledTimes(2)

    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }))
    expect(onFilterPurpose).toHaveBeenCalledWith('Venda')

    fireEvent.click(screen.getByRole('button', { name: 'Alugar' }))
    expect(onFilterPurpose).toHaveBeenCalledWith('Aluguel')

    expect(screen.getByRole('link', { name: 'Como funciona' })).toHaveAttribute(
      'href',
      '#como-funciona',
    )
    expect(screen.getByRole('link', { name: 'Anunciar' })).toHaveAttribute(
      'href',
      '#anuncie',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Favoritos' }))
    expect(onNavigateFavorites).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }))
    const mobileNav = screen.getByRole('navigation', { name: 'Menu mobile' })
    const mobileHomeLink = within(mobileNav).getByRole('link', {
      name: 'Início',
    })
    expect(mobileHomeLink).toHaveAttribute('href', '/')
    fireEvent.click(mobileHomeLink)
    expect(onNavigateHome).toHaveBeenCalledTimes(3)
    expect(
      screen.queryByRole('navigation', { name: 'Menu mobile' }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }))
    const mobileFavButtons = screen.getAllByRole('button', { name: 'Favoritos' })
    expect(mobileFavButtons).toHaveLength(2)
    fireEvent.click(mobileFavButtons[1])
    expect(onNavigateFavorites).toHaveBeenCalledTimes(2)
    expect(
      screen.queryByRole('navigation', { name: 'Menu mobile' }),
    ).not.toBeInTheDocument()

    const cta = screen.getByRole('link', { name: /Fale com o corretor/i })
    expect(cta).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/5547991234561'),
    )
  })
})

describe('Footer', () => {
  it('renders brand summary, navigation, and real contact details', () => {
    const onNavigateHome = vi.fn()
    const onFilterPurpose = vi.fn()
    const onNavigateFavorites = vi.fn()
    render(
      <Footer
        onNavigateHome={onNavigateHome}
        onFilterPurpose={onFilterPurpose}
        onNavigateFavorites={onNavigateFavorites}
      />,
    )

    expect(screen.getByRole('img', { name: /Kelwim Longo/i })).toHaveAttribute(
      'src',
      '/logo-kelwim.png',
    )
    expect(screen.getByText('Balneário Camboriú - SC')).toBeInTheDocument()
    expect(screen.getByText(/CRECI 63221/i)).toBeInTheDocument()
    expect(screen.getByText('(47) 99123-4561')).toBeInTheDocument()
    expect(screen.getByText('@kelwim_longo')).toBeInTheDocument()

    const homeLink = screen.getByRole('link', { name: 'Início' })
    expect(homeLink).toHaveAttribute('href', '/')
    fireEvent.click(homeLink)
    expect(onNavigateHome).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }))
    expect(onFilterPurpose).toHaveBeenCalledWith('Venda')

    const navLabels = Array.from(
      screen.getByText('Navegação').parentElement?.querySelectorAll('li') ?? [],
    ).map((li) => li.textContent?.trim())
    expect(navLabels).toEqual([
      'Início',
      'Comprar',
      'Alugar',
      'Como funciona',
      'Anunciar',
      'Favoritos',
    ])

    fireEvent.click(screen.getByRole('button', { name: 'Favoritos' }))
    expect(onNavigateFavorites).toHaveBeenCalledTimes(1)
  })

  it('calls onNavigateSection for anchor links when provided', () => {
    const onNavigateSection = vi.fn()

    render(
      <div>
        <Header onNavigateSection={onNavigateSection} />
        <Footer onNavigateSection={onNavigateSection} />
      </div>,
    )

    const howItWorksLinks = screen.getAllByRole('link', {
      name: 'Como funciona',
    })
    fireEvent.click(howItWorksLinks[0])
    fireEvent.click(howItWorksLinks[1])

    const advertiseLinks = screen.getAllByRole('link', { name: 'Anunciar' })
    fireEvent.click(advertiseLinks[0])
    fireEvent.click(advertiseLinks[1])

    expect(onNavigateSection).toHaveBeenNthCalledWith(1, 'como-funciona')
    expect(onNavigateSection).toHaveBeenNthCalledWith(2, 'como-funciona')
    expect(onNavigateSection).toHaveBeenNthCalledWith(3, 'anuncie')
    expect(onNavigateSection).toHaveBeenNthCalledWith(4, 'anuncie')
  })
})
