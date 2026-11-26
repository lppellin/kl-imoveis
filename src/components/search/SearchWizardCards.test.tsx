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
    onBackToPurpose: vi.fn(),
  }

  it('renders step 1 with Comprar, Alugar, and Ver todos cards with dynamic counts', () => {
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

    fireEvent.click(screen.getByRole('button', { name: /Ver todos/i }))
    expect(onSelectPurpose).toHaveBeenCalledWith('')
  })

  it('renders step 2 with Casa, Apartamento, Terreno, and Ver todos cards', () => {
    const onSelectType = vi.fn()
    const onBackToPurpose = vi.fn()

    render(
      <SearchWizardCards
        {...defaultProps}
        step={2}
        selectedPurpose="Venda"
        onSelectType={onSelectType}
        onBackToPurpose={onBackToPurpose}
      />,
    )

    expect(screen.getByText('3 imóveis')).toBeInTheDocument()
    expect(screen.getByText('4 imóveis')).toBeInTheDocument()
    expect(screen.getByText('1 imóvel')).toBeInTheDocument()
    expect(screen.getByText('7 imóveis')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Casas/i }))
    expect(onSelectType).toHaveBeenCalledWith('Casa')

    fireEvent.click(screen.getByRole('button', { name: /Ver todos/i }))
    expect(onSelectType).toHaveBeenCalledWith('')

    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }))
    expect(onBackToPurpose).toHaveBeenCalledTimes(1)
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
