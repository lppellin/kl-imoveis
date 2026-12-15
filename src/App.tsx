import { ArrowRight, ArrowUpDown } from 'lucide-react'
import * as m from 'motion/react-m'
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { FeaturedPropertiesCarousel } from './components/FeaturedPropertiesCarousel'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HeroSearch } from './components/HeroSearch'
import { HowItWorks } from './components/HowItWorks'
import { PropertyCard } from './components/PropertyCard'
import { PropertyDetails } from './components/PropertyDetails'
import { SellRentCta } from './components/SellRentCta'
import { TrustStats } from './components/TrustStats'
const AdminPage = lazy(() =>
  import('./components/admin/AdminPage').then((module) => ({
    default: module.AdminPage,
  })),
)
import {
  MotionProvider,
  PropertyCardSkeletonGrid,
  StaggerCard,
} from './components/motion/MotionPrimitives'
import { EDITORIAL_EASE } from './components/motion/motionTokens'
import { SingleSelect } from './components/search/SearchSelect'
import { trackPageView, trackPropertyView } from './lib/analytics'
import { isApiConfigured } from './lib/api'
import {
  FALLBACK_STORAGE_KEY,
  getFallbackPropertiesSnapshot,
  listProperties,
} from './services/propertyRepository'
import type {
  Property,
  PropertySortOption,
  SearchCriteria,
} from './types/property'
import {
  FAVORITES_STORAGE_KEY,
  loadFavoriteIds,
  toggleFavoriteId,
} from './utils/favoritesStorage'
import {
  filterProperties,
  hasAnySearchCriteria,
  sortProperties,
} from './utils/filterProperties'
import {
  parseSearchCriteria,
  serializeSearchCriteria,
} from './utils/searchQueryParams'

type AppRoute =
  | { view: 'home' }
  | { view: 'listings'; criteria: SearchCriteria }
  | { view: 'favorites' }
  | { view: 'property'; code: string }
  | { view: 'admin' }

const EMPTY_CRITERIA: SearchCriteria = {}
const LISTINGS_PAGE_SIZE = 12
const LAST_SEARCH_STORAGE_KEY = 'kelwim_last_search'

function getPreferredScrollBehavior(): ScrollBehavior {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'auto'
  }
  return 'smooth'
}

function readLastSearchUrl(): string {
  if (typeof window === 'undefined') return '/imoveis'
  if (/^\/imoveis\/?$/i.test(window.location.pathname)) {
    return `/imoveis${window.location.search}`
  }
  try {
    const stored = window.localStorage.getItem(LAST_SEARCH_STORAGE_KEY)
    if (stored && stored.startsWith('/imoveis')) {
      return stored
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return '/imoveis'
}

function saveLastSearchUrl(url: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LAST_SEARCH_STORAGE_KEY, url)
  } catch {
    // Ignore storage write errors in restricted environments
  }
}

const LISTINGS_SORT_OPTIONS: Array<{
  value: PropertySortOption
  label: string
}> = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'price-asc', label: 'Menor preço' },
  { value: 'price-desc', label: 'Maior preço' },
  { value: 'area-desc', label: 'Maior área (m²)' },
  { value: 'area-asc', label: 'Menor área (m²)' },
]

function parseRoute(pathname: string, search = ''): AppRoute {
  if (/^\/admin(\/|$)/i.test(pathname)) {
    return { view: 'admin' }
  }
  if (/^\/favoritos\/?$/i.test(pathname)) {
    return { view: 'favorites' }
  }
  if (/^\/imoveis\/?$/i.test(pathname)) {
    return { view: 'listings', criteria: parseSearchCriteria(search) }
  }
  const match = pathname.match(/^\/imovel\/([^/]+)\/?$/i)
  if (match) {
    try {
      return { view: 'property', code: decodeURIComponent(match[1]) }
    } catch {
      return { view: 'property', code: match[1] }
    }
  }
  return { view: 'home' }
}

function getListingsTitle(criteria: SearchCriteria): string {
  const { sort: _sort, ...filterCriteria } = criteria
  if (!hasAnySearchCriteria(filterCriteria)) {
    return 'Imóveis à venda'
  }
  return 'Resultados da busca'
}

function getDocumentTitle(
  route: AppRoute,
  selectedProperty: Property | null,
): string {
  switch (route.view) {
    case 'home':
      return 'Kelwim Longo Imóveis — Encontre seu imóvel'
    case 'listings':
      return `${getListingsTitle(route.criteria)} | Kelwim Longo Imóveis`
    case 'property':
      return selectedProperty
        ? `${selectedProperty.headline ?? selectedProperty.title} — ${selectedProperty.neighborhood}, ${selectedProperty.city} | Kelwim Longo Imóveis`
        : 'Imóvel não encontrado | Kelwim Longo Imóveis'
    case 'favorites':
      return 'Meus Favoritos | Kelwim Longo Imóveis'
    case 'admin':
      return 'Painel Administrativo | Kelwim Longo Imóveis'
  }
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname, window.location.search),
  )
  const [pendingSectionId, setPendingSectionId] = useState<string | null>(null)
  const [pendingScrollPropertyId, setPendingScrollPropertyId] = useState<
    string | null
  >(null)
  const lastViewedPropertyIdRef = useRef<string | null>(null)
  const lastTrackedPageRef = useRef<string | null>(null)
  const lastTrackedPropertyCodeRef = useRef<string | null>(null)
  const [properties, setProperties] = useState<Property[]>(() =>
    isApiConfigured() ? [] : getFallbackPropertiesSnapshot(),
  )
  const [isLoading, setIsLoading] = useState<boolean>(() => isApiConfigured())
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadFavoriteIds(),
  )
  const [lastSearchUrl, setLastSearchUrl] = useState<string>(() =>
    readLastSearchUrl(),
  )
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  const hasMountedRouteRef = useRef(false)
  const listingsKey =
    route.view === 'listings' ? serializeSearchCriteria(route.criteria) : ''
  const [visibleState, setVisibleState] = useState<{
    key: string
    count: number
  }>({
    key: listingsKey,
    count: LISTINGS_PAGE_SIZE,
  })
  const visibleCount =
    visibleState.key === listingsKey ? visibleState.count : LISTINGS_PAGE_SIZE

  useEffect(() => {
    const onPopState = () => {
      const nextRoute = parseRoute(
        window.location.pathname,
        window.location.search,
      )
      if (nextRoute.view === 'listings') {
        const nextUrl = `/imoveis${serializeSearchCriteria(nextRoute.criteria)}`
        saveLastSearchUrl(nextUrl)
        setLastSearchUrl(nextUrl)
        if (lastViewedPropertyIdRef.current) {
          setPendingScrollPropertyId(lastViewedPropertyIdRef.current)
          lastViewedPropertyIdRef.current = null
        }
      }
      setRoute(nextRoute)
    }
    const onStorage = (event: StorageEvent) => {
      if (!isApiConfigured() && event.key === FALLBACK_STORAGE_KEY) {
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
    if (!isApiConfigured()) return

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
  }, [reloadToken])

  const retryCatalogLoad = useCallback(() => {
    setReloadToken((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (route.view !== 'listings') return
    saveLastSearchUrl(`/imoveis${serializeSearchCriteria(route.criteria)}`)
  }, [route])

  useEffect(() => {
    if (route.view !== 'home' || !pendingSectionId) return
    document
      .getElementById(pendingSectionId)
      ?.scrollIntoView({ behavior: getPreferredScrollBehavior() })
    // oxlint-disable-next-line react/set-state-in-effect -- consume one-shot post-commit scroll target
    setPendingSectionId(null)
  }, [route.view, pendingSectionId])

  const navigateToHome = () => {
    if (`${window.location.pathname}${window.location.search}` !== '/') {
      window.history.pushState({}, '', '/')
    }
    window.scrollTo(0, 0)
    setRoute({ view: 'home' })
  }

  const navigateToListings = (
    nextCriteria: SearchCriteria = {},
    options?: { focusPropertyId?: string },
  ) => {
    const query = serializeSearchCriteria(nextCriteria)
    const nextUrl = `/imoveis${query}`
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.pushState({}, '', nextUrl)
    }
    saveLastSearchUrl(nextUrl)
    setLastSearchUrl(nextUrl)
    if (options?.focusPropertyId) {
      setPendingScrollPropertyId(options.focusPropertyId)
    } else {
      setPendingScrollPropertyId(null)
      window.scrollTo(0, 0)
    }
    setRoute({ view: 'listings', criteria: parseSearchCriteria(query) })
  }

  const navigateToProperty = (property: Property) => {
    const nextPath = `/imovel/${encodeURIComponent(property.code)}`
    window.history.pushState({}, '', nextPath)
    window.scrollTo(0, 0)
    setRoute({ view: 'property', code: property.code })
  }

  const navigateToFavorites = () => {
    if (`${window.location.pathname}${window.location.search}` !== '/favoritos') {
      window.history.pushState({}, '', '/favoritos')
    }
    window.scrollTo(0, 0)
    setRoute({ view: 'favorites' })
  }

  const navigateToSection = (sectionId: string) => {
    if (route.view !== 'home') {
      if (`${window.location.pathname}${window.location.search}` !== '/') {
        window.history.pushState({}, '', '/')
      }
      setPendingSectionId(sectionId)
      setRoute({ view: 'home' })
      return
    }
    document
      .getElementById(sectionId)
      ?.scrollIntoView({ behavior: getPreferredScrollBehavior() })
  }

  const handleToggleFavorite = (property: Property) => {
    setFavoriteIds((prev) => toggleFavoriteId(prev, property.id))
  }

  const handleSearch = (nextCriteria: SearchCriteria) => {
    navigateToListings(nextCriteria)
  }

  const handleSortChange = (nextSort: PropertySortOption) => {
    navigateToListings({
      ...activeCriteria,
      sort: nextSort === 'recent' ? undefined : nextSort,
    })
  }

  const activeCriteria =
    route.view === 'listings' ? route.criteria : EMPTY_CRITERIA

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

  useEffect(() => {
    if (route.view === 'property' && selectedProperty) {
      lastViewedPropertyIdRef.current = selectedProperty.id
    } else if (!pendingScrollPropertyId) {
      lastViewedPropertyIdRef.current = null
    }
  }, [route.view, selectedProperty, pendingScrollPropertyId])

  useEffect(() => {
    if (route.view === 'property' && isLoading && !selectedProperty) {
      return
    }
    const title = getDocumentTitle(route, selectedProperty)
    document.title = title
    const currentPath = `${window.location.pathname}${window.location.search}`
    const pageKey = `${currentPath}|${title}`
    if (lastTrackedPageRef.current === pageKey) {
      return
    }
    lastTrackedPageRef.current = pageKey
    trackPageView(currentPath, title)
  }, [route, selectedProperty, isLoading])

  useEffect(() => {
    if (route.view !== 'property') {
      lastTrackedPropertyCodeRef.current = null
      return
    }
    if (!selectedProperty) {
      return
    }
    if (lastTrackedPropertyCodeRef.current === selectedProperty.code) {
      return
    }
    lastTrackedPropertyCodeRef.current = selectedProperty.code
    trackPropertyView(selectedProperty)
  }, [route.view, selectedProperty])

  const filteredProperties = useMemo(
    () =>
      sortProperties(
        filterProperties(visibleProperties, activeCriteria),
        activeCriteria.sort,
      ),
    [visibleProperties, activeCriteria],
  )

  // ponytail: progressive rendering 12 at a time keeps DOM/image load light while preserving HeroSearch dynamic filter counts; at >1k properties, paginate via D1 LIMIT/OFFSET
  const displayedListings = useMemo(
    () => filteredProperties.slice(0, visibleCount),
    [filteredProperties, visibleCount],
  )

  const hasMoreListings =
    route.view === 'listings' &&
    !isLoading &&
    !loadError &&
    visibleCount < filteredProperties.length

  const loadMoreListings = useCallback(() => {
    setVisibleState((prev) => ({
      key: listingsKey,
      count:
        (prev.key === listingsKey ? prev.count : LISTINGS_PAGE_SIZE) +
        LISTINGS_PAGE_SIZE,
    }))
  }, [listingsKey])

  useEffect(() => {
    if (!hasMoreListings || typeof IntersectionObserver === 'undefined') return
    const target = loadMoreSentinelRef.current
    if (!target) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (
          window.scrollY > 0 &&
          entries.some((entry) => entry.isIntersecting)
        ) {
          loadMoreListings()
        }
      },
      { rootMargin: '0px' },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [hasMoreListings, loadMoreListings, visibleCount])

  useEffect(() => {
    if (route.view !== 'listings' || !pendingScrollPropertyId || isLoading) {
      return
    }
    const targetIndex = filteredProperties.findIndex(
      (property) => property.id === pendingScrollPropertyId,
    )
    if (targetIndex === -1) {
      window.scrollTo(0, 0)
      lastViewedPropertyIdRef.current = null
      // oxlint-disable-next-line react/set-state-in-effect -- consume one-shot post-commit scroll target
      setPendingScrollPropertyId(null)
      return
    }
    if (targetIndex >= visibleCount) {
      const neededCount =
        Math.ceil((targetIndex + 1) / LISTINGS_PAGE_SIZE) * LISTINGS_PAGE_SIZE
      // oxlint-disable-next-line react/set-state-in-effect -- expand paginated slice to render target card
      setVisibleState({ key: listingsKey, count: neededCount })
      return
    }
    const targetCard = Array.from(
      document.querySelectorAll<HTMLElement>('[data-property-id]'),
    ).find((el) => el.dataset.propertyId === pendingScrollPropertyId)
    targetCard?.scrollIntoView({ block: 'center', behavior: 'auto' })
    lastViewedPropertyIdRef.current = null
    // oxlint-disable-next-line react/set-state-in-effect -- consume one-shot post-commit scroll target
    setPendingScrollPropertyId(null)
  }, [
    route.view,
    pendingScrollPropertyId,
    isLoading,
    filteredProperties,
    visibleCount,
    listingsKey,
  ])

  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds])

  const favoriteProperties = useMemo(
    () => visibleProperties.filter((property) => favoriteIdSet.has(property.id)),
    [visibleProperties, favoriteIdSet],
  )

  const hasActiveFilters = hasAnySearchCriteria(activeCriteria)
  const listingsTitle = getListingsTitle(activeCriteria)

  const routeMotionKey =
    route.view === 'property' ? `property-${route.code}` : route.view

  useEffect(() => {
    if (!hasMountedRouteRef.current) {
      hasMountedRouteRef.current = true
      return
    }
    if (route.view === 'admin') return
    mainRef.current?.focus({ preventScroll: true })
  }, [routeMotionKey, route.view])

  if (route.view === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center bg-[#F6F2EA] text-sm text-[#1E1E40]/70">
            Carregando painel administrativo…
          </div>
        }
      >
        <AdminPage
          onNavigateHome={navigateToHome}
          onPropertiesUpdated={setProperties}
        />
      </Suspense>
    )
  }

  const renderCatalogGrid = (
    items: Property[],
    emptyMessage: string,
    emptyActionLabel: string,
    onEmptyAction: () => void,
  ) => {
    if (isLoading) {
      return <PropertyCardSkeletonGrid count={6} />
    }
    if (loadError) {
      return (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
        >
          <p>{loadError}</p>
          <button
            type="button"
            onClick={retryCatalogLoad}
            className="cta-primary mt-4 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
          >
            Tentar novamente
          </button>
        </div>
      )
    }
    if (items.length === 0) {
      return (
        <div className="rounded-2xl border border-[#1E1E40]/10 bg-white p-10 text-center shadow-sm">
          <p className="text-base text-[#1E1E40]/75">{emptyMessage}</p>
          <button
            type="button"
            onClick={onEmptyAction}
            className="cta-primary mt-4 cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
          >
            {emptyActionLabel}
          </button>
        </div>
      )
    }
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((property, index) => (
          <StaggerCard key={property.id} index={index}>
            <PropertyCard
              property={property}
              onSelect={navigateToProperty}
              isSaved={favoriteIdSet.has(property.id)}
              onToggleFavorite={handleToggleFavorite}
            />
          </StaggerCard>
        ))}
      </div>
    )
  }

  return (
    <MotionProvider>
      <div className="flex min-h-dvh flex-col bg-[#F6F2EA] text-[#1E1E40]">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-xl focus:bg-white focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[#1E1E40] focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-[#E95D13]"
        >
          Pular para o conteúdo
        </a>

        <Header
          activeRoute={route.view}
          onNavigateHome={navigateToHome}
          onNavigateListings={() => navigateToListings()}
          onNavigateFavorites={navigateToFavorites}
          onNavigateSection={navigateToSection}
        />

        <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 focus:outline-none">
          <m.div
            key={routeMotionKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.38, ease: EDITORIAL_EASE }}
          >
        {route.view === 'favorites' && (
          <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-[#E95D13] uppercase">
                  Seus salvos
                </p>
                <h1 className="font-display text-3xl font-semibold text-[#1E1E40] sm:text-4xl">
                  Imóveis favoritos
                </h1>
              </div>

              <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-[#1E1E40]/65 tabular-nums">
                  {favoriteProperties.length}{' '}
                  {favoriteProperties.length === 1 ? 'imóvel' : 'imóveis'}
                </span>
                <button
                  type="button"
                  onClick={() => navigateToListings()}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#E95D13] transition-colors hover:text-[#E95D13]/85"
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
              () => navigateToListings(),
            )}
          </section>
        )}

        {route.view === 'listings' && (
          <>
            <HeroSearch
              key="listings"
              properties={visibleProperties}
              onSearch={handleSearch}
              compact
              collapsibleOnMobile
              activeCriteria={activeCriteria}
            />

            <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
              <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-[#E95D13] uppercase">
                    Catálogo
                  </p>
                  <h1 className="font-display text-3xl font-semibold text-[#1E1E40] sm:text-4xl">
                    {listingsTitle}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  {!isLoading && !loadError && (
                    <>
                      <span
                        role="status"
                        aria-live="polite"
                        className="text-sm font-medium text-[#1E1E40]/65 tabular-nums"
                      >
                        {filteredProperties.length}{' '}
                        {filteredProperties.length === 1 ? 'imóvel' : 'imóveis'}
                      </span>

                      <SingleSelect
                        label="Ordenar imóveis"
                        prefix="Ordenar:"
                        value={activeCriteria.sort ?? 'recent'}
                        options={LISTINGS_SORT_OPTIONS}
                        onChange={handleSortChange}
                        icon={
                          <ArrowUpDown
                            strokeWidth={2}
                            absoluteStrokeWidth
                            className="h-3.5 w-3.5 shrink-0 text-[#E95D13]"
                            aria-hidden="true"
                          />
                        }
                      />
                    </>
                  )}
                </div>
              </div>

              {renderCatalogGrid(
                displayedListings,
                hasActiveFilters
                  ? 'Nenhum imóvel encontrado para os filtros selecionados.'
                  : 'Nenhum imóvel disponível no momento.',
                hasActiveFilters
                  ? 'Ver todos os imóveis'
                  : 'Voltar para a página inicial',
                hasActiveFilters ? () => navigateToListings() : navigateToHome,
              )}

              {hasMoreListings && (
                <div
                  ref={loadMoreSentinelRef}
                  className="mt-10 flex flex-col items-center gap-3"
                >
                  <span className="text-xs font-medium text-[#1E1E40]/65 tabular-nums">
                    Mostrando {displayedListings.length} de{' '}
                    {filteredProperties.length} imóveis
                  </span>
                  <button
                    type="button"
                    onClick={loadMoreListings}
                    className="cta-outline cursor-pointer rounded-xl border border-[#E95D13]/25 bg-white px-5 py-2.5 text-sm font-semibold text-[#E95D13] shadow-xs hover:border-[#E95D13] hover:bg-[#E95D13] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
                  >
                    Carregar mais imóveis
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {route.view === 'property' && (
          <>
            <HeroSearch
              key="property"
              properties={visibleProperties}
              onSearch={handleSearch}
              compact
              collapsibleOnMobile
            />

            {isLoading ? (
              <div
                role="status"
                aria-live="polite"
                className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#1E1E40]/70 sm:px-6"
              >
                Carregando imóvel…
              </div>
            ) : selectedProperty ? (
              <PropertyDetails
                property={selectedProperty}
                backToSearchHref={lastSearchUrl}
                onBackToSearch={() => {
                  const query = lastSearchUrl.split('?')[1] ?? ''
                  navigateToListings(
                    parseSearchCriteria(query ? `?${query}` : ''),
                    { focusPropertyId: selectedProperty.id },
                  )
                }}
                isSaved={favoriteIdSet.has(selectedProperty.id)}
                onToggleFavorite={handleToggleFavorite}
              />
            ) : (
              <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6">
                <p className="text-base text-[#1E1E40]/75">
                  Imóvel não encontrado.
                </p>
                <button
                  type="button"
                  onClick={navigateToHome}
                  className="cta-primary mt-4 cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13]"
                >
                  Voltar para a página inicial
                </button>
              </div>
            )}
          </>
        )}

        {route.view === 'home' && (
          <>
            <HeroSearch
              key="home"
              properties={visibleProperties}
              onSearch={handleSearch}
            />

            <TrustStats
              availableCount={visibleProperties.length}
              isLoading={isLoading}
            />

            <FeaturedPropertiesCarousel
              properties={visibleProperties}
              isLoading={isLoading}
              loadError={loadError}
              favoriteIdSet={favoriteIdSet}
              onSelectProperty={navigateToProperty}
              onToggleFavorite={handleToggleFavorite}
              onViewAll={() => navigateToListings()}
              onRetry={retryCatalogLoad}
            />

            <HowItWorks />
            <SellRentCta />
          </>
        )}
          </m.div>
        </main>

        <Footer
          onNavigateHome={navigateToHome}
          onNavigateListings={() => navigateToListings()}
          onNavigateFavorites={navigateToFavorites}
          onNavigateSection={navigateToSection}
        />
      </div>
    </MotionProvider>
  )
}

export default App
