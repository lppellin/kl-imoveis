import { ArrowRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HeroSearch } from './components/HeroSearch'
import { HowItWorks } from './components/HowItWorks'
import { PropertyCard } from './components/PropertyCard'
import { PropertyDetails } from './components/PropertyDetails'
import { SellRentCta } from './components/SellRentCta'
import { TrustStats } from './components/TrustStats'
import { AdminPage } from './components/admin/AdminPage'
import { isSupabaseConfigured } from './lib/supabase'
import {
  FALLBACK_STORAGE_KEY,
  getFallbackPropertiesSnapshot,
  listProperties,
} from './services/propertyRepository'
import type { Property, PropertyPurpose, SearchCriteria } from './types/property'
import {
  FAVORITES_STORAGE_KEY,
  loadFavoriteIds,
  toggleFavoriteId,
} from './utils/favoritesStorage'
import { filterProperties, hasAnySearchCriteria } from './utils/filterProperties'

type AppRoute =
  | { view: 'home' }
  | { view: 'favorites' }
  | { view: 'property'; code: string }
  | { view: 'admin' }

function parseRoute(pathname: string): AppRoute {
  if (/^\/admin(\/|$)/i.test(pathname)) {
    return { view: 'admin' }
  }
  if (/^\/favoritos\/?$/i.test(pathname)) {
    return { view: 'favorites' }
  }
  const match = pathname.match(/^\/imovel\/([^/]+)\/?$/i)
  if (match) {
    return { view: 'property', code: decodeURIComponent(match[1]) }
  }
  return { view: 'home' }
}

export function App() {
  const [criteria, setCriteria] = useState<SearchCriteria>({})
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname),
  )
  const [properties, setProperties] = useState<Property[]>(() =>
    isSupabaseConfigured() ? [] : getFallbackPropertiesSnapshot(),
  )
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    isSupabaseConfigured(),
  )
  const [loadError, setLoadError] = useState<string | null>(null)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadFavoriteIds(),
  )

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname))
    }
    const onStorage = (event: StorageEvent) => {
      if (!isSupabaseConfigured() && event.key === FALLBACK_STORAGE_KEY) {
        setProperties(getFallbackPropertiesSnapshot())
      }
      if (event.key === FAVORITES_STORAGE_KEY || event.key === null) {
        setFavoriteIds(loadFavoriteIds())
      }
    }
    window.addEventListener('popstate', onPopState)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured()) return

    let cancelled = false
    const fetchCatalog = async () => {
      try {
        setIsLoading(true)
        setLoadError(null)
        const data = await listProperties()
        if (!cancelled) {
          setProperties(data)
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os imóveis.',
          )
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void fetchCatalog()
    return () => {
      cancelled = true
    }
  }, [])

  const navigateToHome = () => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/')
    }
    setRoute({ view: 'home' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const navigateToProperty = (property: Property) => {
    const nextPath = `/imovel/${encodeURIComponent(property.code)}`
    window.history.pushState({}, '', nextPath)
    setRoute({ view: 'property', code: property.code })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const navigateToFavorites = () => {
    if (window.location.pathname !== '/favoritos') {
      window.history.pushState({}, '', '/favoritos')
    }
    setRoute({ view: 'favorites' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleToggleFavorite = (property: Property) => {
    setFavoriteIds((prev) => toggleFavoriteId(prev, property.id))
  }

  const scrollToListings = () => {
    const section = document.getElementById('imoveis-destaque')
    section?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleSearch = (nextCriteria: SearchCriteria) => {
    setCriteria(nextCriteria)
    if (route.view !== 'home') {
      navigateToHome()
      return
    }
    scrollToListings()
  }

  const handleFilterPurpose = (purpose: PropertyPurpose) => {
    setCriteria((prev) => ({
      ...prev,
      purpose,
      minPrice: undefined,
      maxPrice: undefined,
      code: undefined,
    }))
    if (route.view !== 'home') {
      navigateToHome()
      return
    }
    scrollToListings()
  }

  const selectedCode = route.view === 'property' ? route.code : null

  const visibleProperties = useMemo(
    () => properties.filter((property) => !property.isHidden),
    [properties],
  )

  const selectedProperty = useMemo(() => {
    if (!selectedCode) return null
    return (
      visibleProperties.find(
        (p) => p.code.toLowerCase() === selectedCode.toLowerCase(),
      ) ?? null
    )
  }, [visibleProperties, selectedCode])

  const filteredProperties = useMemo(
    () => filterProperties(visibleProperties, criteria),
    [visibleProperties, criteria],
  )

  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds])

  const favoriteProperties = useMemo(
    () => visibleProperties.filter((property) => favoriteIdSet.has(property.id)),
    [visibleProperties, favoriteIdSet],
  )

  const hasActiveFilters = hasAnySearchCriteria(criteria)

  if (route.view === 'admin') {
    return (
      <AdminPage
        onNavigateHome={navigateToHome}
        onPropertiesUpdated={setProperties}
      />
    )
  }

  const renderCatalogGrid = (
    items: Property[],
    emptyMessage: string,
    emptyActionLabel: string,
    onEmptyAction: () => void,
  ) => {
    if (isLoading) {
      return (
        <div className="rounded-2xl border border-[#1F1810]/10 bg-white p-10 text-center text-sm text-[#1F1810]/70 shadow-sm">
          Carregando imóveis...
        </div>
      )
    }
    if (loadError) {
      return (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
        >
          {loadError}
        </div>
      )
    }
    if (items.length === 0) {
      return (
        <div className="rounded-2xl border border-[#1F1810]/10 bg-white p-10 text-center shadow-sm">
          <p className="text-base text-[#1F1810]/75">{emptyMessage}</p>
          <button
            type="button"
            onClick={onEmptyAction}
            className="mt-4 cursor-pointer rounded-xl bg-[#7C4A06] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5E3804]"
          >
            {emptyActionLabel}
          </button>
        </div>
      )
    }
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((property) => (
          <PropertyCard
            key={property.id}
            property={property}
            onSelect={navigateToProperty}
            isSaved={favoriteIdSet.has(property.id)}
            onToggleFavorite={handleToggleFavorite}
          />
        ))}
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F1] text-[#1F1810]">
      <Header
        onNavigateHome={navigateToHome}
        onFilterPurpose={handleFilterPurpose}
        onNavigateFavorites={navigateToFavorites}
      />

      <main className="flex-1">
        {route.view === 'favorites' ? (
          <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-[#7C4A06] uppercase">
                  Seus salvos
                </p>
                <h1 className="font-display text-3xl font-semibold text-[#1F1810] sm:text-4xl">
                  Imóveis favoritos
                </h1>
              </div>

              <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-[#1F1810]/60">
                  {favoriteProperties.length}{' '}
                  {favoriteProperties.length === 1 ? 'imóvel' : 'imóveis'}
                </span>
                <button
                  type="button"
                  onClick={navigateToHome}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#7C4A06] transition-colors hover:text-[#5E3804]"
                >
                  Ver todos
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {renderCatalogGrid(
              favoriteProperties,
              'Nenhum imóvel favoritado ainda.',
              'Explorar imóveis',
              navigateToHome,
            )}
          </section>
        ) : (
          <>
            <HeroSearch
              properties={visibleProperties}
              onSearch={handleSearch}
              compact={selectedCode !== null}
              selectedPurpose={criteria.purpose}
              activeCriteria={criteria}
            />

            {selectedCode !== null ? (
              isLoading ? (
                <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#1F1810]/70 sm:px-6">
                  Carregando imóvel...
                </div>
              ) : selectedProperty ? (
                <PropertyDetails property={selectedProperty} />
              ) : (
                <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6">
                  <p className="text-base text-[#1F1810]/75">
                    Imóvel não encontrado.
                  </p>
                  <button
                    type="button"
                    onClick={navigateToHome}
                    className="mt-4 cursor-pointer rounded-xl bg-[#7C4A06] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5E3804]"
                  >
                    Voltar para a página inicial
                  </button>
                </div>
              )
            ) : (
              <>
                <TrustStats />

                <section
                  id="imoveis-destaque"
                  className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16"
                >
                  <div className="mb-10 flex items-end justify-between gap-4">
                    <div>
                      <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-[#7C4A06] uppercase">
                        Últimas novidades
                      </p>
                      <h2 className="font-display text-3xl font-semibold text-[#1F1810] sm:text-4xl">
                        Imóveis em destaque
                      </h2>
                    </div>

                    {hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={() => setCriteria({})}
                        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#7C4A06] transition-colors hover:text-[#5E3804]"
                      >
                        Ver todos
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="text-sm font-medium text-[#1F1810]/60">
                        {filteredProperties.length} imóveis
                      </span>
                    )}
                  </div>

                  {renderCatalogGrid(
                    filteredProperties,
                    'Nenhum imóvel encontrado para os filtros selecionados.',
                    'Limpar filtros',
                    () => setCriteria({}),
                  )}
                </section>

                <HowItWorks />
                <SellRentCta />
              </>
            )}
          </>
        )}
      </main>

      <Footer
        onFilterPurpose={handleFilterPurpose}
        onNavigateFavorites={navigateToFavorites}
      />
    </div>
  )
}

export default App
