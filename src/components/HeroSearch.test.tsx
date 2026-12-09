import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MOCK_PROPERTIES } from '../data/properties'
import { HeroSearch } from './HeroSearch'

describe('HeroSearch', () => {
  it('walks through wizard steps 1 -> 2 -> 3 and submits location, price, and advanced filters', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    expect(
      screen.getByText(/CRECI ativo · Atendimento humano/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /O imóvel ideal/i }),
    ).toBeInTheDocument()

    // Step 1: choose Comprar or Alugar
    fireEvent.click(screen.getByRole('button', { name: /Alugar/i }))

    // Step 2: choose Casa, Apartamento, Terreno and click Avançar
    fireEvent.click(screen.getByRole('button', { name: /Apartamentos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))

    // Step 3: City, optional Neighborhood, Price, and Mais filtros
    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Cidade' })).getByRole(
        'option',
        { name: 'Itapema' },
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: /^Bairro \(opcional\):/i }))
    fireEvent.click(
      within(
        screen.getByRole('listbox', { name: 'Bairro (opcional)' }),
      ).getByRole('option', { name: 'Meia Praia' }),
    )
    fireEvent.change(screen.getByLabelText('Preço máximo'), {
      target: { value: '5000' },
    })

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    fireEvent.click(screen.getByRole('button', { name: '2+ quartos' }))
    fireEvent.click(screen.getByRole('button', { name: '1+ vagas' }))

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(onSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        purpose: 'Aluguel',
        types: ['Apartamento'],
        cities: ['Itapema'],
        neighborhoods: ['Meia Praia'],
        maxPrice: 5000,
        minBedrooms: 2,
        minParkingSpaces: 1,
      }),
    )
  })

  it('skips step 2 when clicking Todos in step 1 and advances to step 3 when clicking Todos in step 2', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    // Step 1 -> Todos skips step 2 and goes directly to step 3
    fireEvent.click(screen.getByRole('button', { name: /^Todos/i }))

    expect(onSearch).not.toHaveBeenCalled()
    expect(screen.getByText(/Passo 3 de 3/i)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Comprar ou Alugar' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Todos os tipos' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Cidade')).toBeInTheDocument()

    // Voltar from step 3 without purpose returns to step 1
    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }))
    expect(screen.getByText(/Passo 1 de 3/i)).toBeInTheDocument()

    // Step 1 -> Comprar -> Step 2 -> Todos goes to step 3 with Todos os tipos
    fireEvent.click(screen.getByRole('button', { name: /Comprar/i }))
    fireEvent.click(screen.getByRole('button', { name: /^Todos/i }))

    expect(onSearch).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Comprar' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Todos os tipos' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenCalledWith({
      purpose: 'Venda',
      types: [],
    })
  })

  it('allows selecting multiple property types in step 2, updates Todos to Avançar, and preserves selection when going back', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('button', { name: /Comprar/i }))
    expect(screen.getByRole('button', { name: /^Todos/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Casas/i }))
    fireEvent.click(screen.getByRole('button', { name: /Terrenos/i }))

    expect(
      screen.queryByRole('button', { name: /^Todos/i }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))

    expect(screen.getByText(/Passo 3 de 3/i)).toBeInTheDocument()
    const typeChip = screen.getByRole('button', { name: 'Casas, Terrenos' })
    expect(typeChip).toBeInTheDocument()

    // Returning to step 2 keeps previous multi-type selection
    fireEvent.click(typeChip)
    expect(screen.getByRole('button', { name: /Casas/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /Terrenos/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenCalledWith({
      purpose: 'Venda',
      types: ['Casa', 'Terreno'],
    })
  })

  it('triggers immediate search when switching purpose tabs including Todos in compact mode', () => {
    const onSearch = vi.fn()
    render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        compact
        selectedPurpose="Venda"
        activeCriteria={{
          purpose: 'Venda',
          cities: ['Balneário Camboriú'],
          maxPrice: 1000000,
        }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    expect(screen.getByLabelText('Código do imóvel')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }))

    expect(screen.queryByLabelText('Código do imóvel')).not.toBeInTheDocument()
    expect(onSearch).toHaveBeenLastCalledWith({
      purpose: '',
      cities: ['Balneário Camboriú'],
      minPrice: undefined,
      maxPrice: undefined,
    })

    fireEvent.click(screen.getByRole('tab', { name: 'Alugar' }))
    expect(onSearch).toHaveBeenLastCalledWith({
      purpose: 'Aluguel',
      cities: ['Balneário Camboriú'],
      minPrice: undefined,
      maxPrice: undefined,
    })

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(onSearch).toHaveBeenLastCalledWith({})
  })

  it('keeps a fixed minimum hero height in non-compact mode so wizard steps do not shift background layout', () => {
    const { container } = render(
      <HeroSearch properties={MOCK_PROPERTIES} onSearch={vi.fn()} />,
    )

    const section = container.querySelector('section')
    expect(section).toHaveClass(
      'min-h-[560px]',
      'sm:min-h-[640px]',
      'lg:min-h-[700px]',
    )
  })

  it('starts directly in step 3 when compact mode is active', () => {
    render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={vi.fn()}
        compact
      />,
    )

    expect(screen.getByLabelText('Cidade')).toBeInTheDocument()
    expect(screen.getByLabelText('Bairro (opcional)')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Mais filtros/i }),
    ).toBeInTheDocument()
  })

  it('syncs external selectedPurpose to step 2 and resets to step 1 when activeCriteria is cleared', () => {
    const onSearch = vi.fn()
    const { rerender } = render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        selectedPurpose={undefined}
        activeCriteria={{}}
      />,
    )

    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        selectedPurpose="Venda"
        activeCriteria={{ purpose: 'Venda' }}
      />,
    )

    expect(screen.getByText(/Passo 2 de 3 · Comprar/i)).toBeInTheDocument()

    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        selectedPurpose={undefined}
        activeCriteria={{}}
      />,
    )

    expect(screen.getByText(/Passo 1 de 3/i)).toBeInTheDocument()
  })

  it('preserves min/max price when selectedPurpose echoes wizard choice, but clears price on external purpose switch', () => {
    const onSearch = vi.fn()
    const { rerender } = render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        selectedPurpose={undefined}
        activeCriteria={{}}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Alugar/i }))
    fireEvent.click(screen.getByRole('button', { name: /Apartamentos/i }))
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))
    fireEvent.change(screen.getByLabelText('Preço mínimo'), {
      target: { value: '2000' },
    })
    fireEvent.change(screen.getByLabelText('Preço máximo'), {
      target: { value: '4000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    const submitted = onSearch.mock.calls[0][0]
    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        selectedPurpose="Aluguel"
        activeCriteria={submitted}
      />,
    )

    expect(screen.getByLabelText('Preço mínimo')).toHaveValue('2000')
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('4000')

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        purpose: 'Aluguel',
        minPrice: 2000,
        maxPrice: 4000,
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    expect(screen.getByLabelText('Código do imóvel')).toBeInTheDocument()

    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        selectedPurpose="Venda"
        activeCriteria={{ ...submitted, purpose: 'Venda' }}
      />,
    )

    expect(screen.getByLabelText('Preço mínimo')).toHaveValue('')
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('')
    expect(screen.queryByLabelText('Código do imóvel')).not.toBeInTheDocument()
  })

  it('clears stale city and neighborhood when switching type in Mais filtros narrows catalog options', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('button', { name: /Comprar/i }))
    fireEvent.click(screen.getByRole('button', { name: /Casas/i }))
    fireEvent.click(screen.getByRole('button', { name: /Avançar/i }))

    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Cidade' })).getByRole(
        'option',
        { name: 'Rio dos Cedros' },
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: /^Bairro \(opcional\):/i }))
    fireEvent.click(
      within(
        screen.getByRole('listbox', { name: 'Bairro (opcional)' }),
      ).getByRole('option', { name: 'Cruzeiro' }),
    )
    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Rio dos Cedros',
    )
    expect(
      screen.getByRole('button', { name: /^Bairro \(opcional\):/i }),
    ).toHaveTextContent('Cruzeiro')

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    expect(screen.getByText('1 imóvel encontrado')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Casa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apartamento' }))

    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Todas as cidades',
    )
    expect(
      screen.getByRole('button', { name: /^Bairro \(opcional\):/i }),
    ).toHaveTextContent('Todos os bairros')
    expect(screen.getByText('1 imóvel encontrado')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        purpose: 'Venda',
        types: ['Apartamento'],
        cities: [],
        neighborhoods: [],
      }),
    )
  })

  it('allows selecting multiple cities and neighborhoods and unchecking all via Desmarcar todos', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} compact />)

    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    const cityListbox = screen.getByRole('listbox', { name: 'Cidade' })
    fireEvent.click(
      within(cityListbox).getByRole('option', { name: 'Balneário Camboriú' }),
    )
    fireEvent.click(
      within(cityListbox).getByRole('option', { name: 'Itapema' }),
    )
    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Balneário Camboriú +1',
    )

    fireEvent.click(screen.getByRole('button', { name: /^Bairro \(opcional\):/i }))
    const neighborhoodListbox = screen.getByRole('listbox', {
      name: 'Bairro (opcional)',
    })
    fireEvent.click(
      within(neighborhoodListbox).getByRole('option', { name: 'Centro' }),
    )
    fireEvent.click(
      within(neighborhoodListbox).getByRole('option', { name: 'Meia Praia' }),
    )
    expect(
      screen.getByRole('button', { name: /^Bairro \(opcional\):/i }),
    ).toHaveTextContent('Centro +1')

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        cities: ['Balneário Camboriú', 'Itapema'],
        neighborhoods: ['Centro', 'Meia Praia'],
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    fireEvent.click(
      screen.getByRole('button', { name: /Desmarcar todos/i }),
    )
    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Todas as cidades',
    )
  })

  it('initializes compact filter bar from activeCriteria and syncs when activeCriteria changes externally', () => {
    const onSearch = vi.fn()
    const { rerender } = render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        compact
        selectedPurpose="Aluguel"
        activeCriteria={{
          purpose: 'Aluguel',
          cities: ['Itapema'],
          maxPrice: 5000,
        }}
      />,
    )

    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Itapema',
    )
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('5000')

    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        compact
        selectedPurpose="Venda"
        activeCriteria={{
          purpose: 'Venda',
          cities: ['Balneário Camboriú'],
        }}
      />,
    )

    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Balneário Camboriú',
    )
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('')
  })

  it('renders Mais filtros as a connected floating overlay without clipping on the hero section', () => {
    const { container } = render(
      <HeroSearch properties={MOCK_PROPERTIES} onSearch={vi.fn()} compact />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))

    const section = container.querySelector('section')
    expect(section).not.toHaveClass('overflow-hidden')

    const searchBar = screen.getByTestId('search-bar-card')
    expect(searchBar).toHaveClass('rounded-2xl')
    expect(searchBar).not.toHaveClass('rounded-t-2xl')

    const overlay = screen.getByTestId('advanced-filters-overlay')
    expect(overlay).toHaveClass('absolute')
    expect(overlay).not.toHaveClass('pt-3')

    const panel = overlay.firstElementChild
    expect(panel).toHaveClass('rounded-b-2xl')
    expect(panel).not.toHaveClass('rounded-2xl', 'mt-3')
  })

  it('closes Mais filtros on Escape key or clicking outside the search container', () => {
    render(
      <div>
        <HeroSearch properties={MOCK_PROPERTIES} onSearch={vi.fn()} compact />
        <button type="button">Outside target</button>
      </div>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    expect(screen.getByLabelText('Código do imóvel')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByLabelText('Código do imóvel')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    expect(screen.getByLabelText('Código do imóvel')).toBeInTheDocument()

    fireEvent.mouseDown(screen.getByRole('button', { name: /Outside target/i }))
    expect(screen.queryByLabelText('Código do imóvel')).not.toBeInTheDocument()
  })

  it('plays slide-up exit animation before unmounting when CSS animations are active', () => {
    const originalGetComputedStyle = window.getComputedStyle
    const getComputedStyleSpy = vi
      .spyOn(window, 'getComputedStyle')
      .mockImplementation((elt, pseudoElt) => {
        const style = originalGetComputedStyle(elt, pseudoElt)
        if (elt.getAttribute('data-testid') === 'advanced-filters-overlay') {
          return {
            ...style,
            animationName: 'slideUpOverlay',
          } as CSSStyleDeclaration
        }
        return style
      })

    try {
      render(
        <HeroSearch properties={MOCK_PROPERTIES} onSearch={vi.fn()} compact />,
      )

      fireEvent.click(screen.getByRole('button', { name: /^Mais filtros/i }))
      const overlay = screen.getByTestId('advanced-filters-overlay')
      expect(overlay).toHaveClass('animate-slide-down')

      fireEvent.click(screen.getByRole('button', { name: /^Mais filtros/i }))
      expect(overlay).toHaveClass('animate-slide-up', 'pointer-events-none')
      expect(screen.getByLabelText('Código do imóvel')).toBeInTheDocument()

      fireEvent.animationEnd(overlay)
      expect(screen.queryByLabelText('Código do imóvel')).not.toBeInTheDocument()
    } finally {
      getComputedStyleSpy.mockRestore()
    }
  })

  it('renders Mais filtros as a mobile bottom sheet and supports collapsibleOnMobile toggle on <1024px viewports', () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(max-width: 1023px)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    try {
      const onSearch = vi.fn()
      render(
        <HeroSearch
          properties={MOCK_PROPERTIES}
          onSearch={onSearch}
          compact
          collapsibleOnMobile
          activeCriteria={{ purpose: 'Venda' }}
        />,
      )

      const toggleBtn = screen.getByRole('button', {
        name: /Buscar ou filtrar imóveis/i,
      })
      expect(toggleBtn).toBeInTheDocument()
      expect(toggleBtn).toHaveTextContent('1')
      expect(screen.queryByLabelText('Cidade')).not.toBeInTheDocument()

      fireEvent.click(toggleBtn)
      expect(screen.getByLabelText('Cidade')).toBeInTheDocument()

      const mobileHeader = screen.getByTestId('mobile-filters-header')
      expect(
        within(mobileHeader).getByRole('button', { name: 'Limpar filtros' }),
      ).toBeInTheDocument()
      expect(
        within(mobileHeader).getByRole('button', { name: 'Ocultar filtros' }),
      ).toBeInTheDocument()
      expect(
        screen.getAllByRole('button', { name: 'Limpar filtros' }),
      ).toHaveLength(1)

      fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
      const sheetBackdrop = screen.getByTestId('advanced-filters-mobile-sheet')
      expect(sheetBackdrop).toBeInTheDocument()
      expect(
        screen.getByRole('dialog', { name: 'Mais filtros' }),
      ).toBeInTheDocument()

      fireEvent.click(
        screen.getByRole('button', { name: 'Fechar mais filtros' }),
      )
      expect(
        screen.queryByTestId('advanced-filters-mobile-sheet'),
      ).not.toBeInTheDocument()

      fireEvent.click(
        within(mobileHeader).getByRole('button', { name: 'Limpar filtros' }),
      )
      expect(onSearch).toHaveBeenCalledWith({})

      fireEvent.click(screen.getByRole('button', { name: 'Ocultar filtros' }))
      expect(screen.queryByLabelText('Cidade')).not.toBeInTheDocument()
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })

  it('centers search once on first interaction, scrolls further when opening Mais filtros, and skips submit', () => {
    const originalScrollIntoView = Element.prototype.scrollIntoView
    const scrollIntoViewMock = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoViewMock

    try {
      render(
        <HeroSearch
          properties={MOCK_PROPERTIES}
          onSearch={vi.fn()}
          compact
        />,
      )

      fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
      expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)
      expect(scrollIntoViewMock).toHaveBeenLastCalledWith({
        behavior: 'smooth',
        block: 'center',
      })

      // Subsequent interactions inside the bar do not re-scroll
      fireEvent.click(screen.getByRole('button', { name: /^Bairro \(opcional\):/i }))
      expect(scrollIntoViewMock).toHaveBeenCalledTimes(1)

      // Opening Mais filtros scrolls further so the taller panel fits
      fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
      expect(scrollIntoViewMock).toHaveBeenCalledTimes(2)
      expect(scrollIntoViewMock).toHaveBeenLastCalledWith({
        behavior: 'smooth',
        block: 'start',
      })

      // Closing Mais filtros does not scroll
      fireEvent.click(screen.getByRole('button', { name: /^Mais filtros/i }))
      expect(scrollIntoViewMock).toHaveBeenCalledTimes(2)

      scrollIntoViewMock.mockClear()
      fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
      expect(scrollIntoViewMock).not.toHaveBeenCalled()
    } finally {
      Element.prototype.scrollIntoView = originalScrollIntoView
    }
  })
})
