import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Property } from '../types/property'
import { PropertyDetails } from './PropertyDetails'

const sampleProperty: Property = {
  id: '1',
  code: 'KL-101',
  title: 'Casa para venda',
  headline: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Cruzeiro',
  city: 'Rio dos Cedros',
  state: 'SC',
  areaM2: 250,
  builtAreaM2: 250,
  landAreaM2: 450,
  suites: 1,
  bedrooms: 2,
  bathrooms: 2,
  parkingSpaces: 2,
  furnishedStatus: 'Mobília parcial',
  iptu: 100,
  price: 400000,
  images: [
    'https://example.com/1.jpg',
    'https://example.com/2.jpg',
    'https://example.com/3.jpg',
    'https://example.com/4.jpg',
    'https://example.com/5.jpg',
  ],
  description: 'Excelente casa disponível para venda no bairro Cruzeiro',
}

describe('PropertyDetails', () => {
  it('renders headline, specs, price card with IPTU, WhatsApp CTA, and description', () => {
    render(<PropertyDetails property={sampleProperty} />)

    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('250 m²')).toBeInTheDocument()
    expect(screen.getByText('Área construída')).toBeInTheDocument()
    expect(screen.getByText('450 m²')).toBeInTheDocument()
    expect(screen.getByText('Área do terreno')).toBeInTheDocument()
    expect(screen.getByText('1 Suíte')).toBeInTheDocument()
    expect(screen.getByText('2 Quartos')).toBeInTheDocument()
    expect(screen.getByText('2 Vagas')).toBeInTheDocument()
    expect(screen.getByText('2 Banheiros')).toBeInTheDocument()
    expect(screen.getByText('Mobília parcial')).toBeInTheDocument()
    expect(screen.getByText(/R\$\s*400\.000,00/)).toBeInTheDocument()
    expect(screen.getByText(/IPTU\s*R\$\s*100,00/)).toBeInTheDocument()
    expect(
      screen.getByText('Excelente casa disponível para venda no bairro Cruzeiro'),
    ).toBeInTheDocument()

    const contactLink = screen.getByRole('link', { name: 'Entrar em contato' })
    expect(contactLink).toHaveAttribute(
      'href',
      expect.stringContaining('wa.me/5547991234561'),
    )
    expect(contactLink).toHaveAttribute(
      'href',
      expect.stringContaining('KL-101'),
    )
  })

  it('opens and navigates the photo gallery modal when clicking "Mostrar todas as fotos"', () => {
    render(<PropertyDetails property={sampleProperty} />)

    fireEvent.click(
      screen.getByRole('button', { name: /Mostrar todas as fotos/i }),
    )

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('1 / 5')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Próxima foto do modal' }))
    expect(screen.getByText('2 / 5')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Fechar galeria' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders "Voltar para a busca" link and triggers onBackToSearch on plain click', () => {
    const onBackToSearch = vi.fn()
    render(
      <PropertyDetails
        property={sampleProperty}
        backToSearchHref="/imoveis?finalidade=Venda"
        onBackToSearch={onBackToSearch}
      />,
    )

    const backLink = screen.getByRole('link', {
      name: /Voltar para a busca/i,
    })
    expect(backLink).toHaveAttribute('href', '/imoveis?finalidade=Venda')

    const ctrlClickNotPrevented = fireEvent.click(backLink, { ctrlKey: true })
    expect(ctrlClickNotPrevented).toBe(true)
    expect(onBackToSearch).not.toHaveBeenCalled()

    const plainClickNotPrevented = fireEvent.click(backLink)
    expect(plainClickNotPrevented).toBe(false)
    expect(onBackToSearch).toHaveBeenCalledTimes(1)
  })

  it('renders embedded Google Maps section with property location and external map link', () => {
    render(
      <PropertyDetails
        property={{
          ...sampleProperty,
          latitude: -26.7365,
          longitude: -49.2718,
        }}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Localização' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Cruzeiro · Rio dos Cedros · SC')).toBeInTheDocument()

    const iframe = screen.getByTitle(/Mapa de localização/i)
    expect(iframe.tagName).toBe('IFRAME')
    expect(iframe).toHaveAttribute(
      'src',
      'https://maps.google.com/maps?q=-26.7365,-49.2718&z=15&output=embed',
    )

    const externalLink = screen.getByRole('link', {
      name: /Abrir no Google Maps/i,
    })
    expect(externalLink).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=-26.7365,-49.2718',
    )
  })

  it('renders favorite toggle button reflecting isSaved state and calling onToggleFavorite', () => {
    const onToggleFavorite = vi.fn()
    const { rerender } = render(
      <PropertyDetails
        property={sampleProperty}
        isSaved={false}
        onToggleFavorite={onToggleFavorite}
      />,
    )

    const saveButton = screen.getByRole('button', { name: /Salvar imóvel/i })
    expect(saveButton).toHaveAttribute('aria-pressed', 'false')
    expect(saveButton).toHaveTextContent('Salvar')

    fireEvent.click(saveButton)
    expect(onToggleFavorite).toHaveBeenCalledTimes(1)
    expect(onToggleFavorite).toHaveBeenCalledWith(sampleProperty)

    rerender(
      <PropertyDetails
        property={sampleProperty}
        isSaved={true}
        onToggleFavorite={onToggleFavorite}
      />,
    )

    const savedButton = screen.getByRole('button', {
      name: /Remover dos favoritos/i,
    })
    expect(savedButton).toHaveAttribute('aria-pressed', 'true')
    expect(savedButton).toHaveTextContent('Salvo')
  })
})
