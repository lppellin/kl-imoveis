import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Property } from '../../types/property'
import { PropertyFormModal } from './PropertyFormModal'

const EXISTING_PROPERTY: Property = {
  id: '1',
  code: 'KL-101',
  title: 'Casa para venda',
  headline: 'Casa com 3 quartos',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Cruzeiro',
  city: 'Rio dos Cedros',
  state: 'SC',
  areaM2: 250,
  builtAreaM2: 250,
  landAreaM2: 450,
  suites: 1,
  bedrooms: 3,
  bathrooms: 2,
  parkingSpaces: 2,
  furnishedStatus: 'Mobília parcial',
  iptu: 100,
  price: 400000,
  images: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
  description: 'Descrição original',
}

describe('PropertyFormModal', () => {
  it('validates required fields before calling onSubmit', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <PropertyFormModal
        property={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Novo imóvel' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /preencha os campos obrigatórios/i,
    )
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('adds, reorders, and removes image URLs and submits valid property data', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <PropertyFormModal
        property={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.change(screen.getByLabelText(/Código/i), {
      target: { value: 'KL-500' },
    })
    fireEvent.change(screen.getByLabelText(/^Título/i), {
      target: { value: 'Apartamento frente mar' },
    })
    fireEvent.change(screen.getByLabelText(/Bairro/i), {
      target: { value: 'Barra Sul' },
    })
    fireEvent.change(screen.getByLabelText(/Cidade/i), {
      target: { value: 'Balneário Camboriú' },
    })
    fireEvent.change(screen.getByLabelText(/^UF/i), {
      target: { value: 'sc' },
    })
    fireEvent.change(screen.getByLabelText(/Área principal/i), {
      target: { value: '120' },
    })
    fireEvent.change(screen.getByLabelText(/Preço/i), {
      target: { value: '1100000' },
    })
    fireEvent.change(screen.getByLabelText(/Quartos/i), {
      target: { value: '3' },
    })
    fireEvent.change(screen.getByLabelText(/Banheiros/i), {
      target: { value: '2' },
    })
    fireEvent.change(screen.getByLabelText(/Vagas/i), {
      target: { value: '2' },
    })

    const urlInput = screen.getByLabelText(/URL da foto/i)
    fireEvent.change(urlInput, {
      target: { value: 'https://r2.example.com/foto1.jpg' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar foto' }))

    fireEvent.change(urlInput, {
      target: { value: 'https://r2.example.com/foto2.jpg' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar foto' }))

    // Move second photo up
    const moveUpButtons = screen.getAllByRole('button', { name: 'Subir foto' })
    fireEvent.click(moveUpButtons[1])

    const hiddenCheckbox = screen.getByLabelText(/Ocultar da listagem pública/i)
    expect(hiddenCheckbox).not.toBeChecked()
    fireEvent.click(hiddenCheckbox)

    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'KL-500',
        title: 'Apartamento frente mar',
        neighborhood: 'Barra Sul',
        city: 'Balneário Camboriú',
        state: 'SC',
        areaM2: 120,
        price: 1100000,
        bedrooms: 3,
        bathrooms: 2,
        parkingSpaces: 2,
        isHidden: true,
        images: [
          'https://r2.example.com/foto2.jpg',
          'https://r2.example.com/foto1.jpg',
        ],
      }),
    )
  })

  it('pre-fills fields when editing an existing property and surfaces submission errors', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new Error('Já existe um imóvel cadastrado com este código.'))
    render(
      <PropertyFormModal
        property={EXISTING_PROPERTY}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Editar imóvel KL-101' }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Código/i)).toHaveValue('KL-101')
    expect(screen.getByLabelText(/^Título/i)).toHaveValue('Casa para venda')

    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe um imóvel cadastrado com este código.',
    )
  })
})
