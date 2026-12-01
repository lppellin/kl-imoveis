import { useEffect, useMemo, useState } from 'react'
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
} from 'lucide-react'
import { isSupabaseConfigured } from '../../lib/supabase'
import { deletePropertyImages } from '../../services/imageUploadService'
import {
  createProperty,
  deleteProperty,
  listProperties,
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

type AdminSortColumn = 'purpose' | 'location' | 'price' | 'status'
type SortDirection = 'asc' | 'desc'

interface AdminSortState {
  column: AdminSortColumn
  direction: SortDirection
}

const ITEMS_PER_PAGE = 10

const SORTABLE_COLUMNS: Array<{ key: AdminSortColumn; label: string }> = [
  { key: 'purpose', label: 'Tipo / Finalidade' },
  { key: 'location', label: 'Localização' },
  { key: 'price', label: 'Valor' },
  { key: 'status', label: 'Status' },
]

const COLUMN_COMPARATORS: Record<
  AdminSortColumn,
  (a: Property, b: Property) => number
> = {
  purpose: (a, b) =>
    a.purpose.localeCompare(b.purpose, 'pt-BR') ||
    a.type.localeCompare(b.type, 'pt-BR'),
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
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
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

  const supabaseActive = isSupabaseConfigured()

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        setLoading(true)
        const data = await listProperties()
        if (!cancelled) {
          setProperties(data)
        }
      } catch (err) {
        if (!cancelled) {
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
  }, [])

  const filteredProperties = useMemo(() => {
    const query = searchTerm.trim().toLowerCase()
    if (!query) return properties
    return properties.filter(
      (property) =>
        property.code.toLowerCase().includes(query) ||
        property.title.toLowerCase().includes(query) ||
        property.neighborhood.toLowerCase().includes(query) ||
        property.city.toLowerCase().includes(query),
    )
  }, [properties, searchTerm])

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

  const commitList = (nextList: Property[]) => {
    setProperties(nextList)
    onPropertiesUpdated?.(nextList)
  }

  const handleSaveProperty = async (input: PropertyInput) => {
    if (!modalState.open) return

    if (modalState.property) {
      const updated = await updateProperty(modalState.property.id, input)
      commitList(
        properties.map((item) => (item.id === updated.id ? updated : item)),
      )
      setFeedback({
        type: 'success',
        message: `Imóvel ${updated.code} atualizado com sucesso.`,
      })
    } else {
      const created = await createProperty(input)
      commitList([created, ...properties])
      setCurrentPage(1)
      setFeedback({
        type: 'success',
        message: `Imóvel ${created.code} cadastrado com sucesso.`,
      })
    }
    setModalState({ open: false })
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
    const deletedImages = [...pendingDelete.images]
    try {
      setDeleting(true)
      await deleteProperty(pendingDelete.id)
      const deletedCode = pendingDelete.code
      commitList(properties.filter((item) => item.id !== pendingDelete.id))
      setPendingDelete(null)
      setFeedback({
        type: 'success',
        message: `Imóvel ${deletedCode} excluído com sucesso.`,
      })
      if (deletedImages.length > 0) {
        void Promise.resolve(deletePropertyImages(deletedImages)).catch(() => {})
      }
    } catch (err) {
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
    <div className="min-h-screen bg-[#FAF7F1]">
      <header className="border-b border-[#1F1810]/10 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold text-neutral-900">
              Painel Admin
            </h1>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                supabaseActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {supabaseActive ? 'Supabase conectado' : 'Modo local (sem .env)'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              Ver site
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {!supabaseActive && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            Configure <code className="font-semibold">VITE_SUPABASE_URL</code> e{' '}
            <code className="font-semibold">VITE_SUPABASE_ANON_KEY</code> no{' '}
            <code className="font-semibold">.env</code> para persistir os dados
            no PostgreSQL do Supabase.
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-medium underline"
            >
              Fechar
            </button>
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setCurrentPage(1)
              }}
              placeholder="Buscar por código, título, bairro ou cidade..."
              className="w-full rounded-lg border border-neutral-300 py-2 pr-3 pl-9 text-sm text-neutral-900 outline-none transition focus:border-[#7C4A06] focus:ring-2 focus:ring-[#7C4A06]/20"
            />
          </div>

          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <span className="text-sm text-neutral-500">
              {filteredProperties.length}{' '}
              {filteredProperties.length === 1 ? 'imóvel' : 'imóveis'}
            </span>
            <button
              type="button"
              onClick={() => setModalState({ open: true, property: null })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C4A06] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#5E3804]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo imóvel
            </button>
          </div>
        </div>

        {pendingDelete && (
          <div
            role="alertdialog"
            aria-label="Confirmação de exclusão"
            className="flex flex-col justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center"
          >
            <p className="text-sm font-medium text-red-900">
              Confirmar exclusão do imóvel {pendingDelete.code} (
              {pendingDelete.title})?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={deleting}
                className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Excluindo...' : 'Excluir definitivamente'}
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">
            Carregando imóveis...
          </div>
        ) : filteredProperties.length === 0 ? (
          <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500">
            Nenhum imóvel encontrado.
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold tracking-wider text-neutral-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Imóvel</th>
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
                              isActive ? 'text-[#7C4A06]' : 'text-neutral-600'
                            }`}
                          >
                            <span>{label}</span>
                            <SortIcon
                              className={`h-3.5 w-3.5 ${
                                isActive ? 'text-[#7C4A06]' : 'text-neutral-400'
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
                      className={`hover:bg-neutral-50 ${
                        property.isHidden ? 'bg-neutral-50/70 opacity-75' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {property.images[0] ? (
                            <img
                              src={property.images[0]}
                              alt={property.title}
                              className="h-12 w-16 shrink-0 rounded-lg object-cover bg-neutral-200"
                            />
                          ) : (
                            <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400">
                              <Building2
                                className="h-5 w-5"
                                aria-hidden="true"
                              />
                            </div>
                          )}
                          <div>
                            <span className="inline-block rounded bg-neutral-100 px-1.5 py-0.5 text-xs font-semibold text-neutral-800">
                              {property.code}
                            </span>
                            <p className="mt-0.5 font-medium text-neutral-900">
                              {property.title}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-neutral-700">
                        {property.type} · {property.purpose}
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {property.neighborhood} - {property.city}/
                        {property.state}
                      </td>
                      <td className="px-4 py-3 font-medium text-neutral-900">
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
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={togglingId === property.id}
                            aria-label={`${
                              property.isHidden ? 'Exibir' : 'Ocultar'
                            } ${property.code}`}
                            onClick={() => void handleToggleVisibility(property)}
                            className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-50"
                          >
                            {property.isHidden ? (
                              <>
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                Exibir
                              </>
                            ) : (
                              <>
                                <EyeOff
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Ocultar
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={`Editar ${property.code}`}
                            onClick={() =>
                              setModalState({ open: true, property })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Editar
                          </button>
                          <button
                            type="button"
                            aria-label={`Excluir ${property.code}`}
                            onClick={() => setPendingDelete(property)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Excluir
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <nav
                aria-label="Paginação de imóveis"
                className="flex flex-col items-center justify-between gap-3 border-t border-neutral-200 bg-neutral-50/70 px-4 py-3 sm:flex-row"
              >
                <span className="text-xs text-neutral-600">
                  Página {safePage} de {totalPages} · Mostrando{' '}
                  {(safePage - 1) * ITEMS_PER_PAGE + 1}–
                  {Math.min(safePage * ITEMS_PER_PAGE, sortedProperties.length)}{' '}
                  de {sortedProperties.length}
                </span>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Página anterior"
                    disabled={safePage === 1}
                    onClick={() => setCurrentPage(safePage - 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50"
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
                        <span key={page} className="inline-flex items-center gap-1.5">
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
                                ? 'border-[#7C4A06] bg-[#7C4A06] text-white'
                                : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100'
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
                    className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50"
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
