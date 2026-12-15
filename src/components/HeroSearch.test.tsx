import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MOCK_PROPERTIES } from '../data/properties'
import { HeroSearch } from './HeroSearch'

describe('HeroSearch', () => {
  it('selects Tipo dropdown, location, price, and advanced filters directly in the unified bar', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    expect(
      screen.getByText(/CRECI ativo · Atendimento humano/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /O imóvel ideal/i }),
    ).toBeInTheDocument()

    expect(screen.getByRole('button', { name: /^Tipo:/i })).toHaveTextContent(
      'Todos os tipos',
    )
    fireEvent.click(screen.getByRole('button', { name: /^Tipo:/i }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Tipo' })).getByRole(
        'option',
        { name: 'Apartamento' },
      ),
    )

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
      target: { value: '900000' },
    })

    fireEvent.click(screen.getByRole('button', { name: /^Quartos:/i }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Quartos' })).getByRole(
        'option',
        { name: '2 quartos' },
      ),
    )

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    fireEvent.click(screen.getByRole('button', { name: '1+ vagas' }))

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(onSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        types: ['Apartamento'],
        cities: ['Itapema'],
        neighborhoods: ['Meia Praia'],
        maxPrice: 900000,
        minBedrooms: 2,
        minParkingSpaces: 1,
      }),
    )
  })

  it('allows selecting multiple property types in Tipo dropdown and clearing via Desmarcar todos', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('button', { name: /^Tipo:/i }))
    const typeListbox = screen.getByRole('listbox', { name: 'Tipo' })
    fireEvent.click(within(typeListbox).getByRole('option', { name: 'Casa' }))
    fireEvent.click(within(typeListbox).getByRole('option', { name: 'Terreno' }))

    expect(screen.getByRole('button', { name: /^Tipo:/i })).toHaveTextContent(
      'Casa +1',
    )

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenCalledWith({
      types: ['Casa', 'Terreno'],
    })

    fireEvent.click(screen.getByRole('button', { name: /^Tipo:/i }))
    fireEvent.click(screen.getByRole('button', { name: /Desmarcar todos/i }))
    expect(screen.getByRole('button', { name: /^Tipo:/i })).toHaveTextContent(
      'Todos os tipos',
    )

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenLastCalledWith({
      types: [],
    })
  })

  it('clears filters in compact mode', () => {
    const onSearch = vi.fn()
    render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        compact
        activeCriteria={{
          cities: ['Balneário Camboriú'],
          maxPrice: 1000000,
        }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    expect(screen.getByLabelText('Código do imóvel')).toBeInTheDocument()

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

  it('resets draft when activeCriteria is cleared', () => {
    const onSearch = vi.fn()
    const { rerender } = render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        activeCriteria={{ cities: ['Itapema'] }}
      />,
    )

    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Itapema',
    )

    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        activeCriteria={{}}
      />,
    )

    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Todas as cidades',
    )
  })

  it('clears stale city and neighborhood when switching type in Mais filtros narrows catalog options', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('button', { name: /^Tipo:/i }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Tipo' })).getByRole(
        'option',
        { name: 'Casa' },
      ),
    )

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

    fireEvent.click(screen.getByRole('button', { name: /^Tipo:/i }))
    const typeListbox = screen.getByRole('listbox', { name: 'Tipo' })
    fireEvent.click(within(typeListbox).getByRole('option', { name: 'Casa' }))
    fireEvent.click(
      within(typeListbox).getByRole('option', { name: 'Apartamento' }),
    )

    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Todas as cidades',
    )
    expect(
      screen.getByRole('button', { name: /^Bairro \(opcional\):/i }),
    ).toHaveTextContent('Todos os bairros')
    expect(
      screen.getByRole('button', { name: /Buscar imóveis/i }),
    ).toHaveTextContent('4')

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({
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
        activeCriteria={{
          cities: ['Itapema'],
          maxPrice: 800000,
        }}
      />,
    )

    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Itapema',
    )
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('800.000')

    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        compact
        activeCriteria={{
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
          activeCriteria={{ cities: ['Itapema'] }}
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
