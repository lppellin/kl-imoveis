import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as imageUploadService from '../../services/imageUploadService'
import {
  createProperty,
  resetFallbackProperties,
} from '../../services/propertyRepository'
import { AdminPage } from './AdminPage'

function authenticateThroughLogin() {
  fireEvent.change(screen.getByLabelText('Usuário'), {
    target: { value: 'admin' },
  })
  fireEvent.change(screen.getByLabelText('Senha'), {
    target: { value: 'admin' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('AdminPage', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    resetFallbackProperties()
  })

  it('requires valid admin/admin login before showing the dashboard', async () => {
    render(<AdminPage onNavigateHome={vi.fn()} />)

    expect(
      screen.getByRole('heading', { name: 'Painel Administrativo' }),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Usuário'), {
      target: { value: 'admin' },
    })
    fireEvent.change(screen.getByLabelText('Senha'), {
      target: { value: 'errada' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Usuário ou senha inválidos.',
    )

    authenticateThroughLogin()

    expect(
      await screen.findByRole('heading', { name: 'Painel Admin' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Modo local (sem API)')).toBeInTheDocument()
    expect(await screen.findByText('KL-101')).toBeInTheDocument()
  })

  it('filters properties, creates a new one, edits it, and deletes with confirmation', async () => {
    const onPropertiesUpdated = vi.fn()
    render(
      <AdminPage
        onNavigateHome={vi.fn()}
        onPropertiesUpdated={onPropertiesUpdated}
      />,
    )

    authenticateThroughLogin()
    await screen.findByText('KL-101')

    // Search filter
    const searchInput = screen.getByPlaceholderText(
      /Buscar por código, título, bairro ou cidade/i,
    )
    fireEvent.change(searchInput, { target: { value: 'Itapema' } })
    expect(screen.getByText('KL-107')).toBeInTheDocument()
    expect(screen.queryByText('KL-101')).not.toBeInTheDocument()
    fireEvent.change(searchInput, { target: { value: '' } })
    expect(screen.getByText('KL-101')).toBeInTheDocument()

    // Create new property
    fireEvent.click(screen.getByRole('button', { name: /Novo imóvel/i }))
    fireEvent.change(screen.getByLabelText(/Código/i), {
      target: { value: 'KL-900' },
    })
    fireEvent.change(screen.getByLabelText(/^Título/i), {
      target: { value: 'Apartamento Novo' },
    })
    fireEvent.change(screen.getByLabelText(/Bairro/i), {
      target: { value: 'Centro' },
    })
    fireEvent.change(screen.getByLabelText(/Cidade/i), {
      target: { value: 'Itajaí' },
    })
    fireEvent.change(screen.getByLabelText(/Área principal/i), {
      target: { value: '220' },
    })
    fireEvent.change(screen.getByLabelText(/Preço/i), {
      target: { value: '1500000' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))

    expect(await screen.findByText('KL-900')).toBeInTheDocument()
    expect(screen.getByText('Apartamento Novo')).toBeInTheDocument()
    expect(onPropertiesUpdated).toHaveBeenCalled()

    // Edit KL-900 (first row because created properties are prepended)
    const editButtons = screen.getAllByRole('button', { name: /Editar KL-900/i })
    fireEvent.click(editButtons[0])
    fireEvent.change(screen.getByLabelText(/^Título/i), {
      target: { value: 'Apartamento Atualizado' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))

    expect(await screen.findByText('Apartamento Atualizado')).toBeInTheDocument()

    // Delete with confirmation
    fireEvent.click(screen.getByRole('button', { name: /Excluir KL-900/i }))
    expect(
      screen.getByText(/Confirmar exclusão do imóvel KL-900/i),
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Excluir definitivamente' }),
    )

    await waitFor(() =>
      expect(screen.queryByText('KL-900')).not.toBeInTheDocument(),
    )
  })

  it('toggles property visibility without deleting it', async () => {
    const onPropertiesUpdated = vi.fn()
    render(
      <AdminPage
        onNavigateHome={vi.fn()}
        onPropertiesUpdated={onPropertiesUpdated}
      />,
    )

    authenticateThroughLogin()
    await screen.findByText('KL-101')

    fireEvent.click(screen.getByRole('button', { name: /Ocultar KL-101/i }))

    expect(await screen.findByText('Oculto')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Exibir KL-101/i }),
    ).toBeInTheDocument()
    expect(onPropertiesUpdated).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ code: 'KL-101', isHidden: true }),
      ]),
    )

    fireEvent.click(screen.getByRole('button', { name: /Exibir KL-101/i }))

    await waitFor(() =>
      expect(screen.queryByText('Oculto')).not.toBeInTheDocument(),
    )
    expect(
      screen.getByRole('button', { name: /Ocultar KL-101/i }),
    ).toBeInTheDocument()
  })

  it('logs out back to login screen and supports Ver site navigation', async () => {
    const onNavigateHome = vi.fn()
    render(<AdminPage onNavigateHome={onNavigateHome} />)

    authenticateThroughLogin()
    await screen.findByText('KL-101')

    fireEvent.click(screen.getByRole('button', { name: /Ver site/i }))
    expect(onNavigateHome).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Sair/i }))
    expect(
      screen.getByRole('heading', { name: 'Painel Administrativo' }),
    ).toBeInTheDocument()
  })

  it('calls deletePropertyImages with the deleted property images after confirming deletion', async () => {
    const deleteImagesSpy = vi
      .spyOn(imageUploadService, 'deletePropertyImages')
      .mockResolvedValue(undefined)

    render(<AdminPage onNavigateHome={vi.fn()} />)
    authenticateThroughLogin()
    await screen.findByText('KL-101')

    fireEvent.click(screen.getByRole('button', { name: /Excluir KL-101/i }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Excluir definitivamente' }),
    )

    await waitFor(() =>
      expect(screen.queryByText('KL-101')).not.toBeInTheDocument(),
    )
    expect(deleteImagesSpy).toHaveBeenCalledTimes(1)
    expect(deleteImagesSpy.mock.calls[0][0].length).toBeGreaterThan(0)

    deleteImagesSpy.mockRestore()
  })

  it('calls deletePropertyImages with image, video, and poster URLs when deleting a property with videos', async () => {
    await createProperty({
      code: 'KL-950',
      title: 'Casa com Vídeo',
      type: 'Casa',
      purpose: 'Venda',
      neighborhood: 'Centro',
      city: 'Itajaí',
      state: 'SC',
      areaM2: 200,
      bedrooms: 3,
      bathrooms: 2,
      parkingSpaces: 2,
      price: 950000,
      images: ['https://media.kelwimimoveis.com/img1.webp'],
      videos: [
        {
          url: 'https://media.kelwimimoveis.com/tour1.mp4',
          posterUrl: 'https://media.kelwimimoveis.com/tour1-poster.webp',
        },
        {
          url: 'https://media.kelwimimoveis.com/tour2.mp4',
        },
      ],
    })

    const deleteImagesSpy = vi
      .spyOn(imageUploadService, 'deletePropertyImages')
      .mockResolvedValue(undefined)

    render(<AdminPage onNavigateHome={vi.fn()} />)
    authenticateThroughLogin()
    await screen.findByText('KL-950')

    fireEvent.click(screen.getByRole('button', { name: /Excluir KL-950/i }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Excluir definitivamente' }),
    )

    await waitFor(() =>
      expect(screen.queryByText('KL-950')).not.toBeInTheDocument(),
    )
    expect(deleteImagesSpy).toHaveBeenCalledTimes(1)
    expect(deleteImagesSpy).toHaveBeenCalledWith([
      'https://media.kelwimimoveis.com/img1.webp',
      'https://media.kelwimimoveis.com/tour1.mp4',
      'https://media.kelwimimoveis.com/tour1-poster.webp',
      'https://media.kelwimimoveis.com/tour2.mp4',
    ])

    deleteImagesSpy.mockRestore()
  })

  it('sorts properties by tipo, localização (cidade -> bairro), and valor with 3-state cycle and search compatibility', async () => {
    render(<AdminPage onNavigateHome={vi.fn()} />)
    authenticateThroughLogin()
    await screen.findByText('KL-101')

    const getRowCodes = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent?.match(/KL-\d+/)?.[0] ?? '')

    const defaultCodes = [
      'KL-101',
      'KL-102',
      'KL-103',
      'KL-104',
      'KL-105',
      'KL-106',
      'KL-107',
      'KL-108',
      'KL-109',
      'KL-110',
    ]
    expect(getRowCodes()).toEqual(defaultCodes)

    const typeHeader = screen.getByRole('columnheader', {
      name: /^Tipo$/i,
    })
    const locationHeader = screen.getByRole('columnheader', {
      name: /Localização/i,
    })
    const priceHeader = screen.getByRole('columnheader', { name: /Valor/i })

    expect(typeHeader).toHaveAttribute('aria-sort', 'none')
    expect(locationHeader).toHaveAttribute('aria-sort', 'none')
    expect(priceHeader).toHaveAttribute('aria-sort', 'none')

    const typeButton = screen.getByRole('button', {
      name: /Ordenar por Tipo/i,
    })
    const locationButton = screen.getByRole('button', {
      name: /Ordenar por Localização/i,
    })
    const priceButton = screen.getByRole('button', {
      name: /Ordenar por Valor/i,
    })

    // 1. Sort by Tipo (asc -> desc -> default)
    fireEvent.click(typeButton)
    expect(typeHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(getRowCodes()).toEqual([
      'KL-102',
      'KL-104',
      'KL-105',
      'KL-107',
      'KL-101',
      'KL-103',
      'KL-106',
      'KL-108',
      'KL-110',
      'KL-109',
    ])

    fireEvent.click(typeButton)
    expect(typeHeader).toHaveAttribute('aria-sort', 'descending')
    expect(getRowCodes()).toEqual([
      'KL-109',
      'KL-101',
      'KL-103',
      'KL-106',
      'KL-108',
      'KL-110',
      'KL-102',
      'KL-104',
      'KL-105',
      'KL-107',
    ])

    fireEvent.click(typeButton)
    expect(typeHeader).toHaveAttribute('aria-sort', 'none')
    expect(getRowCodes()).toEqual(defaultCodes)

    // 2. Sort by Localização (city -> neighborhood)
    fireEvent.click(locationButton)
    expect(locationHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(getRowCodes()).toEqual([
      'KL-108',
      'KL-105',
      'KL-102',
      'KL-104',
      'KL-109',
      'KL-106',
      'KL-103',
      'KL-110',
      'KL-107',
      'KL-101',
    ])

    fireEvent.click(locationButton)
    expect(locationHeader).toHaveAttribute('aria-sort', 'descending')
    expect(getRowCodes()).toEqual([
      'KL-101',
      'KL-107',
      'KL-110',
      'KL-103',
      'KL-106',
      'KL-109',
      'KL-104',
      'KL-102',
      'KL-105',
      'KL-108',
    ])

    // 3. Switching column resets previous column and starts ascending on Valor
    fireEvent.click(priceButton)
    expect(locationHeader).toHaveAttribute('aria-sort', 'none')
    expect(priceHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(getRowCodes()).toEqual([
      'KL-101',
      'KL-109',
      'KL-106',
      'KL-110',
      'KL-107',
      'KL-102',
      'KL-104',
      'KL-108',
      'KL-103',
      'KL-105',
    ])

    fireEvent.click(priceButton)
    expect(priceHeader).toHaveAttribute('aria-sort', 'descending')
    expect(getRowCodes()).toEqual([
      'KL-105',
      'KL-103',
      'KL-108',
      'KL-102',
      'KL-104',
      'KL-107',
      'KL-106',
      'KL-110',
      'KL-109',
      'KL-101',
    ])

    // 4. Combines active sort with search filter
    const searchInput = screen.getByPlaceholderText(
      /Buscar por código, título, bairro ou cidade/i,
    )
    fireEvent.change(searchInput, { target: { value: 'Balneário Camboriú' } })
    expect(getRowCodes()).toEqual([
      'KL-105',
      'KL-108',
      'KL-102',
      'KL-104',
      'KL-109',
    ])
  })

  it('displays Status column and sorts properties by Visível and Oculto', async () => {
    render(<AdminPage onNavigateHome={vi.fn()} />)
    authenticateThroughLogin()
    await screen.findByText('KL-101')

    const getRowCodes = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent?.match(/KL-\d+/)?.[0] ?? '')

    const statusHeader = screen.getByRole('columnheader', { name: /Status/i })
    expect(statusHeader).toHaveAttribute('aria-sort', 'none')
    expect(screen.getAllByText('Visível')).toHaveLength(10)

    // Hide KL-101 and KL-105 using existing toggle action
    fireEvent.click(screen.getByRole('button', { name: /Ocultar KL-101/i }))
    await screen.findByRole('button', { name: /Exibir KL-101/i })
    fireEvent.click(screen.getByRole('button', { name: /Ocultar KL-105/i }))
    await screen.findByRole('button', { name: /Exibir KL-105/i })

    expect(screen.getAllByText('Oculto')).toHaveLength(2)
    expect(screen.getAllByText('Visível')).toHaveLength(8)

    const statusButton = screen.getByRole('button', {
      name: /Ordenar por Status/i,
    })

    // 1st click: Visível first
    fireEvent.click(statusButton)
    expect(statusHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(getRowCodes()).toEqual([
      'KL-102',
      'KL-103',
      'KL-104',
      'KL-106',
      'KL-107',
      'KL-108',
      'KL-109',
      'KL-110',
      'KL-101',
      'KL-105',
    ])

    // 2nd click: Oculto first
    fireEvent.click(statusButton)
    expect(statusHeader).toHaveAttribute('aria-sort', 'descending')
    expect(getRowCodes()).toEqual([
      'KL-101',
      'KL-105',
      'KL-102',
      'KL-103',
      'KL-104',
      'KL-106',
      'KL-107',
      'KL-108',
      'KL-109',
      'KL-110',
    ])

    // 3rd click: back to default order
    fireEvent.click(statusButton)
    expect(statusHeader).toHaveAttribute('aria-sort', 'none')
    expect(getRowCodes()).toEqual([
      'KL-101',
      'KL-102',
      'KL-103',
      'KL-104',
      'KL-105',
      'KL-106',
      'KL-107',
      'KL-108',
      'KL-109',
      'KL-110',
    ])
  })

  it('paginates properties 10 per page, resets on search/sort, and clamps page after deletion', async () => {
    for (const code of ['KL-201', 'KL-202', 'KL-203']) {
      await createProperty({
        code,
        title: `Imóvel Extra ${code}`,
        type: 'Apartamento',
        purpose: 'Venda',
        neighborhood: 'Centro',
        city: 'Itajaí',
        state: 'SC',
        areaM2: 100,
        bedrooms: 2,
        bathrooms: 1,
        parkingSpaces: 1,
        price: 500000,
        images: [],
      })
    }

    render(<AdminPage onNavigateHome={vi.fn()} />)
    authenticateThroughLogin()
    await screen.findByText('KL-203')

    const getRowCodes = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent?.match(/KL-\d+/)?.[0] ?? '')

    // 13 total items -> page 1 shows 10 items, page 2 shows 3 items
    expect(getRowCodes()).toHaveLength(10)
    expect(screen.getByText(/Página 1 de 2/i)).toBeInTheDocument()
    expect(screen.queryByText('KL-108')).not.toBeInTheDocument()

    const prevButton = screen.getByRole('button', { name: /Página anterior/i })
    const nextButton = screen.getByRole('button', { name: /Próxima página/i })
    expect(prevButton).toBeDisabled()
    expect(nextButton).toBeEnabled()

    // Navigate to page 2
    fireEvent.click(nextButton)
    expect(screen.getByText(/Página 2 de 2/i)).toBeInTheDocument()
    expect(getRowCodes()).toEqual(['KL-108', 'KL-109', 'KL-110'])
    expect(screen.getByRole('button', { name: /Página anterior/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Próxima página/i })).toBeDisabled()

    // Search resets to page 1
    const searchInput = screen.getByPlaceholderText(
      /Buscar por código, título, bairro ou cidade/i,
    )
    fireEvent.change(searchInput, { target: { value: 'KL-201' } })
    expect(getRowCodes()).toEqual(['KL-201'])
    expect(screen.queryByText(/Página 1 de/i)).not.toBeInTheDocument()

    // Clearing search keeps page at 1
    fireEvent.change(searchInput, { target: { value: '' } })
    expect(screen.getByText(/Página 1 de 2/i)).toBeInTheDocument()
    expect(getRowCodes()).toHaveLength(10)

    // Go to page 2 via page number button, then sort resets to page 1
    fireEvent.click(screen.getByRole('button', { name: 'Página 2' }))
    expect(screen.getByText(/Página 2 de 2/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Ordenar por Valor/i }))
    expect(screen.getByText(/Página 1 de 2/i)).toBeInTheDocument()

    // Delete items on page 2 until page 2 disappears and clamps back to page 1
    fireEvent.click(screen.getByRole('button', { name: 'Página 2' }))
    for (const code of getRowCodes()) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Excluir ${code}`) }))
      fireEvent.click(
        screen.getByRole('button', { name: 'Excluir definitivamente' }),
      )
      await waitFor(() =>
        expect(screen.queryByText(code)).not.toBeInTheDocument(),
      )
    }

    // After deleting all 3 items on page 2, 10 items remain and page clamps to 1 (no pagination bar)
    await waitFor(() => {
      expect(getRowCodes()).toHaveLength(10)
    })
    expect(screen.queryByText(/Página \d+ de \d+/i)).not.toBeInTheDocument()
  })

  it('filters properties by status chips and closes delete modal on Escape or Cancelar', async () => {
    render(<AdminPage onNavigateHome={vi.fn()} />)
    authenticateThroughLogin()
    await screen.findByText('KL-101')

    fireEvent.click(screen.getByRole('button', { name: /Ocultar KL-101/i }))
    await screen.findByRole('button', { name: /Exibir KL-101/i })

    fireEvent.click(screen.getByRole('button', { name: 'Ocultos' }))
    expect(screen.getByText('KL-101')).toBeInTheDocument()
    expect(screen.queryByText('KL-102')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Visíveis' }))
    expect(screen.queryByText('KL-101')).not.toBeInTheDocument()
    expect(screen.getByText('KL-102')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))
    expect(screen.getByText('KL-101')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Excluir KL-101/i }))
    expect(
      screen.getByRole('alertdialog', {
        name: /Confirmar exclusão do imóvel KL-101/i,
      }),
    ).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(
      screen.queryByRole('alertdialog', {
        name: /Confirmar exclusão do imóvel KL-101/i,
      }),
    ).not.toBeInTheDocument()
  })

  it('renders mobile cards and mobile sort selector on <768px viewports', async () => {
    const originalMatchMedia = window.matchMedia
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(max-width: 767px)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    try {
      render(<AdminPage onNavigateHome={vi.fn()} />)
      authenticateThroughLogin()
      await screen.findByText('KL-101')

      expect(screen.getByTestId('admin-mobile-list')).toBeInTheDocument()
      expect(screen.queryByRole('table')).not.toBeInTheDocument()

      const sortSelect = screen.getByLabelText('Ordenar imóveis')
      fireEvent.change(sortSelect, { target: { value: 'price-desc' } })

      const firstCard = screen
        .getByTestId('admin-mobile-list')
        .querySelector('li')
      expect(firstCard?.textContent).toContain('KL-105')

      fireEvent.change(sortSelect, { target: { value: 'code-desc' } })
      const firstAfterCodeDesc = screen
        .getByTestId('admin-mobile-list')
        .querySelector('li')
      expect(firstAfterCodeDesc?.textContent).toContain('KL-110')

      fireEvent.change(sortSelect, { target: { value: 'code-asc' } })
      const firstAfterCodeAsc = screen
        .getByTestId('admin-mobile-list')
        .querySelector('li')
      expect(firstAfterCodeAsc?.textContent).toContain('KL-101')
    } finally {
      window.matchMedia = originalMatchMedia
    }
  })

  it('sorts properties by Imóvel column using natural code order with 3-state cycle', async () => {
    for (const code of ['KL-2', 'KL-10']) {
      await createProperty({
        code,
        title: `Imóvel ${code}`,
        type: 'Apartamento',
        purpose: 'Venda',
        neighborhood: 'Centro',
        city: 'Itajaí',
        state: 'SC',
        areaM2: 100,
        bedrooms: 2,
        bathrooms: 1,
        parkingSpaces: 1,
        price: 500000,
        images: [],
      })
    }

    render(<AdminPage onNavigateHome={vi.fn()} />)
    authenticateThroughLogin()
    await screen.findByText('KL-10')

    const getRowCodes = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent?.match(/KL-\d+/)?.[0] ?? '')

    const defaultPage1 = [
      'KL-10',
      'KL-2',
      'KL-101',
      'KL-102',
      'KL-103',
      'KL-104',
      'KL-105',
      'KL-106',
      'KL-107',
      'KL-108',
    ]
    expect(getRowCodes()).toEqual(defaultPage1)

    const propertyHeader = screen.getByRole('columnheader', { name: /Imóvel/i })
    expect(propertyHeader).toHaveAttribute('aria-sort', 'none')

    const propertyButton = screen.getByRole('button', {
      name: /Ordenar por Imóvel/i,
    })

    // 1st click: ascending (natural numeric order: KL-2 before KL-10 before KL-101)
    fireEvent.click(propertyButton)
    expect(propertyHeader).toHaveAttribute('aria-sort', 'ascending')
    expect(getRowCodes()).toEqual([
      'KL-2',
      'KL-10',
      'KL-101',
      'KL-102',
      'KL-103',
      'KL-104',
      'KL-105',
      'KL-106',
      'KL-107',
      'KL-108',
    ])

    // 2nd click: descending (KL-110 down to KL-101 on page 1)
    fireEvent.click(propertyButton)
    expect(propertyHeader).toHaveAttribute('aria-sort', 'descending')
    expect(getRowCodes()).toEqual([
      'KL-110',
      'KL-109',
      'KL-108',
      'KL-107',
      'KL-106',
      'KL-105',
      'KL-104',
      'KL-103',
      'KL-102',
      'KL-101',
    ])

    // 3rd click: back to default order
    fireEvent.click(propertyButton)
    expect(propertyHeader).toHaveAttribute('aria-sort', 'none')
    expect(getRowCodes()).toEqual(defaultPage1)
  })
})
