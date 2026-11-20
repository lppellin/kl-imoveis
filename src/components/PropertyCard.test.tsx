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

    const verMais = screen.getByRole('button', { name: 'ver mais' })
    fireEvent.click(verMais)
    expect(onSelect).toHaveBeenCalledWith(mockProperty)
  })

  it('cycles through carousel images and toggles favorite without selecting the card', () => {
    const onSelect = vi.fn()
    render(<PropertyCard property={mockProperty} onSelect={onSelect} />)

    const img = screen.getByRole('img', {
      name: /Casa com quintal e área gourmet no Ariribá/i,
    })
    expect(img).toHaveAttribute('src', 'https://example.com/foto-1.jpg')

    fireEvent.click(screen.getByRole('button', { name: 'Próxima foto' }))
    expect(img).toHaveAttribute('src', 'https://example.com/foto-2.jpg')

    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }))
    expect(img).toHaveAttribute('src', 'https://example.com/foto-1.jpg')

    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }))
    expect(img).toHaveAttribute('src', 'https://example.com/foto-3.jpg')

    const favBtn = screen.getByRole('button', { name: 'Salvar imóvel' })
    fireEvent.click(favBtn)
    expect(favBtn).toHaveAttribute('aria-pressed', 'true')
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('renders fallback placeholder when property has no images', () => {
    render(<PropertyCard property={{ ...mockProperty, images: [] }} />)

    expect(screen.getByText('Sem foto')).toBeInTheDocument()
  })
})
