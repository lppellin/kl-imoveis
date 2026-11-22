import { fireEvent, render, screen } from '@testing-library/react'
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

    // Step 2: choose Casa, Apartamento, Terreno
    fireEvent.click(screen.getByRole('button', { name: /Apartamentos/i }))

    // Step 3: City, optional Neighborhood, Price, and Mais filtros
    fireEvent.change(screen.getByLabelText('Cidade'), {
      target: { value: 'Itapema' },
    })
    fireEvent.change(screen.getByLabelText('Bairro (opcional)'), {
      target: { value: 'Meia Praia' },
    })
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
        type: 'Apartamento',
        city: 'Itapema',
        neighborhood: 'Meia Praia',
        maxPrice: 5000,
        minBedrooms: 2,
        minParkingSpaces: 1,
      }),
    )
  })

  it('triggers purpose-only search when clicking Ver todos in step 2', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('button', { name: /Comprar/i }))
    fireEvent.click(screen.getByRole('button', { name: /Ver todos/i }))

    expect(onSearch).toHaveBeenCalledWith({
      purpose: 'Venda',
      type: '',
    })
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

    fireEvent.change(screen.getByLabelText('Cidade'), {
      target: { value: 'Rio dos Cedros' },
    })
    fireEvent.change(screen.getByLabelText('Bairro (opcional)'), {
      target: { value: 'Cruzeiro' },
    })
    expect(screen.getByLabelText('Cidade')).toHaveValue('Rio dos Cedros')
    expect(screen.getByLabelText('Bairro (opcional)')).toHaveValue('Cruzeiro')

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    expect(screen.getByText('1 imóvel encontrado')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Apartamento' }))

    expect(screen.getByLabelText('Cidade')).toHaveValue('')
    expect(screen.getByLabelText('Bairro (opcional)')).toHaveValue('')
    expect(screen.getByText('1 imóvel encontrado')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        purpose: 'Venda',
        type: 'Apartamento',
        city: '',
        neighborhood: '',
      }),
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
          city: 'Itapema',
          maxPrice: 5000,
        }}
      />,
    )

    expect(screen.getByLabelText('Cidade')).toHaveValue('Itapema')
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('5000')

    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        compact
        selectedPurpose="Venda"
        activeCriteria={{
          purpose: 'Venda',
          city: 'Balneário Camboriú',
        }}
      />,
    )

    expect(screen.getByLabelText('Cidade')).toHaveValue('Balneário Camboriú')
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('')
  })
})
