import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Footer } from './Footer'
import { Header } from './Header'

describe('Header', () => {
  it('renders brand, navigation links, and WhatsApp CTA', () => {
    const onNavigateHome = vi.fn()
    const onFilterPurpose = vi.fn()

    render(
      <Header
        onNavigateHome={onNavigateHome}
        onFilterPurpose={onFilterPurpose}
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
    render(<Footer onFilterPurpose={onFilterPurpose} />)

    expect(screen.getByText('Balneário Camboriú - SC')).toBeInTheDocument()
    expect(screen.getByText(/CRECI/i)).toBeInTheDocument()
    expect(screen.getByText('(47) 99123-4561')).toBeInTheDocument()
    expect(screen.getByText('@kelwim_longo')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }))
    expect(onFilterPurpose).toHaveBeenCalledWith('Venda')
  })
})
