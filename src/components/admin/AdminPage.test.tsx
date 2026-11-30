import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as imageUploadService from '../../services/imageUploadService'
import { resetFallbackProperties } from '../../services/propertyRepository'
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
    expect(screen.getByText('Modo local (sem .env)')).toBeInTheDocument()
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
      target: { value: 'Cobertura Nova' },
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
    expect(screen.getByText('Cobertura Nova')).toBeInTheDocument()
    expect(onPropertiesUpdated).toHaveBeenCalled()

    // Edit KL-900 (first row because created properties are prepended)
    const editButtons = screen.getAllByRole('button', { name: /Editar KL-900/i })
    fireEvent.click(editButtons[0])
    fireEvent.change(screen.getByLabelText(/^Título/i), {
      target: { value: 'Cobertura Atualizada' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar imóvel' }))

    expect(await screen.findByText('Cobertura Atualizada')).toBeInTheDocument()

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
})
