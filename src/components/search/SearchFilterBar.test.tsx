import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SearchAdvancedPanel } from './SearchAdvancedPanel'
import { SearchFilterBar } from './SearchFilterBar'

const mockOptions = {
  typeCounts: { Casa: 2, Apartamento: 2, Terreno: 1 },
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
        criteria={{ types: ['Casa'] }}
        options={mockOptions}
        showAdvanced={false}
        activeAdvancedCount={2}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={onToggleAdvanced}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    const cityListbox = screen.getByRole('listbox', { name: 'Cidade' })
    expect(cityListbox).toHaveAttribute('aria-multiselectable', 'true')
    fireEvent.click(
      within(cityListbox).getByRole('option', { name: 'Balneário Camboriú' }),
    )
    expect(onChangeCriteria).toHaveBeenCalledWith({
      cities: ['Balneário Camboriú'],
    })

    // Keeps dropdown open for multi-selection and exposes Desmarcar todos checkbox
    expect(screen.getByRole('listbox', { name: 'Cidade' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Bairro \(opcional\):/i }))
    const neighborhoodListbox = screen.getByRole('listbox', {
      name: 'Bairro (opcional)',
    })
    fireEvent.click(
      within(neighborhoodListbox).getByRole('option', { name: 'Centro' }),
    )
    expect(onChangeCriteria).toHaveBeenCalledWith({
      neighborhoods: ['Centro'],
    })

    fireEvent.change(screen.getByLabelText('Preço máximo'), {
      target: { value: '50' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({ maxPrice: 50000 })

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

  it('supports multi-select Tipo dropdown defaulting to Todos os tipos and price suggestion comboboxes', () => {
    const onChangeCriteria = vi.fn()

    const { rerender } = render(
      <SearchFilterBar
        criteria={{}}
        options={mockOptions}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    const typeTrigger = screen.getByRole('button', { name: /^Tipo:/i })
    expect(typeTrigger).toHaveTextContent('Todos os tipos')

    fireEvent.click(typeTrigger)
    const typeListbox = screen.getByRole('listbox', { name: 'Tipo' })
    expect(typeListbox).toHaveAttribute('aria-multiselectable', 'true')
    fireEvent.click(within(typeListbox).getByRole('option', { name: 'Casa' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({
      types: ['Casa'],
    })

    expect(screen.queryByTestId('price-presets-bar')).not.toBeInTheDocument()

    // Opening Preço máximo shows quick-pick suggestions
    fireEvent.focus(screen.getByLabelText('Preço máximo'))
    const maxListbox = screen.getByRole('listbox', {
      name: 'Sugestões de Preço máximo',
    })
    fireEvent.click(within(maxListbox).getByRole('option', { name: 'R$ 1 mi' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ maxPrice: 1000000 })

    // Opening Preço mínimo shows quick-pick suggestions
    fireEvent.focus(screen.getByLabelText('Preço mínimo'))
    const minListbox = screen.getByRole('listbox', {
      name: 'Sugestões de Preço mínimo',
    })
    fireEvent.click(within(minListbox).getByRole('option', { name: 'R$ 400 mil' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ minPrice: 400000 })

    rerender(
      <SearchFilterBar
        criteria={{
          types: ['Casa', 'Terreno'],
          minPrice: 500000,
          maxPrice: 1000000,
        }}
        options={mockOptions}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: /^Tipo:/i })).toHaveTextContent(
      'Casa +1',
    )

    // Preço máximo filters out presets smaller than minPrice (500000) and marks active preset
    fireEvent.click(
      screen.getByRole('button', { name: 'Limpar Preço mínimo' }),
    )
    expect(onChangeCriteria).toHaveBeenCalledWith({ minPrice: undefined })

    fireEvent.focus(screen.getByLabelText('Preço máximo'))
    const filteredMaxListbox = screen.getByRole('listbox', {
      name: 'Sugestões de Preço máximo',
    })
    expect(
      within(filteredMaxListbox).queryByRole('option', { name: 'R$ 350 mil' }),
    ).not.toBeInTheDocument()
    expect(
      within(filteredMaxListbox).getByRole('option', { name: 'R$ 1 mi' }),
    ).toHaveAttribute('aria-selected', 'true')

    // Quartos selector in Row 2
    fireEvent.click(screen.getByRole('button', { name: /^Quartos:/i }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Quartos' })).getByRole(
        'option',
        { name: '2 quartos' },
      ),
    )
    expect(onChangeCriteria).toHaveBeenCalledWith({ minBedrooms: 2 })
  })

  it('closes location dropdowns on Escape, outside click, or switching to another dropdown', () => {
    render(
      <div>
        <SearchFilterBar
          criteria={{ types: ['Casa'] }}
          options={mockOptions}
          showAdvanced={false}
          activeAdvancedCount={0}
          onChangeCriteria={vi.fn()}
          onToggleAdvanced={vi.fn()}
          onSubmit={vi.fn()}
        />
        <button type="button">Outside</button>
      </div>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    expect(screen.getByRole('listbox', { name: 'Cidade' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Bairro \(opcional\):/i }))
    expect(
      screen.queryByRole('listbox', { name: 'Cidade' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('listbox', { name: 'Bairro (opcional)' }),
    ).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(
      screen.queryByRole('listbox', { name: 'Bairro (opcional)' }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    expect(screen.getByRole('listbox', { name: 'Cidade' })).toBeInTheDocument()

    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside' }))
    expect(
      screen.queryByRole('listbox', { name: 'Cidade' }),
    ).not.toBeInTheDocument()
  })

  it('supports selecting multiple cities and neighborhoods and clearing all with Desmarcar todos checkbox', () => {
    const onChangeCriteria = vi.fn()
    const { rerender } = render(
      <SearchFilterBar
        criteria={{
          cities: ['Balneário Camboriú'],
          neighborhoods: ['Centro'],
        }}
        options={mockOptions}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /^Cidade:/i }))
    const cityListbox = screen.getByRole('listbox', { name: 'Cidade' })
    fireEvent.click(
      within(cityListbox).getByRole('option', { name: 'Itapema' }),
    )
    expect(onChangeCriteria).toHaveBeenLastCalledWith({
      cities: ['Balneário Camboriú', 'Itapema'],
    })

    rerender(
      <SearchFilterBar
        criteria={{
          cities: ['Balneário Camboriú', 'Itapema'],
          neighborhoods: ['Centro'],
        }}
        options={mockOptions}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: /^Cidade:/i })).toHaveTextContent(
      'Balneário Camboriú +1',
    )

    fireEvent.click(
      screen.getByRole('button', { name: /Desmarcar todos/i }),
    )
    expect(onChangeCriteria).toHaveBeenLastCalledWith({ cities: [] })

    fireEvent.click(screen.getByRole('button', { name: /^Bairro \(opcional\):/i }))
    fireEvent.click(
      screen.getByRole('button', { name: /Desmarcar todos/i }),
    )
    expect(onChangeCriteria).toHaveBeenLastCalledWith({ neighborhoods: [] })
  })

  it('renders Limpar filtros inside the actions group without a top bar and live previewCount on CTA', () => {
    const onClearFilters = vi.fn()
    const { rerender } = render(
      <SearchFilterBar
        criteria={{}}
        options={mockOptions}
        showAdvanced={false}
        activeAdvancedCount={0}
        previewCount={7}
        onChangeCriteria={vi.fn()}
        onClearFilters={onClearFilters}
        onToggleAdvanced={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(
      screen.queryByTestId('filter-top-bar'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Limpar filtros' }),
    ).not.toBeInTheDocument()

    const actionsGroup = screen.getByTestId('filter-actions-group')
    expect(
      within(actionsGroup).getByRole('button', { name: /Buscar imóveis/i }),
    ).toHaveTextContent('7')

    rerender(
      <SearchFilterBar
        criteria={{ cities: ['Itapema'] }}
        options={mockOptions}
        showAdvanced={false}
        activeAdvancedCount={0}
        previewCount={2}
        onChangeCriteria={vi.fn()}
        onClearFilters={onClearFilters}
        onToggleAdvanced={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.queryByTestId('filter-top-bar')).not.toBeInTheDocument()
    const clearButton = within(screen.getByTestId('filter-actions-group')).getByRole(
      'button',
      { name: 'Limpar filtros' },
    )
    fireEvent.click(clearButton)
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })
})

describe('SearchAdvancedPanel', () => {
  it('allows selecting suites, parking spaces, area, furnished status, code, and clearing/applying', () => {
    const onChangeCriteria = vi.fn()
    const onClearAdvanced = vi.fn()
    const onApply = vi.fn()

    const { rerender } = render(
      <SearchAdvancedPanel
        criteria={{ types: ['Casa'] }}
        furnishedStatuses={mockOptions.furnishedStatuses}
        previewCount={3}
        onChangeCriteria={onChangeCriteria}
        onClearAdvanced={onClearAdvanced}
        onApply={onApply}
      />,
    )

    expect(screen.getByText('3 imóveis encontrados')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Limpar mais filtros' }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Mobiliado' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByRole('button', { name: 'Qualquer' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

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
          types: ['Terreno'],
          minParkingSpaces: 2,
          furnishedStatus: 'Mobiliado',
        }}
        furnishedStatuses={mockOptions.furnishedStatuses}
        previewCount={1}
        onChangeCriteria={onChangeCriteria}
        onClearAdvanced={onClearAdvanced}
        onApply={onApply}
      />,
    )

    expect(
      screen.getByRole('button', { name: 'Limpar mais filtros' }),
    ).not.toBeDisabled()
    expect(screen.getByRole('button', { name: '2+ vagas' })).toHaveAttribute(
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
