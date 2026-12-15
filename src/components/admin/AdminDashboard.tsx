import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useModalFocusTrap } from '../../hooks/useModalFocusTrap'
import { isApiConfigured } from '../../lib/api'
import {
  AdminSessionExpiredError,
  deletePropertyImages,
} from '../../services/imageUploadService'
import {
  createProperty,
  deleteProperty,
  listAdminProperties,
  updateProperty,
  type PropertyInput,
} from '../../services/propertyRepository'
import type { Property } from '../../types/property'
import { formatPrice } from '../../utils/formatters'
import { PropertyFormModal } from './PropertyFormModal'

interface AdminDashboardProps {
  onLogout: () => void
  onNavigateHome: () => void
  onPropertiesUpdated?: (properties: Property[]) => void
}

type AdminSortColumn = 'code' | 'type' | 'location' | 'price' | 'status'
type SortDirection = 'asc' | 'desc'
type AdminStatusFilter = 'all' | 'visible' | 'hidden'

interface AdminSortState {
  column: AdminSortColumn
  direction: SortDirection
}

const STATUS_FILTER_OPTIONS: Array<{ value: AdminStatusFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'visible', label: 'Visíveis' },
  { value: 'hidden', label: 'Ocultos' },
]

const MOBILE_SORT_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'default', label: 'Ordenar: Padrão' },
  { value: 'code-asc', label: 'Ordenar: Código (crescente)' },
  { value: 'code-desc', label: 'Ordenar: Código (decrescente)' },
  { value: 'price-asc', label: 'Ordenar: Menor valor' },
  { value: 'price-desc', label: 'Ordenar: Maior valor' },
  { value: 'location-asc', label: 'Ordenar: Localização (A-Z)' },
  { value: 'location-desc', label: 'Ordenar: Localização (Z-A)' },
  { value: 'type-asc', label: 'Ordenar: Tipo (A-Z)' },
  { value: 'type-desc', label: 'Ordenar: Tipo (Z-A)' },
  { value: 'status-asc', label: 'Ordenar: Visíveis primeiro' },
  { value: 'status-desc', label: 'Ordenar: Ocultos primeiro' },
]

const ITEMS_PER_PAGE = 10

const SORTABLE_COLUMNS: Array<{ key: AdminSortColumn; label: string }> = [
  { key: 'code', label: 'Imóvel' },
  { key: 'type', label: 'Tipo' },
  { key: 'location', label: 'Localização' },
  { key: 'price', label: 'Valor' },
  { key: 'status', label: 'Status' },
]

const COLUMN_COMPARATORS: Record<
  AdminSortColumn,
  (a: Property, b: Property) => number
> = {
  code: (a, b) =>
    a.code.localeCompare(b.code, 'pt-BR', {
      numeric: true,
      sensitivity: 'base',
    }) || a.title.localeCompare(b.title, 'pt-BR'),
  type: (a, b) => a.type.localeCompare(b.type, 'pt-BR'),
  location: (a, b) =>
    a.city.localeCompare(b.city, 'pt-BR') ||
    a.neighborhood.localeCompare(b.neighborhood, 'pt-BR') ||
    a.state.localeCompare(b.state, 'pt-BR'),
  price: (a, b) => a.price - b.price,
  status: (a, b) => Number(Boolean(a.isHidden)) - Number(Boolean(b.isHidden)),
}

export function AdminDashboard({
  onLogout,
  onNavigateHome,
  onPropertiesUpdated,
}: AdminDashboardProps) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<AdminStatusFilter>('all')
  const [sortState, setSortState] = useState<AdminSortState | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)
  const [modalState, setModalState] = useState<
    { open: false } | { open: true; property: Property | null }
  >({ open: false })
  const [pendingDelete, setPendingDelete] = useState<Property | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const deleteDialogRef = useRef<HTMLDivElement>(null)
  useModalFocusTrap(Boolean(pendingDelete), deleteDialogRef)

  const apiActive = isApiConfigured()

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        setLoading(true)
        const data = await listAdminProperties()
        if (!cancelled) {
          setProperties(data)
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof AdminSessionExpiredError) {
            onLogout()
            return
          }
          setFeedback({
            type: 'error',
            message:
              err instanceof Error
                ? err.message
                : 'Erro ao carregar a lista de imóveis.',
          })
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [onLogout])

  useEffect(() => {
    if (!pendingDelete) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) {
        setPendingDelete(null)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [pendingDelete, deleting])

  const filteredProperties = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    return properties.filter((property) => {
      if (statusFilter === 'visible' && property.isHidden) return false
      if (statusFilter === 'hidden' && !property.isHidden) return false
      if (!query) return true
      return (
        property.code.toLowerCase().includes(query) ||
        property.title.toLowerCase().includes(query) ||
        property.neighborhood.toLowerCase().includes(query) ||
        property.city.toLowerCase().includes(query)
      )
    })
  }, [properties, searchTerm, statusFilter])

  const sortedProperties = useMemo(() => {
    if (!sortState) return filteredProperties
    const comparator = COLUMN_COMPARATORS[sortState.column]
    return [...filteredProperties].sort((a, b) =>
      sortState.direction === 'asc' ? comparator(a, b) : comparator(b, a),
    )
  }, [filteredProperties, sortState])

  const totalPages = Math.max(
    1,
    Math.ceil(sortedProperties.length / ITEMS_PER_PAGE),
  )
  const safePage = Math.min(currentPage, totalPages)

  const paginatedProperties = useMemo(() => {
    const start = (safePage - 1) * ITEMS_PER_PAGE
    return sortedProperties.slice(start, start + ITEMS_PER_PAGE)
  }, [sortedProperties, safePage])

  const handleToggleSort = (column: AdminSortColumn) => {
    setSortState((prev) => {
      if (prev?.column !== column) return { column, direction: 'asc' }
      if (prev.direction === 'asc') return { column, direction: 'desc' }
      return null
    })
    setCurrentPage(1)
  }

  const handleMobileSortChange = (value: string) => {
    if (value === 'default') {
      setSortState(null)
    } else {
      const [column, direction] = value.split('-') as [
        AdminSortColumn,
        SortDirection,
      ]
      setSortState({ column, direction })
    }
    setCurrentPage(1)
  }

  const mobileSortValue = sortState
    ? `${sortState.column}-${sortState.direction}`
    : 'default'

  const commitList = (nextList: Property[]) => {
    setProperties(nextList)
    onPropertiesUpdated?.(nextList)
  }

  const handleSaveProperty = async (input: PropertyInput) => {
    if (!modalState.open) return

    try {
      if (modalState.property) {
        const updated = await updateProperty(modalState.property.id, input)
        commitList(
          properties.map((item) => (item.id === updated.id ? updated : item)),
        )
        setFeedback({
          type: 'success',
          message: `Imóvel ${updated.code} atualizado.`,
        })
      } else {
        const created = await createProperty(input)
        commitList([created, ...properties])
        setCurrentPage(1)
        setFeedback({
          type: 'success',
          message: `Imóvel ${created.code} cadastrado.`,
        })
      }
      setModalState({ open: false })
    } catch (err) {
      if (err instanceof AdminSessionExpiredError) {
        onLogout()
        return
      }
      throw err
    }
  }

  const handleToggleVisibility = async (property: Property) => {
    const { id, ...rest } = property
    const nextHidden = !property.isHidden
    try {
      setTogglingId(id)
      const updated = await updateProperty(id, {
        ...rest,
        isHidden: nextHidden,
      })
      commitList(
        properties.map((item) => (item.id === updated.id ? updated : item)),
      )
      setFeedback({
        type: 'success',
        message: nextHidden
          ? `Imóvel ${updated.code} ocultado da listagem pública.`
          : `Imóvel ${updated.code} visível novamente na listagem pública.`,
      })
    } catch (err) {
      if (err instanceof AdminSessionExpiredError) {
        onLogout()
        return
      }
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Erro ao alterar visibilidade do imóvel.',
      })
    } finally {
      setTogglingId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return
    const deletedMedia = [
      ...pendingDelete.images,
      ...(pendingDelete.videos ?? []).flatMap((v) =>
        v.posterUrl ? [v.url, v.posterUrl] : [v.url],
      ),
    ]
    try {
      setDeleting(true)
      await deleteProperty(pendingDelete.id)
      const deletedCode = pendingDelete.code
      commitList(properties.filter((item) => item.id !== pendingDelete.id))
      setPendingDelete(null)
      setFeedback({
        type: 'success',
        message: `Imóvel ${deletedCode} excluído.`,
      })
      if (deletedMedia.length > 0) {
        void Promise.resolve(deletePropertyImages(deletedMedia)).catch(() => {})
      }
    } catch (err) {
      if (err instanceof AdminSessionExpiredError) {
        onLogout()
        return
      }
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Erro ao excluir o imóvel.',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#F6F2EA]">
      <header className="sticky top-0 z-30 border-b border-[#1E1E40]/10 bg-[#FEFEFD]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <img
              src="/logo-kelwim.png"
              alt="Kelwim Longo Corretor de Imóveis — CRECI 63221"
              className="h-8 w-auto object-contain"
            />
            <span className="hidden h-5 w-px bg-[#1E1E40]/15 sm:inline-block" aria-hidden="true" />
            <h1 className="font-display text-lg font-semibold text-[#1E1E40] sm:text-xl">
              Painel Admin
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                apiActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {apiActive ? 'Cloudflare D1 conectado' : 'Modo local (sem API)'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-[#F6F2EA]"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Ver site
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-[#F6F2EA]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {!apiActive && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Configure <code className="font-semibold">VITE_API_URL</code> no{' '}
            <code className="font-semibold">.env</code> para persistir os dados
            no Cloudflare D1.
          </div>
        )}

        <div role="status" aria-live="polite">
          {feedback && feedback.type === 'success' && (
            <div className="animate-fade-up flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <span>{feedback.message}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="shrink-0 rounded px-2 py-1 text-xs font-medium underline"
              >
                Fechar
              </button>
            </div>
          )}
        </div>

        {feedback && feedback.type === 'error' && (
          <div
            role="alert"
            className="animate-fade-up flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="shrink-0 rounded px-2 py-1 text-xs font-medium underline"
            >
              Fechar
            </button>
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <label htmlFor="admin-search" className="sr-only">
                Buscar imóveis
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-500"
                aria-hidden="true"
              />
              <input
                id="admin-search"
                type="search"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  setCurrentPage(1)
                }}
                placeholder="Buscar por código, título, bairro ou cidade…"
                className="w-full rounded-lg border border-[#1E1E40]/50 py-2.5 pr-9 pl-9 text-base text-neutral-900 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:py-2 sm:text-sm [&::-webkit-search-cancel-button]:appearance-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  title="Limpar busca"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSearchTerm('')
                    setCurrentPage(1)
                  }}
                  className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-[#F6F2EA] hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-[#E95D13]"
                >
                  <X
                    strokeWidth={2}
                    absoluteStrokeWidth
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 sm:justify-end">
              <span className="text-sm text-neutral-600 tabular-nums">
                {filteredProperties.length}{' '}
                {filteredProperties.length === 1 ? 'imóvel' : 'imóveis'}
              </span>
              <button
                type="button"
                onClick={() => setModalState({ open: true, property: null })}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[#E95D13] px-4 py-2 text-sm font-medium text-white transition-[background-color,transform] duration-150 ease-out hover:bg-[#E95D13]/90 enabled:active:scale-[0.96]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Novo imóvel
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
            <div
              role="group"
              aria-label="Filtrar por status"
              className="flex flex-wrap items-center gap-1.5"
            >
              {STATUS_FILTER_OPTIONS.map((option) => {
                const isSelected = statusFilter === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setStatusFilter(option.value)
                      setCurrentPage(1)
                    }}
                    className={`min-h-9 cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#E95D13] text-white'
                        : 'bg-[#F6F2EA] text-neutral-700 hover:bg-[#1E1E40]/10'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>

            {isMobile && (
              <select
                aria-label="Ordenar imóveis"
                value={mobileSortValue}
                onChange={(e) => handleMobileSortChange(e.target.value)}
                className="min-h-10 w-full rounded-lg border border-[#1E1E40]/50 bg-white px-3 py-2 text-base font-medium text-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
              >
                {MOBILE_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {pendingDelete && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && !deleting) {
                setPendingDelete(null)
              }
            }}
            className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          >
            <div
              ref={deleteDialogRef}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-dialog-title"
              aria-describedby="delete-dialog-desc"
              tabIndex={-1}
              className="animate-scale-in w-full max-w-md rounded-2xl border border-red-200 bg-white p-5 shadow-xl focus:outline-none"
            >
              <p id="delete-dialog-title" className="text-sm font-semibold text-red-900">
                Confirmar exclusão do imóvel {pendingDelete.code} (
                {pendingDelete.title})?
              </p>
              <p id="delete-dialog-desc" className="mt-1.5 text-xs text-neutral-600">
                Esta ação não pode ser desfeita e removerá permanentemente o imóvel e suas fotos.
              </p>
              <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPendingDelete(null)}
                  disabled={deleting}
                  className="min-h-10 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-sm font-medium text-neutral-700 hover:bg-[#F6F2EA]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDelete()}
                  disabled={deleting}
                  className="min-h-10 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? 'Excluindo...' : 'Excluir definitivamente'}
                </button>
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-600">
            Carregando imóveis…
          </div>
        ) : filteredProperties.length === 0 ? (
          <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-600">
            <p className="font-medium text-neutral-800">Nenhum imóvel encontrado.</p>
            {(searchTerm.trim() !== '' || statusFilter !== 'all') ? (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('')
                  setStatusFilter('all')
                  setCurrentPage(1)
                }}
                className="mt-3 inline-flex min-h-9 cursor-pointer items-center rounded-lg border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-700 transition-colors hover:bg-[#F6F2EA]"
              >
                Limpar filtros
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModalState({ open: true, property: null })}
                className="mt-3 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-[#E95D13] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#E95D13]/90"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Cadastrar primeiro imóvel
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
            {isMobile ? (
              <ul
                data-testid="admin-mobile-list"
                className="divide-y divide-neutral-200"
              >
                {paginatedProperties.map((property) => (
                  <li
                    key={property.id}
                    className={`space-y-3 p-4 ${
                      property.isHidden ? 'bg-[#F6F2EA]/70 opacity-85' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {property.images[0] ? (
                        <img
                          src={property.images[0]}
                          alt={property.title}
                          className="h-16 w-20 shrink-0 rounded-lg bg-[#F6F2EA] object-cover outline-1 -outline-offset-1 outline-black/10"
                        />
                      ) : (
                        <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-[#F6F2EA] text-neutral-400">
                          <Building2 className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-block rounded bg-[#F6F2EA] px-1.5 py-0.5 text-xs font-semibold text-neutral-800">
                            {property.code}
                          </span>
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              property.isHidden
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {property.isHidden ? 'Oculto' : 'Visível'}
                          </span>
                        </div>
                        <p className="mt-1 font-medium text-neutral-900">
                          {property.title}
                        </p>
                        <p className="mt-0.5 text-xs text-neutral-600">
                          {property.type}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {property.neighborhood} - {property.city}/
                          {property.state}
                        </p>
                        <p className="mt-1.5 text-base font-semibold text-[#E95D13] tabular-nums">
                          {formatPrice(property.price)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={togglingId === property.id}
                        aria-label={`${
                          property.isHidden ? 'Exibir' : 'Ocultar'
                        } ${property.code}`}
                        onClick={() => void handleToggleVisibility(property)}
                        className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-[#F6F2EA] disabled:opacity-50"
                      >
                        {property.isHidden ? (
                          <>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Exibir</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ocultar</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        aria-label={`Editar ${property.code}`}
                        onClick={() => setModalState({ open: true, property })}
                        className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-[#F6F2EA]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        aria-label={`Excluir ${property.code}`}
                        onClick={() => setPendingDelete(property)}
                        className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-neutral-200 bg-[#F6F2EA] text-xs font-semibold tracking-wider text-neutral-600 uppercase">
                    <tr>
                      {SORTABLE_COLUMNS.map(({ key, label }) => {
                        const isActive = sortState?.column === key
                        const ariaSort = isActive
                          ? sortState.direction === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                        const SortIcon = !isActive
                          ? ArrowUpDown
                          : sortState.direction === 'asc'
                            ? ArrowUp
                            : ArrowDown

                        return (
                          <th key={key} aria-sort={ariaSort} className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => handleToggleSort(key)}
                              aria-label={`Ordenar por ${label}`}
                              className={`inline-flex items-center gap-1.5 uppercase transition hover:text-neutral-900 ${
                                isActive ? 'text-[#E95D13]' : 'text-neutral-600'
                              }`}
                            >
                              <span>{label}</span>
                              <SortIcon
                                className={`h-3.5 w-3.5 ${
                                  isActive ? 'text-[#E95D13]' : 'text-neutral-400'
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          </th>
                        )
                      })}
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {paginatedProperties.map((property) => (
                      <tr
                        key={property.id}
                        className={`transition-colors duration-200 hover:bg-[#F6F2EA] ${
                          property.isHidden ? 'bg-[#F6F2EA]/70 opacity-75' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {property.images[0] ? (
                              <img
                                src={property.images[0]}
                                alt={property.title}
                                className="h-12 w-16 shrink-0 rounded-lg bg-[#F6F2EA] object-cover outline-1 -outline-offset-1 outline-black/10"
                              />
                            ) : (
                              <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-[#F6F2EA] text-neutral-400">
                                <Building2
                                  className="h-5 w-5"
                                  aria-hidden="true"
                                />
                              </div>
                            )}
                            <div>
                              <span className="inline-block rounded bg-[#F6F2EA] px-1.5 py-0.5 text-xs font-semibold text-neutral-800">
                                {property.code}
                              </span>
                              <p className="mt-0.5 font-medium text-neutral-900">
                                {property.title}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-neutral-700">
                          {property.type}
                        </td>
                        <td className="px-4 py-3 text-neutral-600">
                          {property.neighborhood} - {property.city}/
                          {property.state}
                        </td>
                        <td className="px-4 py-3 font-medium text-neutral-900 tabular-nums">
                          {formatPrice(property.price)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              property.isHidden
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {property.isHidden ? 'Oculto' : 'Visível'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5 lg:gap-2">
                            <button
                              type="button"
                              disabled={togglingId === property.id}
                              title={property.isHidden ? 'Exibir' : 'Ocultar'}
                              aria-label={`${
                                property.isHidden ? 'Exibir' : 'Ocultar'
                              } ${property.code}`}
                              onClick={() => void handleToggleVisibility(property)}
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-[#F6F2EA] disabled:opacity-50 lg:px-2.5"
                            >
                              {property.isHidden ? (
                                <>
                                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span className="hidden lg:inline">Exibir</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span className="hidden lg:inline">Ocultar</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              title="Editar"
                              aria-label={`Editar ${property.code}`}
                              onClick={() =>
                                setModalState({ open: true, property })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-[#F6F2EA] lg:px-2.5"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="hidden lg:inline">Editar</span>
                            </button>
                            <button
                              type="button"
                              title="Excluir"
                              aria-label={`Excluir ${property.code}`}
                              onClick={() => setPendingDelete(property)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 lg:px-2.5"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="hidden lg:inline">Excluir</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {totalPages > 1 && (
              <nav
                aria-label="Paginação de imóveis"
                className="flex flex-col items-center justify-between gap-3 border-t border-neutral-200 bg-[#F6F2EA]/70 px-4 py-3 sm:flex-row"
              >
                <span className="text-xs text-neutral-600">
                  Página {safePage} de {totalPages} · Mostrando{' '}
                  {(safePage - 1) * ITEMS_PER_PAGE + 1}–
                  {Math.min(safePage * ITEMS_PER_PAGE, sortedProperties.length)}{' '}
                  de {sortedProperties.length}
                </span>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Página anterior"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage(safePage - 1)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-700 transition hover:bg-[#F6F2EA] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:px-2.5 sm:py-1.5"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Anterior
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                    .filter(
                      (page) =>
                        totalPages <= 7 ||
                        page === 1 ||
                        page === totalPages ||
                        Math.abs(page - safePage) <= 1,
                    )
                    .map((page, idx, visiblePages) => {
                      const prevPage = visiblePages[idx - 1]
                      const showEllipsis = prevPage && page - prevPage > 1
                      return (
                        <span
                          key={page}
                          className="hidden items-center gap-1.5 sm:inline-flex"
                        >
                          {showEllipsis && (
                            <span className="px-1 text-xs text-neutral-400">
                              …
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label={`Página ${page}`}
                            aria-current={page === safePage ? 'page' : undefined}
                            onClick={() => setCurrentPage(page)}
                            className={`min-w-8 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                              page === safePage
                                ? 'border-[#E95D13] bg-[#E95D13] text-white'
                                : 'border-neutral-300 bg-white text-neutral-700 hover:bg-[#F6F2EA]'
                            }`}
                          >
                            {page}
                          </button>
                        </span>
                      )
                    })}

                  <button
                    type="button"
                    aria-label="Próxima página"
                    disabled={safePage === totalPages}
                    onClick={() => setCurrentPage(safePage + 1)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-700 transition hover:bg-[#F6F2EA] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:px-2.5 sm:py-1.5"
                  >
                    Próxima
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </div>
        )}
      </main>

      {modalState.open && (
        <PropertyFormModal
          property={modalState.property}
          onClose={() => setModalState({ open: false })}
          onSubmit={handleSaveProperty}
        />
      )}
    </div>
  )
}
