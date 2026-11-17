import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App Home Page', () => {
  it('renders header, hero search, Últimas novidades section, and footer', () => {
    render(<App />)

    expect(screen.getByText('Encontre seu imóvel')).toBeInTheDocument()
    expect(screen.getByText('Anuncie seu imóvel')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Últimas novidades' }),
    ).toBeInTheDocument()
    expect(screen.getByText('@kelwim_longo')).toBeInTheDocument()
    expect(screen.getByText('KL-101')).toBeInTheDocument()
  })

  it('filters properties by location and allows clearing filters on empty state', () => {
    render(<App />)

    const locationInput = screen.getByPlaceholderText('Digite a cidade ou bairro')
    fireEvent.change(locationInput, { target: { value: 'Itapema' } })
    fireEvent.click(screen.getByRole('button', { name: 'Encontrar imóvel' }))

    expect(screen.getByText('KL-107')).toBeInTheDocument()
    expect(screen.queryByText('KL-101')).not.toBeInTheDocument()

    fireEvent.change(locationInput, { target: { value: 'Cidade Inexistente' } })
    fireEvent.click(screen.getByRole('button', { name: 'Encontrar imóvel' }))

    expect(
      screen.getByText(/Nenhum imóvel encontrado/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(screen.getByText('KL-101')).toBeInTheDocument()
  })
})
