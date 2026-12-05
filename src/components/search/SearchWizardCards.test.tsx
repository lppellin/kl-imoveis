import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { PropertyType } from '../../types/property'
import { SearchWizardCards } from './SearchWizardCards'

describe('SearchWizardCards', () => {
  const defaultProps = {
    selectedPurpose: '' as const,
    selectedTypes: [] as PropertyType[],
    purposeCounts: { Venda: 7, Aluguel: 2 },
    typeCounts: { Casa: 3, Apartamento: 4, Cobertura: 1, Terreno: 1 },
    onSelectPurpose: vi.fn(),
    onToggleType: vi.fn(),
    onContinueTypes: vi.fn(),
    onBackToPurpose: vi.fn(),
  }

  it('renders step 1 with Comprar, Alugar, and Todos cards with dynamic counts', () => {
    const onSelectPurpose = vi.fn()
    render(
      <SearchWizardCards
        {...defaultProps}
        step={1}
        onSelectPurpose={onSelectPurpose}
      />,
    )

    expect(screen.getByText('7 imóveis')).toBeInTheDocument()
    expect(screen.getByText('2 imóveis')).toBeInTheDocument()
    expect(screen.getByText('9 imóveis')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Comprar/i }))
    expect(onSelectPurpose).toHaveBeenCalledWith('Venda')

    fireEvent.click(screen.getByRole('button', { name: /Alugar/i }))
    expect(onSelectPurpose).toHaveBeenCalledWith('Aluguel')

    fireEvent.click(screen.getByRole('button', { name: /^Todos/i }))
    expect(onSelectPurpose).toHaveBeenCalledWith('')
  })

  it('renders step 2 with multi-select type toggles and Todos when none selected', () => {
    const onToggleType = vi.fn()
    const onContinueTypes = vi.fn()
    const onBackToPurpose = vi.fn()

    render(
      <SearchWizardCards
        {...defaultProps}
        step={2}
        selectedPurpose="Venda"
        selectedTypes={[]}
        onToggleType={onToggleType}
        onContinueTypes={onContinueTypes}
        onBackToPurpose={onBackToPurpose}
      />,
    )

    expect(screen.getByText('3 imóveis')).toBeInTheDocument()
    expect(screen.getByText('4 imóveis')).toBeInTheDocument()
    expect(screen.getByText('1 imóvel')).toBeInTheDocument()
    expect(screen.getByText('7 imóveis')).toBeInTheDocument()

    const casasBtn = screen.getByRole('button', { name: /Casas/i })
    expect(casasBtn).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(casasBtn)
    expect(onToggleType).toHaveBeenCalledWith('Casa')
    expect(onContinueTypes).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /^Todos/i }))
    expect(onContinueTypes).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }))
    expect(onBackToPurpose).toHaveBeenCalledTimes(1)
  })

  it('changes Todos to Avançar with combined count when types are selected', () => {
    const onToggleType = vi.fn()
    const onContinueTypes = vi.fn()

    render(
      <SearchWizardCards
        {...defaultProps}
        step={2}
        selectedPurpose="Venda"
        selectedTypes={['Casa', 'Terreno']}
        onToggleType={onToggleType}
        onContinueTypes={onContinueTypes}
      />,
    )

    expect(screen.getByRole('button', { name: /Casas/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: /Apartamentos/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
    expect(screen.getByRole('button', { name: /Terrenos/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.queryByRole('button', { name: /^Todos/i }),
    ).not.toBeInTheDocument()

    const continueBtn = screen.getByRole('button', { name: /Avançar/i })
    expect(continueBtn).toHaveTextContent('4 imóveis')

    fireEvent.click(continueBtn)
    expect(onContinueTypes).toHaveBeenCalledTimes(1)
  })

  it('shows Comprar ou Alugar in step 2 header and total count when no purpose is selected', () => {
    render(
      <SearchWizardCards
        {...defaultProps}
        step={2}
        selectedPurpose=""
      />,
    )

    expect(
      screen.getByText(/Passo 2 de 3 · Comprar ou Alugar · Tipo de imóvel/i),
    ).toBeInTheDocument()
    expect(screen.getByText('9 imóveis')).toBeInTheDocument()
  })
})
