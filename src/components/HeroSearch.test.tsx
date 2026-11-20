import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HeroSearch } from './HeroSearch'

describe('HeroSearch', () => {
  it('renders hero copy, search fields, popular chips, and omits code search', () => {
    render(<HeroSearch onSearch={vi.fn()} />)

    expect(
      screen.getByText(/CRECI ativo · Atendimento humano/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /O imóvel ideal/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Comprar' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Alugar' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Cidade ou bairro')).toBeInTheDocument()
    expect(screen.getByLabelText('Tipo de imóvel')).toBeInTheDocument()
    expect(screen.getByLabelText('Faixa de preço')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Buscar imóveis/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Centro' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Barra Sul' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Pioneiros' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Praia Brava' }),
    ).toBeInTheDocument()

    expect(
      screen.queryByText(/Buscar por código/i),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText(/Busca por código/i),
    ).not.toBeInTheDocument()
  })

  it('submits selected tab, location, type, and price range', () => {
    const onSearch = vi.fn()
    render(<HeroSearch onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('tab', { name: 'Alugar' }))
    fireEvent.change(screen.getByPlaceholderText('Cidade ou bairro'), {
      target: { value: 'Itapema' },
    })
    fireEvent.change(screen.getByLabelText('Tipo de imóvel'), {
      target: { value: 'Apartamento' },
    })
    fireEvent.change(screen.getByLabelText('Faixa de preço'), {
      target: { value: '5000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(onSearch).toHaveBeenLastCalledWith({
      purpose: 'Aluguel',
      type: 'Apartamento',
      locationQuery: 'Itapema',
      maxPrice: 5000,
    })
  })

  it('filters immediately when clicking a Mais buscados chip', () => {
    const onSearch = vi.fn()
    render(<HeroSearch onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('button', { name: 'Praia Brava' }))

    expect(onSearch).toHaveBeenCalledWith({
      purpose: '',
      type: '',
      locationQuery: 'Praia Brava',
      maxPrice: undefined,
    })
  })
})
