import { useEffect, useMemo, useState } from 'react'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HeroSearch } from './components/HeroSearch'
import { PropertyCard } from './components/PropertyCard'
import { PropertyDetails } from './components/PropertyDetails'
import { AdminPage } from './components/admin/AdminPage'
import { isSupabaseConfigured } from './lib/supabase'
import {
  FALLBACK_STORAGE_KEY,
  getFallbackPropertiesSnapshot,
  listProperties,
} from './services/propertyRepository'
import type { Property, SearchCriteria } from './types/property'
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

  const handleSearch = (nextCriteria: SearchCriteria) => {
    setCriteria(nextCriteria)
    if (route.view !== 'home') {
      navigateToHome()
    }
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

  if (route.view === 'admin') {
    return (
      <AdminPage
        onNavigateHome={navigateToHome}
        onPropertiesUpdated={setProperties}
      />
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <Header onNavigateHome={navigateToHome} />

      <main className="flex-1">
        <HeroSearch onSearch={handleSearch} compact={selectedCode !== null} />

        {selectedCode !== null ? (
          isLoading ? (
            <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-neutral-500 sm:px-6">
              Carregando imóvel...
            </div>
          ) : selectedProperty ? (
            <PropertyDetails property={selectedProperty} />
          ) : (
            <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6">
              <p className="text-base text-neutral-600">
                Imóvel não encontrado.
              </p>
              <button
                type="button"
                onClick={navigateToHome}
                className="mt-4 rounded-lg bg-[#0A66C2] px-4 py-2 text-sm font-medium text-white hover:bg-[#08529c]"
              >
                Voltar para a página inicial
              </button>
            </div>
          )
        ) : (
          <section
            id="ultimas-novidades"
            className="mx-auto max-w-6xl px-4 py-10 sm:px-6"
          >
            <h2 className="mb-8 text-center text-2xl font-medium text-neutral-900">
              Últimas novidades
            </h2>

            {isLoading ? (
              <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-500 shadow-sm">
                Carregando imóveis...
              </div>
            ) : loadError ? (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
              >
                {loadError}
              </div>
            ) : filteredProperties.length === 0 ? (
              <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center shadow-sm">
                <p className="text-base text-neutral-600">
                  Nenhum imóvel encontrado para os filtros selecionados.
                </p>
                <button
                  type="button"
                  onClick={() => setCriteria({})}
                  className="mt-4 rounded-lg bg-[#0A66C2] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#08529c]"
                >
                  Limpar filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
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
        )}
      </main>

      <Footer />
    </div>
  )
}

export default App
