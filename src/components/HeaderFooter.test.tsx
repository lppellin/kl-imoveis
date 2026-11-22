import { fireEvent, render, screen } from '@testing-library/react'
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

    const brandLink = screen.getByRole('link', { name: /Kelwim\s*Imóveis/i })
    expect(brandLink).toHaveAttribute('href', '/')
    fireEvent.click(brandLink)
    expect(onNavigateHome).toHaveBeenCalledTimes(1)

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
    const mobileFavButtons = screen.getAllByRole('button', { name: 'Favoritos' })
    expect(mobileFavButtons).toHaveLength(2)
    fireEvent.click(mobileFavButtons[1])
    expect(onNavigateFavorites).toHaveBeenCalledTimes(2)
    expect(
      screen.queryByRole('navigation', { name: 'Menu mobile' }),
    ).not.toBeInTheDocument()

    const cta = screen.getByRole('link', { name: /Fale com a gente/i })
    expect(cta).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/5547991234561'),
    )
  })
})

describe('Footer', () => {
  it('renders brand summary, navigation, and real contact details', () => {
    const onFilterPurpose = vi.fn()
    const onNavigateFavorites = vi.fn()
    render(
      <Footer
        onFilterPurpose={onFilterPurpose}
        onNavigateFavorites={onNavigateFavorites}
      />,
    )

    expect(screen.getByText('Balneário Camboriú - SC')).toBeInTheDocument()
    expect(screen.getByText(/CRECI/i)).toBeInTheDocument()
    expect(screen.getByText('(47) 99123-4561')).toBeInTheDocument()
    expect(screen.getByText('@kelwim_longo')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }))
    expect(onFilterPurpose).toHaveBeenCalledWith('Venda')

    const navLabels = Array.from(
      screen.getByText('Navegação').parentElement?.querySelectorAll('li') ?? [],
    ).map((li) => li.textContent?.trim())
    expect(navLabels).toEqual([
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
