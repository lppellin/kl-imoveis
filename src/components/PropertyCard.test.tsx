import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Property } from '../types/property'
import { PropertyCard } from './PropertyCard'

const mockProperty: Property = {
  id: '1',
  code: 'KL-101',
  title: 'Casa para venda',
  headline: 'Casa com quintal e área gourmet no Ariribá',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Ariribá',
  city: 'Balneário Camboriú',
  state: 'SC',
  areaM2: 180,
  bedrooms: 3,
  bathrooms: 2,
  parkingSpaces: 2,
  price: 920000,
  images: [
    'https://example.com/foto-1.jpg',
    'https://example.com/foto-2.jpg',
    'https://example.com/foto-3.jpg',
  ],
}

describe('PropertyCard', () => {
  it('renders price, purpose, title, location, ver mais, and specs matching the preview card', () => {
    const onSelect = vi.fn()
    render(<PropertyCard property={mockProperty} onSelect={onSelect} />)

    expect(screen.getByText(/R\$\s*920\.000/)).toBeInTheDocument()
    expect(screen.getAllByText(/^Venda$/i).length).toBeGreaterThanOrEqual(1)
    expect(
      screen.getByRole('heading', {
        name: 'Casa com quintal e área gourmet no Ariribá',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Ariribá · Balneário Camboriú · SC'),
    ).toBeInTheDocument()
    expect(screen.getByText('180 m²')).toBeInTheDocument()
    expect(screen.getByText('3 quartos')).toBeInTheDocument()
    expect(screen.getByText('2 banheiros')).toBeInTheDocument()
    expect(screen.getByText('2 vagas')).toBeInTheDocument()

    const verMais = screen.getByRole('link', {
      name: /Ver detalhes de Casa com quintal e área gourmet no Ariribá/i,
    })
    expect(verMais).toHaveAttribute('href', '/imovel/KL-101')
    fireEvent.click(verMais)
    expect(onSelect).toHaveBeenCalledWith(mockProperty)
  })

  it('allows opening ver mais in a new tab with modifier keys or middle click without triggering SPA selection', () => {
    const onSelect = vi.fn()
    render(<PropertyCard property={mockProperty} onSelect={onSelect} />)

    const verMais = screen.getByRole('link', {
      name: /Ver detalhes de Casa com quintal e área gourmet no Ariribá/i,
    })
    expect(verMais).toHaveAttribute('href', '/imovel/KL-101')

    const ctrlClickNotPrevented = fireEvent.click(verMais, { ctrlKey: true })
    expect(ctrlClickNotPrevented).toBe(true)
    expect(onSelect).not.toHaveBeenCalled()

    const metaClickNotPrevented = fireEvent.click(verMais, { metaKey: true })
    expect(metaClickNotPrevented).toBe(true)
    expect(onSelect).not.toHaveBeenCalled()

    const middleClickNotPrevented = fireEvent.click(verMais, { button: 1 })
    expect(middleClickNotPrevented).toBe(true)
    expect(onSelect).not.toHaveBeenCalled()

    const plainClickNotPrevented = fireEvent.click(verMais)
    expect(plainClickNotPrevented).toBe(false)
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(mockProperty)
  })

  it('cycles through carousel images and toggles favorite without selecting the card', () => {
    const onSelect = vi.fn()
    render(<PropertyCard property={mockProperty} onSelect={onSelect} />)

    const getActiveImage = () =>
      screen
        .getAllByRole('img', {
          name: /Casa com quintal e área gourmet no Ariribá/i,
        })
        .at(-1)

    expect(getActiveImage()).toHaveAttribute(
      'src',
      'https://example.com/foto-1.jpg',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Próxima foto' }))
    expect(getActiveImage()).toHaveAttribute(
      'src',
      'https://example.com/foto-2.jpg',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }))
    expect(getActiveImage()).toHaveAttribute(
      'src',
      'https://example.com/foto-1.jpg',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }))
    expect(getActiveImage()).toHaveAttribute(
      'src',
      'https://example.com/foto-3.jpg',
    )

    expect(
      screen.queryByRole('button', { name: /Ir para foto/i }),
    ).not.toBeInTheDocument()

    const favBtn = screen.getByRole('button', { name: 'Salvar imóvel' })
    fireEvent.click(favBtn)
    expect(favBtn).toHaveAttribute('aria-pressed', 'true')
    expect(favBtn).toHaveClass('text-[#1E1E40]')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('renders fallback placeholder when property has no images', () => {
    render(<PropertyCard property={{ ...mockProperty, images: [] }} />)

    expect(screen.getByText('Sem foto')).toBeInTheDocument()
  })

  it('supports controlled favorite state via isSaved and onToggleFavorite', () => {
    const onSelect = vi.fn()
    const onToggleFavorite = vi.fn()

    const { rerender } = render(
      <PropertyCard
        property={mockProperty}
        onSelect={onSelect}
        isSaved={false}
        onToggleFavorite={onToggleFavorite}
      />,
    )

    const favBtn = screen.getByRole('button', { name: 'Salvar imóvel' })
    expect(favBtn).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(favBtn)
    expect(onToggleFavorite).toHaveBeenCalledWith(mockProperty)
    expect(onSelect).not.toHaveBeenCalled()
    expect(favBtn).toHaveAttribute('aria-pressed', 'false')

    rerender(
      <PropertyCard
        property={mockProperty}
        onSelect={onSelect}
        isSaved={true}
        onToggleFavorite={onToggleFavorite}
      />,
    )
    expect(favBtn).toHaveAttribute('aria-pressed', 'true')
  })

  it('colors the image chip for Venda', () => {
    render(<PropertyCard property={mockProperty} />)

    const saleChips = screen.getAllByText('Venda')
    const saleImageChip = saleChips.find((el) =>
      el.className.includes('rounded-full'),
    )
    expect(saleImageChip).toHaveClass('text-[#E95D13]')
  })

  it('renders a "Vídeo" badge when property has videos while keeping carousel photo-only', () => {
    const propertyWithVideo: Property = {
      ...mockProperty,
      videos: [
        {
          url: 'https://example.com/tour.mp4',
          posterUrl: 'https://example.com/tour-poster.jpg',
        },
      ],
    }

    const { container } = render(<PropertyCard property={propertyWithVideo} />)

    expect(screen.getByText('Vídeo')).toBeInTheDocument()
    expect(container.querySelector('video')).toBeNull()

    const activeImg = screen
      .getAllByRole('img', {
        name: /Casa com quintal e área gourmet no Ariribá/i,
      })
      .at(-1)
    expect(activeImg).toHaveAttribute('src', 'https://example.com/foto-1.jpg')
  })

  it('does not render a "Vídeo" badge when property has no videos or empty videos array', () => {
    const { rerender } = render(<PropertyCard property={mockProperty} />)
    expect(screen.queryByText('Vídeo')).not.toBeInTheDocument()

    rerender(<PropertyCard property={{ ...mockProperty, videos: [] }} />)
    expect(screen.queryByText('Vídeo')).not.toBeInTheDocument()
  })
})
