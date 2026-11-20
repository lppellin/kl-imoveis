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
import { filterProperties } from './utils/filterProperties'

type AppRoute =
  | { view: 'home' }
  | { view: 'property'; code: string }
  | { view: 'admin' }

function parseRoute(pathname: string): AppRoute {
  if (/^\/admin(\/|$)/i.test(pathname)) {
    return { view: 'admin' }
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

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname))
    }
    const onStorage = (event: StorageEvent) => {
      if (!isSupabaseConfigured() && event.key === FALLBACK_STORAGE_KEY) {
        setProperties(getFallbackPropertiesSnapshot())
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
    setCriteria((prev) => ({ ...prev, purpose }))
    if (route.view !== 'home') {
      navigateToHome()
      return
    }
    scrollToListings()
  }

  const selectedCode = route.view === 'property' ? route.code : null

  const selectedProperty = useMemo(() => {
    if (!selectedCode) return null
    return (
      properties.find(
        (p) => p.code.toLowerCase() === selectedCode.toLowerCase(),
      ) ?? null
    )
  }, [properties, selectedCode])

  const filteredProperties = useMemo(
    () => filterProperties(properties, criteria),
    [properties, criteria],
  )

  const hasActiveFilters = Boolean(
    criteria.purpose ||
      criteria.type ||
      criteria.locationQuery?.trim() ||
      criteria.maxPrice,
  )

  if (route.view === 'admin') {
    return (
      <AdminPage
        onNavigateHome={navigateToHome}
        onPropertiesUpdated={setProperties}
      />
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F7FAF9] text-[#0F2B28]">
      <Header
        onNavigateHome={navigateToHome}
        onFilterPurpose={handleFilterPurpose}
      />

      <main className="flex-1">
        <HeroSearch
          onSearch={handleSearch}
          compact={selectedCode !== null}
          selectedPurpose={criteria.purpose}
        />

        {selectedCode !== null ? (
          isLoading ? (
            <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#134E4A]/70 sm:px-6">
              Carregando imóvel...
            </div>
          ) : selectedProperty ? (
            <PropertyDetails property={selectedProperty} />
          ) : (
            <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6">
              <p className="text-base text-[#134E4A]/75">
                Imóvel não encontrado.
              </p>
              <button
                type="button"
                onClick={navigateToHome}
                className="mt-4 cursor-pointer rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0C5F5B]"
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
                  <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-[#0F766E] uppercase">
                    Últimas novidades
                  </p>
                  <h2 className="font-display text-3xl font-semibold text-[#134E4A] sm:text-4xl">
                    Imóveis em destaque
                  </h2>
                </div>

                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={() => setCriteria({})}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[#0F766E] transition-colors hover:text-[#0C5F5B]"
                  >
                    Ver todos
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <span className="text-sm font-medium text-[#134E4A]/60">
                    {filteredProperties.length} imóveis
                  </span>
                )}
              </div>

              {isLoading ? (
                <div className="rounded-2xl border border-[#134E4A]/10 bg-white p-10 text-center text-sm text-[#134E4A]/70 shadow-sm">
                  Carregando imóveis...
                </div>
              ) : loadError ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
                >
                  {loadError}
                </div>
              ) : filteredProperties.length === 0 ? (
                <div className="rounded-2xl border border-[#134E4A]/10 bg-white p-10 text-center shadow-sm">
                  <p className="text-base text-[#134E4A]/75">
                    Nenhum imóvel encontrado para os filtros selecionados.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCriteria({})}
                    className="mt-4 cursor-pointer rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0C5F5B]"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProperties.map((property) => (
                    <PropertyCard
                      key={property.id}
                      property={property}
                      onSelect={navigateToProperty}
                    />
                  ))}
                </div>
              )}
            </section>

            <HowItWorks />
            <SellRentCta />
          </>
        )}
      </main>

      <Footer onFilterPurpose={handleFilterPurpose} />
    </div>
  )
}

export default App
