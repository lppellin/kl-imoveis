import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import {
  createProperty,
  FALLBACK_STORAGE_KEY,
  resetFallbackProperties,
} from './services/propertyRepository'

describe('App Home Page & Navigation', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
    window.scrollTo = vi.fn()
    Element.prototype.scrollIntoView = vi.fn()
    window.sessionStorage.clear()
    resetFallbackProperties()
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

  it('renders isolated /admin login without public header or footer', () => {
    window.history.pushState({}, '', '/admin')
    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'Painel Administrativo' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: /O imóvel ideal/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('@kelwim_longo')).not.toBeInTheDocument()
  })

  it('syncs properties created in /admin with the public catalog when returning home', async () => {
    window.history.pushState({}, '', '/admin')
    render(<App />)

    fireEvent.change(screen.getByLabelText('Usuário'), {
      target: { value: 'admin' },
    })
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'admin' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    await screen.findByText('KL-101')
    fireEvent.click(screen.getByRole('button', { name: /Novo imóvel/i }))

    fireEvent.change(screen.getByLabelText(/Código/i), {
      target: { value: 'KL-950' },
    })
    fireEvent.change(screen.getByLabelText(/^Título/i), {
      target: { value: 'Casa Exclusiva Admin' },
    })
    fireEvent.change(screen.getByLabelText(/Bairro/i), {
      target: { value: 'Centro' },
    })
    fireEvent.change(screen.getByLabelText(/Cidade/i), {
      target: { value: 'Itapema' },
    })
    fireEvent.change(screen.getByLabelText(/Área principal/i), {
      target: { value: '195' },
    })
    fireEvent.change(screen.getByLabelText(/Preço/i), {
      target: { value: '980000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))

    await screen.findByText('KL-950')

    fireEvent.click(screen.getByRole('button', { name: /Ver site/i }))

    expect(window.location.pathname).toBe('/')
    expect(
      screen.getByRole('heading', { name: 'Casa Exclusiva Admin' }),
    ).toBeInTheDocument()
  })

  it('updates home catalog when another tab updates localStorage in fallback mode', async () => {
    window.history.pushState({}, '', '/')
    render(<App />)

    await createProperty(
      {
        code: 'KL-960',
        title: 'Casa Outra Aba',
        type: 'Casa',
        purpose: 'Venda',
        neighborhood: 'Centro',
        city: 'Itapema',
        state: 'SC',
        areaM2: 180,
        bedrooms: 3,
        bathrooms: 2,
        parkingSpaces: 2,
        price: 750000,
        images: [],
      },
      null,
    )

    fireEvent(
      window,
      new StorageEvent('storage', { key: FALLBACK_STORAGE_KEY }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Casa Outra Aba' }),
    ).toBeInTheDocument()
  })
})
