import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HowItWorks } from './HowItWorks'
import { SellRentCta } from './SellRentCta'
import { TrustStats } from './TrustStats'

describe('Home Sections', () => {
  it('renders TrustStats with 4 metrics and dynamic available count', () => {
    const { rerender } = render(<TrustStats availableCount={18} />)

    expect(screen.getByText('100%')).toBeInTheDocument()
    expect(screen.getByText('Anúncios verificados')).toBeInTheDocument()
    expect(screen.getByText('18+')).toBeInTheDocument()
    expect(screen.getByText('Imóveis disponíveis')).toBeInTheDocument()
    expect(screen.getByText('24h')).toBeInTheDocument()
    expect(screen.getByText('Resposta do corretor')).toBeInTheDocument()
    expect(screen.getByText(/4,9/)).toBeInTheDocument()
    expect(screen.getByText('Avaliação dos clientes')).toBeInTheDocument()

    rerender(<TrustStats availableCount={1} />)
    expect(screen.getByText('1+')).toBeInTheDocument()
    expect(screen.getByText('Imóvel disponível')).toBeInTheDocument()

    rerender(<TrustStats availableCount={0} />)
    expect(screen.getByText('0')).toBeInTheDocument()

    rerender(<TrustStats availableCount={0} isLoading />)
    expect(screen.getByText('…')).toBeInTheDocument()
  })

  it('renders HowItWorks with section heading and 3 steps', () => {
    render(<HowItWorks />)

    expect(screen.getByText('Como funciona')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Simples do primeiro contato à chave',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('1. Busque e compare')).toBeInTheDocument()
    expect(screen.getByText('2. Visite sem compromisso')).toBeInTheDocument()
    expect(screen.getByText('3. Feche com segurança')).toBeInTheDocument()
  })

  it('renders SellRentCta with only one Entrar em contato button', () => {
    render(<SellRentCta />)

    expect(
      screen.getByRole('heading', {
        name: 'Tem um imóvel para vender?',
      }),
    ).toBeInTheDocument()

    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAccessibleName(/Entrar em contato/i)
    expect(links[0]).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/5547991495897'),
    )
    expect(decodeURIComponent(links[0].getAttribute('href') ?? '')).toContain(
      'anunciar',
    )
    expect(screen.queryByText(/Anunciar meu imóvel/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Falar com um corretor/i)).not.toBeInTheDocument()
  })
})
