import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import {
  createProperty,
  FALLBACK_STORAGE_KEY,
  resetFallbackProperties,
} from './services/propertyRepository'

import { FAVORITES_STORAGE_KEY } from './utils/favoritesStorage'

describe('App Home Page & Navigation', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
    window.scrollTo = vi.fn()
    Element.prototype.scrollIntoView = vi.fn()
    window.sessionStorage.clear()
    window.localStorage.clear()
    resetFallbackProperties()
  })

  it('renders redesigned home sections, up to 6 featured properties, and navigates to /imoveis on Ver mais', () => {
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
    expect(screen.getAllByRole('article')).toHaveLength(6)
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Ver mais$/ }))

    expect(window.location.pathname).toBe('/imoveis')
    expect(window.location.search).toBe('')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(10)
  })

  it('navigates to /imoveis with query params through the search wizard and allows clearing filters', () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', { name: /Alugar.*Opções selecionadas/i }),
    )
    fireEvent.click(screen.getByRole('button', { name: /Apartamentos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))
    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Cidade' })).getByRole(
        'option',
        { name: 'Itapema' },
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(window.location.pathname).toBe('/imoveis')
    const params = new URLSearchParams(window.location.search)
    expect(params.get('finalidade')).toBe('Aluguel')
    expect(params.get('tipo')).toBe('Apartamento')
    expect(params.getAll('cidade')).toEqual(['Itapema'])
    expect(
      screen.getByRole('heading', { name: 'Resultados da busca' }),
    ).toBeInTheDocument()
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

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    fireEvent.change(screen.getByLabelText('Código do imóvel'), {
      target: { value: 'KL-999999' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Aplicar filtros/i }))

    expect(window.location.pathname).toBe('/imoveis')
    expect(new URLSearchParams(window.location.search).get('codigo')).toBe(
      'KL-999999',
    )
    expect(
      screen.getByText(/Nenhum imóvel encontrado/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(window.location.pathname).toBe('/imoveis')
    expect(window.location.search).toBe('')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(10)
  })

  it('preserves price filters in compact bar on /imoveis after submitting a wizard search', () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', { name: /Alugar.*Opções selecionadas/i }),
    )
    fireEvent.click(screen.getByRole('button', { name: /Apartamentos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))

    fireEvent.change(screen.getByLabelText('Preço máximo'), {
      target: { value: '4000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(window.location.pathname).toBe('/imoveis')
    expect(new URLSearchParams(window.location.search).get('precoMax')).toBe(
      '4000',
    )
    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento para locação no bairro Pioneiros',
      }),
    ).not.toBeInTheDocument()

    expect(screen.getByLabelText('Preço máximo')).toHaveValue('4000')

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    fireEvent.click(screen.getByRole('button', { name: /Aplicar filtros/i }))

    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento para locação no bairro Pioneiros',
      }),
    ).not.toBeInTheDocument()
  })

  it('navigates to /imoveis?finalidade=... from header and footer and clears incompatible filters', () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', { name: /Alugar.*Opções selecionadas/i }),
    )
    fireEvent.click(screen.getByRole('button', { name: /Apartamentos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))
    fireEvent.change(screen.getByLabelText('Preço máximo'), {
      target: { value: '4000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()

    const mainNav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    fireEvent.click(within(mainNav).getByRole('link', { name: 'Comprar' }))

    expect(window.location.pathname).toBe('/imoveis')
    expect(window.location.search).toBe('?finalidade=Venda')
    expect(
      screen.getByRole('heading', { name: 'Imóveis à venda' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Apartamento com 3 quartos em Balneário Camboriú, no Centro',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('')

    const footer = screen.getByRole('contentinfo')
    fireEvent.click(within(footer).getByRole('link', { name: 'Alugar' }))

    expect(window.location.pathname).toBe('/imoveis')
    expect(window.location.search).toBe('?finalidade=Aluguel')
    expect(
      screen.getByRole('heading', { name: 'Imóveis para alugar' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento com 3 quartos em Balneário Camboriú, no Centro',
      }),
    ).not.toBeInTheDocument()
  })

  it('loads filtered listings directly from /imoveis query params, pre-fills compact bar, and syncs on popstate', () => {
    window.history.pushState({}, '', '/imoveis?finalidade=Aluguel&cidade=Itapema')
    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'Resultados da busca' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Alugar' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Itapema',
    )
    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento para locação no bairro Pioneiros',
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Casa para locação no bairro Ressacada, Itajaí',
      }),
    ).not.toBeInTheDocument()

    window.history.pushState({}, '', '/imoveis?finalidade=Venda')
    fireEvent(window, new PopStateEvent('popstate'))

    expect(
      screen.getByRole('heading', { name: 'Imóveis à venda' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Comprar' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(window.location.pathname).toBe('/imoveis')
    expect(window.location.search).toBe('')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(10)
  })

  it('navigates to /imoveis with purpose filter after clicking Todos in wizard step 2 and submitting', () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', { name: /Comprar.*Imóveis à venda/i }),
    )
    fireEvent.click(screen.getByRole('button', { name: /^Todos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(window.location.pathname).toBe('/imoveis')
    expect(window.location.search).toBe('?finalidade=Venda')
    expect(
      screen.getByRole('heading', { name: 'Imóveis à venda' }),
    ).toBeInTheDocument()
  })

  it('filters /imoveis by multiple property types when selecting Casas and Terrenos in wizard step 2', () => {
    render(<App />)

    fireEvent.click(
      screen.getByRole('button', { name: /Comprar.*Imóveis à venda/i }),
    )
    fireEvent.click(screen.getByRole('button', { name: /Casas/i }))
    fireEvent.click(screen.getByRole('button', { name: /Terrenos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(window.location.pathname).toBe('/imoveis')
    const params = new URLSearchParams(window.location.search)
    expect(params.get('finalidade')).toBe('Venda')
    expect(params.getAll('tipo')).toEqual(['Casa', 'Terreno'])
    expect(
      screen.getByRole('heading', { name: 'Resultados da busca' }),
    ).toBeInTheDocument()
  })

  it('skips step 2 on step 1 Todos and immediately shows all listings when clicking Todos tab in /imoveis', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: /^Todos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(window.location.pathname).toBe('/imoveis')
    expect(window.location.search).toBe('')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(10)

    fireEvent.click(screen.getByRole('tab', { name: 'Comprar' }))
    expect(window.location.search).toBe('?finalidade=Venda')
    expect(
      screen.getByRole('heading', { name: 'Imóveis à venda' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }))
    expect(window.location.search).toBe('')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(10)
  })

  it('navigates home and scrolls to target section when clicking anchor links off-home', () => {
    window.history.pushState({}, '', '/imoveis')
    render(<App />)

    const mainNav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    fireEvent.click(
      within(mainNav).getByRole('link', { name: 'Como funciona' }),
    )

    expect(window.location.pathname).toBe('/')
    expect(
      screen.getByRole('heading', {
        name: 'Simples do primeiro contato à chave',
      }),
    ).toBeInTheDocument()
    const howItWorksSection = document.getElementById('como-funciona')
    expect(howItWorksSection).not.toBeNull()
    if (!howItWorksSection) {
      throw new Error('#como-funciona section should be mounted')
    }
    const scrollIntoViewMock = vi.mocked(Element.prototype.scrollIntoView)
    expect(howItWorksSection.scrollIntoView).toHaveBeenCalled()
    expect(scrollIntoViewMock.mock.contexts[0]).toBe(howItWorksSection)
    expect(scrollIntoViewMock).toHaveBeenNthCalledWith(1, {
      behavior: 'smooth',
    })

    fireEvent.click(within(mainNav).getByRole('link', { name: 'Favoritos' }))
    expect(window.location.pathname).toBe('/favoritos')

    const footer = screen.getByRole('contentinfo')
    fireEvent.click(within(footer).getByRole('link', { name: 'Anunciar' }))

    expect(window.location.pathname).toBe('/')
    const sellRentSection = document.getElementById('anuncie')
    expect(sellRentSection).not.toBeNull()
    if (!sellRentSection) {
      throw new Error('#anuncie section should be mounted')
    }
    expect(sellRentSection.scrollIntoView).toHaveBeenCalledTimes(2)
    expect(scrollIntoViewMock.mock.contexts[1]).toBe(sellRentSection)
    expect(scrollIntoViewMock).toHaveBeenNthCalledWith(2, {
      behavior: 'smooth',
    })
  })

  it('navigates home when clicking Início in header or footer off-home', () => {
    window.history.pushState({}, '', '/imoveis')
    render(<App />)

    const mainNav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    fireEvent.click(within(mainNav).getByRole('link', { name: 'Início' }))

    expect(window.location.pathname).toBe('/')
    expect(
      screen.getByRole('heading', { name: 'Imóveis em destaque' }),
    ).toBeInTheDocument()

    fireEvent.click(within(mainNav).getByRole('link', { name: 'Favoritos' }))
    expect(window.location.pathname).toBe('/favoritos')

    const footer = screen.getByRole('contentinfo')
    fireEvent.click(within(footer).getByRole('link', { name: 'Início' }))

    expect(window.location.pathname).toBe('/')
    expect(
      screen.getByRole('heading', { name: 'Imóveis em destaque' }),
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

    fireEvent.click(screen.getByRole('link', { name: /Kelwim Longo Imóveis/i }))
    expect(window.location.pathname).toBe('/')
    expect(
      screen.getByRole('heading', { name: 'Imóveis em destaque' }),
    ).toBeInTheDocument()
  })

  it('renders isolated /admin login without public header or footer', async () => {
    window.history.pushState({}, '', '/admin')
    render(<App />)

    expect(
      await screen.findByRole('heading', { name: 'Painel Administrativo' }),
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

    fireEvent.change(await screen.findByLabelText('Usuário'), {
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
      '',
    )

    fireEvent(
      window,
      new StorageEvent('storage', { key: FALLBACK_STORAGE_KEY }),
    )

    expect(
      await screen.findByRole('heading', { name: 'Casa Outra Aba' }),
    ).toBeInTheDocument()
  })

  it('persists favorited properties in localStorage across reloads and displays them on /favoritos', () => {
    window.history.pushState({}, '', '/')
    const { unmount } = render(<App />)

    const saveButtons = screen.getAllByRole('button', { name: 'Salvar imóvel' })
    fireEvent.click(saveButtons[0])
    expect(saveButtons[0]).toHaveAttribute('aria-pressed', 'true')
    expect(
      JSON.parse(window.localStorage.getItem(FAVORITES_STORAGE_KEY) ?? '[]'),
    ).toHaveLength(1)

    unmount()
    render(<App />)

    const reloadedSaveButtons = screen.getAllByRole('button', {
      name: 'Salvar imóvel',
    })
    expect(reloadedSaveButtons[0]).toHaveAttribute('aria-pressed', 'true')

    const footer = screen.getByRole('contentinfo')
    fireEvent.click(within(footer).getByRole('link', { name: 'Favoritos' }))

    expect(window.location.pathname).toBe('/favoritos')
    expect(
      screen.getByRole('heading', { name: 'Imóveis favoritos' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))
    expect(
      screen.getByText(/Nenhum imóvel favoritado ainda/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Explorar imóveis' }))
    expect(window.location.pathname).toBe('/imoveis')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()

    const mainNav = screen.getByRole('navigation', {
      name: 'Navegação principal',
    })
    fireEvent.click(within(mainNav).getByRole('link', { name: 'Favoritos' }))
    expect(window.location.pathname).toBe('/favoritos')
    expect(
      screen.getByRole('heading', { name: 'Imóveis favoritos' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos' }))
    expect(window.location.pathname).toBe('/imoveis')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()
  })

  it('excludes hidden properties from public catalog, favorites, and direct /imovel/:code URL until shown again', async () => {
    window.history.pushState({}, '', '/admin')
    render(<App />)

    fireEvent.change(await screen.findByLabelText('Usuário'), {
      target: { value: 'admin' },
    })
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'admin' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    await screen.findByText('KL-101')
    fireEvent.click(screen.getByRole('button', { name: /Ocultar KL-101/i }))
    await screen.findByText('Oculto')

    fireEvent.click(screen.getByRole('button', { name: /Ver site/i }))

    expect(
      within(screen.getByLabelText('Diferenciais da Kelwim Imóveis')).getByText(
        '9+',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).not.toBeInTheDocument()

    // Direct URL to hidden property should not display it
    window.history.pushState({}, '', '/imovel/KL-101')
    fireEvent(window, new PopStateEvent('popstate'))
    expect(screen.getByText('Imóvel não encontrado.')).toBeInTheDocument()

    // Re-show in /admin and confirm it returns to home
    window.history.pushState({}, '', '/admin')
    fireEvent(window, new PopStateEvent('popstate'))
    await screen.findByText('KL-101')
    fireEvent.click(screen.getByRole('button', { name: /Exibir KL-101/i }))
    await waitFor(() =>
      expect(screen.queryByText('Oculto')).not.toBeInTheDocument(),
    )

    fireEvent.click(screen.getByRole('button', { name: /Ver site/i }))
    expect(
      within(screen.getByLabelText('Diferenciais da Kelwim Imóveis')).getByText(
        '10+',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
  })

  it('sorts listings on /imoveis and variations via catalog sort selector and URL query param', () => {
    window.history.pushState({}, '', '/imoveis?finalidade=Venda')
    render(<App />)

    expect(
      screen.getByRole('heading', { name: 'Imóveis à venda' }),
    ).toBeInTheDocument()

    const sortButton = screen.getByRole('button', { name: /^Ordenar imóveis/i })
    expect(sortButton).toHaveTextContent('Ordenar: Mais recentes')

    fireEvent.click(sortButton)
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Ordenar imóveis' })).getByRole(
        'option',
        { name: 'Maior preço' },
      ),
    )
    expect(sortButton).toHaveTextContent('Ordenar: Maior preço')
    expect(window.location.search).toBe('?finalidade=Venda&ordenar=maior-preco')
    expect(
      screen.getByRole('heading', { name: 'Imóveis à venda' }),
    ).toBeInTheDocument()

    const cardsDesc = screen.getAllByRole('article')
    expect(within(cardsDesc[0]).getByRole('heading')).toHaveTextContent(
      'Cobertura duplex na Barra Sul, Balneário Camboriú',
    )

    fireEvent.click(sortButton)
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Ordenar imóveis' })).getByRole(
        'option',
        { name: 'Menor área (m²)' },
      ),
    )
    expect(window.location.search).toBe('?finalidade=Venda&ordenar=menor-area')
    const cardsAreaAsc = screen.getAllByRole('article')
    expect(within(cardsAreaAsc[0]).getByRole('heading')).toHaveTextContent(
      'Apartamento com 3 quartos em Balneário Camboriú, no Centro',
    )

    // Preserves sort when switching compact purpose tab to Todos
    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }))
    expect(window.location.search).toBe('?ordenar=menor-area')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()
    const cardsAllAreaAsc = screen.getAllByRole('article')
    expect(within(cardsAllAreaAsc[0]).getByRole('heading')).toHaveTextContent(
      'Apartamento para locação no bairro Pioneiros',
    )
  })

  it('progressively loads /imoveis listings 12 at a time via IntersectionObserver and fallback button, and resets on filter/sort change', async () => {
    for (let i = 1; i <= 15; i++) {
      await createProperty({
        code: `KL-2${String(i).padStart(2, '0')}`,
        title: `Imóvel Extra ${i}`,
        type: 'Apartamento',
        purpose: 'Venda',
        neighborhood: 'Centro',
        city: 'Itajaí',
        state: 'SC',
        areaM2: 100 + i,
        bedrooms: 2,
        bathrooms: 1,
        parkingSpaces: 1,
        price: 500000 + i * 1000,
        images: [],
      })
    }

    let observerCallback: IntersectionObserverCallback | null = null
    let observerOptions: IntersectionObserverInit | undefined
    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null
      readonly rootMargin = '0px'
      readonly scrollMargin = '0px'
      readonly thresholds = [0]
      constructor(
        cb: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        observerCallback = cb
        observerOptions = options
      }
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
      takeRecords = vi.fn(() => [])
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)

    try {
      window.history.pushState({}, '', '/imoveis')
      render(<App />)

      // 25 total items -> initially renders 12 cards and observes with rootMargin 0px
      expect(screen.getAllByRole('article')).toHaveLength(12)
      expect(observerOptions?.rootMargin).toBe('0px')
      const loadMoreBtn = screen.getByRole('button', {
        name: /Carregar mais imóveis/i,
      })
      expect(loadMoreBtn).toBeInTheDocument()

      // IntersectionObserver does not load at scrollY = 0, then triggers next batch of 12 once scrolled
      expect(observerCallback).not.toBeNull()
      const { act } = await import('@testing-library/react')
      act(() => {
        observerCallback?.(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as IntersectionObserver,
        )
      })
      expect(screen.getAllByRole('article')).toHaveLength(12)

      const scrollYSpy = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(1200)
      act(() => {
        observerCallback?.(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as IntersectionObserver,
        )
      })
      scrollYSpy.mockRestore()
      expect(screen.getAllByRole('article')).toHaveLength(24)

      // Fallback button loads the remaining 1 card -> 25 cards, then disappears
      fireEvent.click(
        screen.getByRole('button', { name: /Carregar mais imóveis/i }),
      )
      expect(screen.getAllByRole('article')).toHaveLength(25)
      expect(
        screen.queryByRole('button', { name: /Carregar mais imóveis/i }),
      ).not.toBeInTheDocument()

      // Changing sort resets visible items back to 12
      fireEvent.click(screen.getByRole('button', { name: /^Ordenar imóveis/i }))
      fireEvent.click(
        within(
          screen.getByRole('listbox', { name: 'Ordenar imóveis' }),
        ).getByRole('option', { name: 'Maior preço' }),
      )
      expect(screen.getAllByRole('article')).toHaveLength(12)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('scrolls instantly to top on route navigation and returns to the last search from property details', () => {
    window.history.pushState({}, '', '/imoveis?finalidade=Venda&ordenar=maior-preco')
    const { unmount } = render(<App />)

    const cards = screen.getAllByRole('article')
    expect(cards.length).toBeGreaterThan(0)
    fireEvent.click(cards[0])

    expect(window.location.pathname).toMatch(/^\/imovel\//)
    expect(window.scrollTo).toHaveBeenLastCalledWith(0, 0)

    const backLink = screen.getByRole('link', {
      name: /Voltar para a busca/i,
    })
    expect(backLink).toHaveAttribute(
      'href',
      '/imoveis?finalidade=Venda&ordenar=maior-preco',
    )

    fireEvent.click(backLink)
    expect(window.location.pathname).toBe('/imoveis')
    expect(window.location.search).toBe('?finalidade=Venda&ordenar=maior-preco')
    expect(
      screen.getByRole('heading', { name: 'Imóveis à venda' }),
    ).toBeInTheDocument()

    // Also preserves last search URL across a fresh mount (e.g. opened in a new tab)
    unmount()
    window.history.pushState({}, '', '/imovel/KL-101')
    render(<App />)
    expect(
      screen.getByRole('link', { name: /Voltar para a busca/i }),
    ).toHaveAttribute('href', '/imoveis?finalidade=Venda&ordenar=maior-preco')
  })

  it('toggles favorite from property details page and syncs with /favoritos', () => {
    window.history.pushState({}, '', '/imovel/KL-101')
    render(<App />)

    const saveButton = screen.getByRole('button', { name: /Salvar imóvel/i })
    expect(saveButton).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(saveButton)
    expect(
      screen.getByRole('button', { name: /Remover dos favoritos/i }),
    ).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getAllByRole('link', { name: 'Favoritos' })[0])
    expect(
      screen.getByRole('heading', { name: 'Imóveis favoritos' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(1)
    expect(
      screen.getByText('Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro'),
    ).toBeInTheDocument()
  })

  it('scrolls back to the opened property card when returning to /imoveis via back button or browser popstate', () => {
    const scrollIntoViewSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoViewSpy

    window.history.pushState({}, '', '/imoveis')
    render(<App />)

    const cards = screen.getAllByRole('article')
    expect(cards.length).toBeGreaterThanOrEqual(5)
    const fifthCardHeading = within(cards[4]).getByRole('heading').textContent
    fireEvent.click(cards[4])

    expect(window.location.pathname).toMatch(/^\/imovel\//)
    ;(window.scrollTo as ReturnType<typeof vi.fn>).mockClear()
    scrollIntoViewSpy.mockClear()

    // Return via "Voltar para a busca" button
    fireEvent.click(
      screen.getByRole('link', { name: /Voltar para a busca/i }),
    )

    expect(window.location.pathname).toBe('/imoveis')
    expect(window.scrollTo).not.toHaveBeenCalled()
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1)
    expect(scrollIntoViewSpy).toHaveBeenCalledWith({
      block: 'center',
      behavior: 'auto',
    })
    const scrolledCard = scrollIntoViewSpy.mock.instances[0] as HTMLElement
    expect(within(scrolledCard).getByRole('heading')).toHaveTextContent(
      fifthCardHeading ?? '',
    )

    // Open 5th card again and return via browser Back (popstate)
    fireEvent.click(screen.getAllByRole('article')[4])
    ;(window.scrollTo as ReturnType<typeof vi.fn>).mockClear()
    scrollIntoViewSpy.mockClear()

    window.history.pushState({}, '', '/imoveis')
    fireEvent(window, new PopStateEvent('popstate'))

    expect(window.scrollTo).not.toHaveBeenCalled()
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1)
    expect(scrollIntoViewSpy).toHaveBeenCalledWith({
      block: 'center',
      behavior: 'auto',
    })
    const popstateScrolledCard = scrollIntoViewSpy.mock
      .instances[0] as HTMLElement
    expect(within(popstateScrolledCard).getByRole('heading')).toHaveTextContent(
      fifthCardHeading ?? '',
    )
  })

  it('expands paginated listings and scrolls to the opened property when returning to an item beyond the first 12', async () => {
    for (let i = 1; i <= 15; i++) {
      await createProperty({
        code: `KL-3${String(i).padStart(2, '0')}`,
        title: `Imóvel Paginado ${i}`,
        type: 'Apartamento',
        purpose: 'Venda',
        neighborhood: 'Centro',
        city: 'Itajaí',
        state: 'SC',
        areaM2: 100 + i,
        bedrooms: 2,
        bathrooms: 1,
        parkingSpaces: 1,
        price: 500000 + i * 1000,
        images: [],
      })
    }

    const scrollIntoViewSpy = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoViewSpy

    window.history.pushState({}, '', '/imoveis')
    const { unmount } = render(<App />)

    fireEvent.click(
      screen.getByRole('button', { name: /Carregar mais imóveis/i }),
    )
    const expandedCards = screen.getAllByRole('article')
    expect(expandedCards).toHaveLength(24)

    const fifteenthHeading = within(expandedCards[14]).getByRole('heading')
      .textContent
    fireEvent.click(expandedCards[14])

    expect(window.location.pathname).toMatch(/^\/imovel\//)
    scrollIntoViewSpy.mockClear()

    fireEvent.click(
      screen.getByRole('link', { name: /Voltar para a busca/i }),
    )

    expect(screen.getAllByRole('article')).toHaveLength(24)
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1)
    const scrolledCard = scrollIntoViewSpy.mock.instances[0] as HTMLElement
    expect(within(scrolledCard).getByRole('heading')).toHaveTextContent(
      fifteenthHeading ?? '',
    )

    // Also expands from initial 12 when returning after a fresh mount on the property URL
    fireEvent.click(screen.getAllByRole('article')[14])
    unmount()
    scrollIntoViewSpy.mockClear()
    render(<App />)

    fireEvent.click(
      screen.getByRole('link', { name: /Voltar para a busca/i }),
    )
    expect(screen.getAllByRole('article')).toHaveLength(24)
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1)
    const freshScrolledCard = scrollIntoViewSpy.mock
      .instances[0] as HTMLElement
    expect(within(freshScrolledCard).getByRole('heading')).toHaveTextContent(
      fifteenthHeading ?? '',
    )
  })
})
