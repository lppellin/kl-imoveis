import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

describe('App Home Page & Navigation', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
    window.scrollTo = vi.fn()
    Element.prototype.scrollIntoView = vi.fn()
  })

  it('renders redesigned home sections, featured properties, and footer', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: /O imóvel ideal/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('Anúncios verificados')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Imóveis em destaque' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Simples do primeiro contato à chave',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Tem um imóvel para vender ou alugar?',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Entrar em contato/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('@kelwim_longo')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
  })

  it('filters properties by location and allows clearing filters on empty state', () => {
    render(<App />)

    const locationInput = screen.getByPlaceholderText('Cidade ou bairro')
    fireEvent.change(locationInput, { target: { value: 'Itapema' } })
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).not.toBeInTheDocument()

    fireEvent.change(locationInput, { target: { value: 'Cidade Inexistente' } })
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(
      screen.getByText(/Nenhum imóvel encontrado/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
  })

  it('navigates to property details page when clicking a card and returns home via header', () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    )

    expect(window.location.pathname).toBe('/imovel/KL-101')
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Entrar em contato' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: /Kelwim\s*Imóveis/i }))
    expect(window.location.pathname).toBe('/')
    expect(
      screen.getByRole('heading', { name: 'Imóveis em destaque' }),
    ).toBeInTheDocument()
  })
})
