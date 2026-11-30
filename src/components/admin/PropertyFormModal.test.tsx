import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  deletePropertyImages,
  isUploadWorkerConfigured,
  uploadPropertyImage,
} from '../../services/imageUploadService'
import type { Property } from '../../types/property'
import { compressPropertyImage } from '../../utils/imageCompression'
import { PropertyFormModal } from './PropertyFormModal'

vi.mock('../../utils/imageCompression', () => ({
  compressPropertyImage: vi.fn(),
}))

vi.mock('../../services/imageUploadService', () => ({
  isUploadWorkerConfigured: vi.fn(() => true),
  uploadPropertyImage: vi.fn(),
  deletePropertyImages: vi.fn().mockResolvedValue(undefined),
}))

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
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isUploadWorkerConfigured).mockReturnValue(true)
    vi.mocked(deletePropertyImages).mockResolvedValue(undefined)
  })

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

  it('compresses and uploads multiple files with concurrency 2, disables submit while uploading, and submits alongside external URLs', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    let activeUploads = 0
    let maxConcurrentUploads = 0
    const resolvers: Array<() => void> = []

    vi.mocked(compressPropertyImage).mockImplementation(async (file) => ({
      file: new File([file], `${file.name.replace(/\.[^.]+$/, '')}.webp`, {
        type: 'image/webp',
      }),
      originalSize: 2000,
      compressedSize: 500,
    }))

    vi.mocked(uploadPropertyImage).mockImplementation(async (file) => {
      activeUploads += 1
      maxConcurrentUploads = Math.max(maxConcurrentUploads, activeUploads)
      await new Promise<void>((resolve) => {
        resolvers.push(resolve)
      })
      activeUploads -= 1
      return {
        key: `properties/${file.name}`,
        url: `https://media.kelwimimoveis.com/${file.name}`,
      }
    })

    render(
      <PropertyFormModal
        property={null}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.change(screen.getByLabelText(/Código/i), {
      target: { value: 'KL-700' },
    })
    fireEvent.change(screen.getByLabelText(/^Título/i), {
      target: { value: 'Sobrado R2' },
    })
    fireEvent.change(screen.getByLabelText(/Bairro/i), {
      target: { value: 'Centro' },
    })
    fireEvent.change(screen.getByLabelText(/Cidade/i), {
      target: { value: 'Timbó' },
    })
    fireEvent.change(screen.getByLabelText(/Área principal/i), {
      target: { value: '180' },
    })
    fireEvent.change(screen.getByLabelText(/Preço/i), {
      target: { value: '900000' },
    })

    const fileInput = screen.getByLabelText(/Enviar fotos/i)
    const files = [
      new File(['img1'], 'sala.jpg', { type: 'image/jpeg' }),
      new File(['img2'], 'cozinha.jpg', { type: 'image/jpeg' }),
      new File(['img3'], 'fachada.jpg', { type: 'image/jpeg' }),
    ]

    fireEvent.change(fileInput, { target: { files } })

    const submitButton = screen.getByRole('button', { name: /Salvar imóvel/i })
    await waitFor(() => expect(submitButton).toBeDisabled())
    await waitFor(() => expect(resolvers).toHaveLength(2))
    expect(maxConcurrentUploads).toBe(2)

    resolvers.shift()?.()
    await waitFor(() => expect(resolvers).toHaveLength(2))
    expect(maxConcurrentUploads).toBe(2)

    resolvers.shift()?.()
    resolvers.shift()?.()

    await waitFor(() => expect(submitButton).not.toBeDisabled())
    expect(
      await screen.findByText('https://media.kelwimimoveis.com/fachada.webp'),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/URL da foto/i), {
      target: { value: 'https://externo.example.com/extra.jpg' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar foto' }))

    fireEvent.click(submitButton)

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        images: [
          'https://media.kelwimimoveis.com/sala.webp',
          'https://media.kelwimimoveis.com/cozinha.webp',
          'https://media.kelwimimoveis.com/fachada.webp',
          'https://externo.example.com/extra.jpg',
        ],
      }),
    )
  })

  it('keeps successful uploads on partial batch failure and lets user dismiss the error', async () => {
    vi.mocked(compressPropertyImage).mockImplementation(async (file) => {
      if (file.name === 'broken.jpg') {
        throw new Error('Arquivo corrompido')
      }
      return {
        file: new File([file], 'ok.webp', { type: 'image/webp' }),
        originalSize: 1000,
        compressedSize: 400,
      }
    })
    vi.mocked(uploadPropertyImage).mockResolvedValue({
      key: 'properties/ok.webp',
      url: 'https://media.kelwimimoveis.com/ok.webp',
    })

    render(
      <PropertyFormModal
        property={null}
        onClose={vi.fn()}
        onSubmit={vi.fn().mockResolvedValue(undefined)}
      />,
    )

    const fileInput = screen.getByLabelText(/Enviar fotos/i)
    fireEvent.change(fileInput, {
      target: {
        files: [
          new File(['ok'], 'ok.jpg', { type: 'image/jpeg' }),
          new File(['bad'], 'broken.jpg', { type: 'image/jpeg' }),
        ],
      },
    })

    expect(
      await screen.findByText('https://media.kelwimimoveis.com/ok.webp'),
    ).toBeInTheDocument()
    expect(await screen.findByText(/Arquivo corrompido/i)).toBeInTheDocument()

    const dismissButton = screen.getByRole('button', {
      name: /Dispensar erro/i,
    })
    fireEvent.click(dismissButton)

    await waitFor(() =>
      expect(screen.queryByText(/Arquivo corrompido/i)).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('button', { name: 'Salvar imóvel' }),
    ).not.toBeDisabled()
  })

  it('defers R2 deletion of removed photos until save succeeds and cleans up only session uploads on cancel', async () => {
    let resolveSubmit!: () => void
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveSubmit = resolve
        }),
    )

    const { unmount } = render(
      <PropertyFormModal
        property={EXISTING_PROPERTY}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    const removeButtons = screen.getAllByRole('button', { name: 'Remover foto' })
    fireEvent.click(removeButtons[0])
    expect(deletePropertyImages).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(deletePropertyImages).not.toHaveBeenCalled()

    resolveSubmit()
    await waitFor(() =>
      expect(deletePropertyImages).toHaveBeenCalledWith([
        'https://example.com/a.jpg',
      ]),
    )

    unmount()
    vi.clearAllMocks()
    vi.mocked(isUploadWorkerConfigured).mockReturnValue(true)
    vi.mocked(deletePropertyImages).mockResolvedValue(undefined)
    vi.mocked(compressPropertyImage).mockResolvedValue({
      file: new File(['new'], 'nova.webp', { type: 'image/webp' }),
      originalSize: 1000,
      compressedSize: 300,
    })
    vi.mocked(uploadPropertyImage).mockResolvedValue({
      key: 'properties/nova.webp',
      url: 'https://media.kelwimimoveis.com/nova.webp',
    })

    const onClose = vi.fn()
    render(
      <PropertyFormModal
        property={EXISTING_PROPERTY}
        onClose={onClose}
        onSubmit={vi.fn().mockResolvedValue(undefined)}
      />,
    )

    fireEvent.change(screen.getByLabelText(/Enviar fotos/i), {
      target: {
        files: [new File(['new'], 'nova.jpg', { type: 'image/jpeg' })],
      },
    })
    expect(
      await screen.findByText('https://media.kelwimimoveis.com/nova.webp'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    expect(deletePropertyImages).toHaveBeenCalledWith([
      'https://media.kelwimimoveis.com/nova.webp',
    ])
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('shows disabled R2 upload notice when worker is not configured while keeping external URL input usable', async () => {
    vi.mocked(isUploadWorkerConfigured).mockReturnValue(false)
    render(
      <PropertyFormModal
        property={null}
        onClose={vi.fn()}
        onSubmit={vi.fn().mockResolvedValue(undefined)}
      />,
    )

    expect(
      screen.getByText(/Upload direto para R2 desativado neste ambiente/i),
    ).toBeInTheDocument()

    const urlInput = screen.getByLabelText(/URL da foto/i)
    fireEvent.change(urlInput, {
      target: { value: 'https://externo.example.com/manual.jpg' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar foto' }))

    expect(
      screen.getByText('https://externo.example.com/manual.jpg'),
    ).toBeInTheDocument()
  })
})
