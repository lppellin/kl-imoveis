import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MOCK_PROPERTIES } from '../data/properties'
import { FeaturedPropertiesCarousel } from './FeaturedPropertiesCarousel'

describe('FeaturedPropertiesCarousel', () => {
  it('renders at most 6 properties in a single horizontal row and wires Ver mais button', () => {
    const onViewAll = vi.fn()
    const onSelectProperty = vi.fn()
    const onToggleFavorite = vi.fn()

    render(
      <FeaturedPropertiesCarousel
        properties={MOCK_PROPERTIES}
        favoriteIdSet={new Set()}
        onSelectProperty={onSelectProperty}
        onToggleFavorite={onToggleFavorite}
        onViewAll={onViewAll}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Imóveis em destaque' }),
    ).toBeInTheDocument()

    // MOCK_PROPERTIES has 10 items, carousel must cap at 6
    const articles = screen.getAllByRole('article')
    expect(articles).toHaveLength(6)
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

    fireEvent.click(screen.getByRole('button', { name: 'Ver mais' }))
    expect(onViewAll).toHaveBeenCalledTimes(1)
  })

  it('paginates horizontally when clicking streaming arrow buttons', () => {
    const scrollByMock = vi.fn()

    render(
      <FeaturedPropertiesCarousel
        properties={MOCK_PROPERTIES}
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )

    const track = screen.getByTestId('featured-carousel-track')
    Object.defineProperty(track, 'clientWidth', { value: 900, configurable: true })
    Object.defineProperty(track, 'scrollWidth', { value: 1800, configurable: true })
    Object.defineProperty(track, 'scrollLeft', {
      value: 0,
      writable: true,
      configurable: true,
    })
    track.scrollBy = scrollByMock

    fireEvent.scroll(track)

    const prevBtn = screen.getByRole('button', { name: 'Imóveis anteriores' })
    const nextBtn = screen.getByRole('button', { name: 'Próximos imóveis' })
    expect(prevBtn).toBeDisabled()
    expect(nextBtn).not.toBeDisabled()

    fireEvent.click(nextBtn)
    expect(scrollByMock).toHaveBeenCalledWith({
      left: 900,
      behavior: 'smooth',
    })

    track.scrollLeft = 450
    fireEvent.scroll(track)
    expect(prevBtn).not.toBeDisabled()

    fireEvent.click(prevBtn)
    expect(scrollByMock).toHaveBeenCalledWith({
      left: -900,
      behavior: 'smooth',
    })
  })

  it('renders loading, error, and empty states', () => {
    const { rerender } = render(
      <FeaturedPropertiesCarousel
        properties={[]}
        isLoading
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )
    expect(screen.getByText('Carregando imóveis...')).toBeInTheDocument()

    rerender(
      <FeaturedPropertiesCarousel
        properties={[]}
        loadError="Erro ao carregar"
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Erro ao carregar')

    rerender(
      <FeaturedPropertiesCarousel
        properties={[]}
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )
    expect(
      screen.getByText('Nenhum imóvel disponível no momento.'),
    ).toBeInTheDocument()
  })

  it('wires favorite state and selection callbacks to PropertyCard', () => {
    const onSelectProperty = vi.fn()
    const onToggleFavorite = vi.fn()
    const first = MOCK_PROPERTIES[0]
    const second = MOCK_PROPERTIES[1]

    render(
      <FeaturedPropertiesCarousel
        properties={[first, second]}
        favoriteIdSet={new Set([first.id])}
        onSelectProperty={onSelectProperty}
        onToggleFavorite={onToggleFavorite}
        onViewAll={vi.fn()}
      />,
    )

    const saveButtons = screen.getAllByRole('button', { name: 'Salvar imóvel' })
    expect(saveButtons[0]).toHaveAttribute('aria-pressed', 'true')
    expect(saveButtons[1]).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(saveButtons[1])
    expect(onToggleFavorite).toHaveBeenCalledWith(second)

    fireEvent.click(screen.getAllByRole('article')[0])
    expect(onSelectProperty).toHaveBeenCalledWith(first)
  })

  it('excludes hidden properties and still renders up to 6 visible properties', () => {
    const mixedProperties = MOCK_PROPERTIES.map((property, index) =>
      index === 0 || index === 2 ? { ...property, isHidden: true } : property,
    )

    render(
      <FeaturedPropertiesCarousel
        properties={mixedProperties}
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )

    expect(screen.getAllByRole('article')).toHaveLength(6)
    expect(
      screen.queryByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Casa em condomínio na Praia Brava, Itajaí',
      }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos no bairro Ariribá, Balneário Camboriú',
      }),
    ).toBeInTheDocument()
  })
})
