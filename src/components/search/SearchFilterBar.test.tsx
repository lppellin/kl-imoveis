import { fireEvent, render, screen, within } from '@testing-library/react'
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
        criteria={{ purpose: 'Venda', types: ['Casa'] }}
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

    fireEvent.click(screen.getByRole('button', { name: 'Cidade' }))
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

    fireEvent.click(screen.getByRole('button', { name: 'Bairro (opcional)' }))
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

  it('supports compact purpose tabs including Todos, step edit chips, and price presets', () => {
    const onChangeCriteria = vi.fn()
    const onSelectCompactPurpose = vi.fn()
    const onEditStep = vi.fn()

    const { rerender } = render(
      <SearchFilterBar
        criteria={{ purpose: 'Venda', types: ['Casa', 'Terreno'] }}
        options={mockOptions}
        compact={false}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onSelectCompactPurpose={onSelectCompactPurpose}
        onToggleAdvanced={vi.fn()}
        onEditStep={onEditStep}
        onSubmit={vi.fn()}
      />,
    )

    expect(
      screen.getByText(/Passo 3 de 3 · Localização e faixa de preço/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }))
    expect(onEditStep).toHaveBeenCalledWith(1)

    fireEvent.click(screen.getByRole('button', { name: 'Casas, Terrenos' }))
    expect(onEditStep).toHaveBeenCalledWith(2)

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(onEditStep).toHaveBeenCalledWith(2)

    const presetsBar = screen.getByTestId('price-presets-bar')
    const priceGroup = screen.getByTestId('price-range-group')
    expect(
      within(priceGroup).queryByRole('button', { name: 'Até R$ 1 mi' }),
    ).not.toBeInTheDocument()

    const presetOneMillion = within(presetsBar).getByRole('button', {
      name: 'Até R$ 1 mi',
    })
    expect(presetOneMillion).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(presetOneMillion)
    expect(onChangeCriteria).toHaveBeenCalledWith({
      minPrice: undefined,
      maxPrice: 1000000,
    })

    rerender(
      <SearchFilterBar
        criteria={{ purpose: 'Venda', types: ['Casa'], maxPrice: 1000000 }}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onSelectCompactPurpose={onSelectCompactPurpose}
        onToggleAdvanced={vi.fn()}
        onEditStep={onEditStep}
        onSubmit={vi.fn()}
      />,
    )

    expect(
      screen.queryByText(/Passo 3 de 3/i),
    ).not.toBeInTheDocument()
    const compactPresetsBar = screen.getByTestId('price-presets-bar')
    expect(
      within(compactPresetsBar).getByRole('button', {
        name: 'Até R$ 1 mi',
      }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(compactPresetsBar).getByRole('button', {
        name: 'Até R$ 350 mil',
      }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      within(compactPresetsBar).getByRole('button', {
        name: 'Até R$ 600 mil',
      }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      within(compactPresetsBar).getByRole('button', {
        name: 'Até R$ 2 mi',
      }),
    ).toHaveAttribute('aria-pressed', 'false')

    expect(screen.getByRole('tab', { name: 'Todos' })).toHaveAttribute(
      'aria-selected',
      'false',
    )

    fireEvent.click(screen.getByRole('tab', { name: 'Alugar' }))
    expect(onSelectCompactPurpose).toHaveBeenCalledWith('Aluguel')

    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }))
    expect(onSelectCompactPurpose).toHaveBeenCalledWith('')

    rerender(
      <SearchFilterBar
        criteria={{ purpose: '', types: [] }}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onSelectCompactPurpose={onSelectCompactPurpose}
        onToggleAdvanced={vi.fn()}
        onEditStep={onEditStep}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('tab', { name: 'Todos' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.queryByTestId('price-presets-bar')).not.toBeInTheDocument()

    rerender(
      <SearchFilterBar
        criteria={{ purpose: 'Aluguel', maxPrice: 2200 }}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onSelectCompactPurpose={onSelectCompactPurpose}
        onToggleAdvanced={vi.fn()}
        onEditStep={onEditStep}
        onSubmit={vi.fn()}
      />,
    )

    const rentPresetsBar = screen.getByTestId('price-presets-bar')
    expect(
      within(rentPresetsBar).getByRole('button', { name: 'Até R$ 1.500' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      within(rentPresetsBar).getByRole('button', { name: 'Até R$ 2.200' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(rentPresetsBar).getByRole('button', { name: 'Até R$ 3.500' }),
    ).toHaveAttribute('aria-pressed', 'false')
    expect(
      within(rentPresetsBar).getByRole('button', { name: 'Até R$ 5.000' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  it('navigates Voltar to step 1 when no purpose is selected in step 3', () => {
    const onEditStep = vi.fn()
    render(
      <SearchFilterBar
        criteria={{ purpose: '', types: [] }}
        options={mockOptions}
        compact={false}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={vi.fn()}
        onToggleAdvanced={vi.fn()}
        onEditStep={onEditStep}
        onSubmit={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(onEditStep).toHaveBeenCalledWith(1)
  })

  it('closes location dropdowns on Escape, outside click, or switching to another dropdown', () => {
    render(
      <div>
        <SearchFilterBar
          criteria={{ purpose: 'Venda', types: ['Casa'] }}
          options={mockOptions}
          compact={true}
          showAdvanced={false}
          activeAdvancedCount={0}
          onChangeCriteria={vi.fn()}
          onToggleAdvanced={vi.fn()}
          onEditStep={vi.fn()}
          onSubmit={vi.fn()}
        />
        <button type="button">Outside</button>
      </div>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Cidade' }))
    expect(screen.getByRole('listbox', { name: 'Cidade' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Bairro (opcional)' }))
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

    fireEvent.click(screen.getByRole('button', { name: 'Cidade' }))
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
          purpose: 'Venda',
          cities: ['Balneário Camboriú'],
          neighborhoods: ['Centro'],
        }}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={vi.fn()}
        onEditStep={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Cidade' }))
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
          purpose: 'Venda',
          cities: ['Balneário Camboriú', 'Itapema'],
          neighborhoods: ['Centro'],
        }}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={vi.fn()}
        onEditStep={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'Cidade' })).toHaveTextContent(
      'Balneário Camboriú +1',
    )

    fireEvent.click(
      screen.getByRole('checkbox', { name: /Desmarcar todos/i }),
    )
    expect(onChangeCriteria).toHaveBeenLastCalledWith({ cities: [] })

    fireEvent.click(screen.getByRole('button', { name: 'Bairro (opcional)' }))
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Desmarcar todos/i }),
    )
    expect(onChangeCriteria).toHaveBeenLastCalledWith({ neighborhoods: [] })
  })

  it('renders Limpar filtros in the top bar right slot when filters are active and keeps price presets above price inputs', () => {
    const onClearFilters = vi.fn()
    const { rerender } = render(
      <SearchFilterBar
        criteria={{}}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={vi.fn()}
        onClearFilters={onClearFilters}
        onToggleAdvanced={vi.fn()}
        onEditStep={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    const topBar = screen.getByTestId('filter-top-bar')
    expect(topBar).toHaveClass('lg:grid', 'lg:grid-cols-[1.35fr_auto_1fr]')
    expect(
      screen.queryByRole('button', { name: 'Limpar filtros' }),
    ).not.toBeInTheDocument()

    const actionsGroup = screen.getByTestId('filter-actions-group')
    expect(actionsGroup).toHaveClass('lg:pb-2')
    expect(actionsGroup.closest('form')).toHaveClass('lg:items-end')

    rerender(
      <SearchFilterBar
        criteria={{ purpose: 'Venda', cities: ['Itapema'] }}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={vi.fn()}
        onClearFilters={onClearFilters}
        onToggleAdvanced={vi.fn()}
        onEditStep={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(
      within(screen.getByTestId('filter-actions-group')).queryByRole(
        'button',
        { name: 'Limpar filtros' },
      ),
    ).not.toBeInTheDocument()

    const clearButton = within(topBar).getByRole('button', {
      name: 'Limpar filtros',
    })
    fireEvent.click(clearButton)
    expect(onClearFilters).toHaveBeenCalledTimes(1)
  })

  it('orders Limpar filtros beside purpose tabs on the first mobile row above price presets', () => {
    render(
      <SearchFilterBar
        criteria={{ purpose: 'Venda', cities: ['Itapema'] }}
        options={mockOptions}
        compact={true}
        showAdvanced={false}
        activeAdvancedCount={0}
        onChangeCriteria={vi.fn()}
        onClearFilters={vi.fn()}
        onToggleAdvanced={vi.fn()}
        onEditStep={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    const topBar = screen.getByTestId('filter-top-bar')
    const purposeSlot = within(topBar).getByRole('tablist').parentElement
    const presetsSlot = screen.getByTestId('price-presets-bar').parentElement
    const clearSlot = within(topBar).getByRole('button', {
      name: 'Limpar filtros',
    }).parentElement

    expect(purposeSlot).toHaveClass('order-1', 'lg:order-none')
    expect(clearSlot).toHaveClass('order-2', 'lg:order-none')
    expect(presetsSlot).toHaveClass(
      'order-3',
      'basis-full',
      'lg:order-none',
      'lg:basis-auto',
    )
  })
})

describe('SearchAdvancedPanel', () => {
  it('allows selecting bedrooms, parking spaces, area, furnished status, code, and clearing/applying', () => {
    const onChangeCriteria = vi.fn()
    const onClearAdvanced = vi.fn()
    const onApply = vi.fn()

    const { rerender } = render(
      <SearchAdvancedPanel
        criteria={{ purpose: 'Venda', types: ['Casa'] }}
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
    expect(onChangeCriteria).toHaveBeenCalledWith({
      types: ['Casa', 'Cobertura'],
    })

    fireEvent.click(screen.getByRole('button', { name: 'Casa' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ types: [] })

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ types: [] })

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
          types: ['Cobertura'],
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
