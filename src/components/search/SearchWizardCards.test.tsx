import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SearchWizardCards } from './SearchWizardCards'

describe('SearchWizardCards', () => {
  const defaultProps = {
    selectedPurpose: '' as const,
    purposeCounts: { Venda: 7, Aluguel: 2 },
    typeCounts: { Casa: 3, Apartamento: 4, Cobertura: 1, Terreno: 1 },
    onSelectPurpose: vi.fn(),
    onSelectType: vi.fn(),
    onViewAllForPurpose: vi.fn(),
    onBackToPurpose: vi.fn(),
  }

  it('renders step 1 with Comprar and Alugar cards and dynamic counts', () => {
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

    fireEvent.click(screen.getByRole('button', { name: /Comprar/i }))
    expect(onSelectPurpose).toHaveBeenCalledWith('Venda')

    fireEvent.click(screen.getByRole('button', { name: /Alugar/i }))
    expect(onSelectPurpose).toHaveBeenCalledWith('Aluguel')
  })

  it('renders step 2 with Casa, Apartamento, Terreno cards and right-aligned Ver todos button', () => {
    const onSelectType = vi.fn()
    const onViewAllForPurpose = vi.fn()
    const onBackToPurpose = vi.fn()

    render(
      <SearchWizardCards
        {...defaultProps}
        step={2}
        selectedPurpose="Venda"
        onSelectType={onSelectType}
        onViewAllForPurpose={onViewAllForPurpose}
        onBackToPurpose={onBackToPurpose}
      />,
    )

    expect(screen.getByText('3 imóveis')).toBeInTheDocument()
    expect(screen.getByText('4 imóveis')).toBeInTheDocument()
    expect(screen.getByText('1 imóvel')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Casas/i }))
    expect(onSelectType).toHaveBeenCalledWith('Casa')

    fireEvent.click(screen.getByRole('button', { name: /Ver todos/i }))
    expect(onViewAllForPurpose).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }))
    expect(onBackToPurpose).toHaveBeenCalledTimes(1)
  })
})
