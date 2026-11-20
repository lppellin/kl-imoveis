import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SearchAdvancedPanel } from './SearchAdvancedPanel'
import { SearchFilterBar } from './SearchFilterBar'

const mockOptions = {
  purposeCounts: { Venda: 4, Aluguel: 2 },
  typeCounts: { Casa: 2, Apartamento: 2, Cobertura: 1, Terreno: 1 },
  cities: ['Balneário Camboriú', 'Itapema'],
  neighborhoods: ['Barra Sul', 'Centro'],
  furnishedStatuses: ['Mobiliado', 'Sem mobília'],
}

describe('SearchFilterBar', () => {
  it('renders city, optional neighborhood, min/max price, Mais filtros badge, and submits', () => {
    const onChangeCriteria = vi.fn()
    const onToggleAdvanced = vi.fn()
    const onSubmit = vi.fn((e) => e.preventDefault())

    render(
      <SearchFilterBar
        criteria={{ purpose: 'Venda', type: 'Casa' }}
        options={mockOptions}
        compact={false}
        showAdvanced={false}
        activeAdvancedCount={2}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={onToggleAdvanced}
        onEditStep={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.change(screen.getByLabelText('Cidade'), {
      target: { value: 'Balneário Camboriú' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({
      city: 'Balneário Camboriú',
      neighborhood: '',
    })

    fireEvent.change(screen.getByLabelText('Bairro (opcional)'), {
      target: { value: 'Centro' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({ neighborhood: 'Centro' })

    fireEvent.change(screen.getByLabelText('Preço máximo'), {
      target: { value: '1000000' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({ maxPrice: 1000000 })

    const moreFiltersBtn = screen.getByRole('button', {
      name: /Mais filtros/i,
    })
    expect(moreFiltersBtn).toHaveTextContent('2')
    fireEvent.click(moreFiltersBtn)
    expect(onToggleAdvanced).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('supports compact purpose tabs, step edit chips, and price presets', () => {
    const onChangeCriteria = vi.fn()
    const onEditStep = vi.fn()

    const { rerender } = render(
      <SearchFilterBar
        criteria={{ purpose: 'Venda', type: 'Casa' }}
        options={mockOptions}
        compact={false}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={vi.fn()}
        onEditStep={onEditStep}
        onSubmit={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }))
    expect(onEditStep).toHaveBeenCalledWith(1)

    fireEvent.click(screen.getByRole('button', { name: 'Casa' }))
    expect(onEditStep).toHaveBeenCalledWith(2)

    const presetOneMillion = screen.getByRole('button', { name: 'Até R$ 1 mi' })
    expect(presetOneMillion).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(presetOneMillion)
    expect(onChangeCriteria).toHaveBeenCalledWith({
      minPrice: undefined,
      maxPrice: 1000000,
    })

    rerender(
      <SearchFilterBar
        criteria={{ purpose: 'Venda', type: 'Casa', maxPrice: 1000000 }}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={vi.fn()}
        onEditStep={onEditStep}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Até R$ 1 mi' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.getByRole('button', { name: 'Até R$ 500 mil' }),
    ).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByRole('tab', { name: 'Alugar' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({
      purpose: 'Aluguel',
      minPrice: undefined,
      maxPrice: undefined,
    })
  })
})

describe('SearchAdvancedPanel', () => {
  it('allows selecting bedrooms, parking spaces, area, furnished status, code, and clearing/applying', () => {
    const onChangeCriteria = vi.fn()
    const onClearAdvanced = vi.fn()
    const onApply = vi.fn()

    const { rerender } = render(
      <SearchAdvancedPanel
        criteria={{ purpose: 'Venda', type: 'Casa' }}
        furnishedStatuses={mockOptions.furnishedStatuses}
        previewCount={3}
        onChangeCriteria={onChangeCriteria}
        onClearAdvanced={onClearAdvanced}
        onApply={onApply}
      />,
    )

    expect(screen.getByText('3 imóveis encontrados')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Casa' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: '3+ quartos' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByRole('button', { name: 'Mobiliado' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByRole('button', { name: 'Qualquer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Cobertura' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ type: 'Cobertura' })

    fireEvent.click(screen.getByRole('button', { name: '3+ quartos' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ minBedrooms: 3 })

    fireEvent.click(screen.getByRole('button', { name: '2+ vagas' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ minParkingSpaces: 2 })

    fireEvent.change(screen.getByLabelText('Área mínima (m²)'), {
      target: { value: '120' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({ minAreaM2: 120 })

    fireEvent.click(screen.getByRole('button', { name: 'Mobiliado' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({
      furnishedStatus: 'Mobiliado',
    })

    rerender(
      <SearchAdvancedPanel
        criteria={{
          purpose: 'Venda',
          type: 'Cobertura',
          minBedrooms: 3,
          furnishedStatus: 'Mobiliado',
        }}
        furnishedStatuses={mockOptions.furnishedStatuses}
        previewCount={1}
        onChangeCriteria={onChangeCriteria}
        onClearAdvanced={onClearAdvanced}
        onApply={onApply}
      />,
    )

    expect(screen.getByRole('button', { name: 'Cobertura' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Casa' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByRole('button', { name: '3+ quartos' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Mobiliado' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Qualquer' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    fireEvent.change(screen.getByLabelText('Código do imóvel'), {
      target: { value: 'KL-101' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({ code: 'KL-101' })

    fireEvent.click(
      screen.getByRole('button', { name: 'Limpar mais filtros' }),
    )
    expect(onClearAdvanced).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }))
    expect(onApply).toHaveBeenCalledTimes(1)
  })
})
