import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Property } from '../types/property'
import { PropertyCard } from './PropertyCard'

const mockProperty: Property = {
  id: '1',
  code: 'KL-101',
  title: 'Casa para venda',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Nações',
  city: 'Balneário Camboriú',
  state: 'SC',
  areaM2: 150,
  bedrooms: 2,
  bathrooms: 1,
  parkingSpaces: 1,
  price: 350000,
  images: [
    'https://example.com/foto-1.jpg',
    'https://example.com/foto-2.jpg',
    'https://example.com/foto-3.jpg',
  ],
}

describe('PropertyCard', () => {
  it('renders property details matching the layout', () => {
    render(<PropertyCard property={mockProperty} />)

    expect(screen.getByText('Casa para venda')).toBeInTheDocument()
    expect(screen.getByText('Nações - Balneário Camboriú - SC')).toBeInTheDocument()
    expect(
      screen.getByText('150,00m² - 2 Quartos - 1 Banheiro - 1 Vaga'),
    ).toBeInTheDocument()
    expect(screen.getByText('Venda')).toBeInTheDocument()
    expect(screen.getByText(/R\$\s*350\.000/)).toBeInTheDocument()
  })

  it('cycles through carousel images when clicking next and previous buttons', () => {
    render(<PropertyCard property={mockProperty} />)

    const img = screen.getByRole('img', { name: /Casa para venda/i })
    expect(img).toHaveAttribute('src', 'https://example.com/foto-1.jpg')

    fireEvent.click(screen.getByRole('button', { name: 'Próxima foto' }))
    expect(img).toHaveAttribute('src', 'https://example.com/foto-2.jpg')

    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }))
    expect(img).toHaveAttribute('src', 'https://example.com/foto-1.jpg')

    fireEvent.click(screen.getByRole('button', { name: 'Foto anterior' }))
    expect(img).toHaveAttribute('src', 'https://example.com/foto-3.jpg')
  })
})
