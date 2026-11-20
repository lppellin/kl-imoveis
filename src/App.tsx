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
import { MOCK_PROPERTIES } from './data/properties'
import type { Property, PropertyPurpose, SearchCriteria } from './types/property'
import { filterProperties } from './utils/filterProperties'

function getPropertyCodeFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/imovel\/([^/]+)\/?$/i)
  return match ? decodeURIComponent(match[1]) : null
}

export function App() {
  const [criteria, setCriteria] = useState<SearchCriteria>({})
  const [selectedCode, setSelectedCode] = useState<string | null>(() =>
    getPropertyCodeFromPath(window.location.pathname),
  )

  useEffect(() => {
    const onPopState = () => {
      setSelectedCode(getPropertyCodeFromPath(window.location.pathname))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigateToHome = () => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/')
    }
    setSelectedCode(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const navigateToProperty = (property: Property) => {
    const nextPath = `/imovel/${encodeURIComponent(property.code)}`
    window.history.pushState({}, '', nextPath)
    setSelectedCode(property.code)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const scrollToListings = () => {
    const section = document.getElementById('imoveis-destaque')
    section?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleSearch = (nextCriteria: SearchCriteria) => {
    setCriteria(nextCriteria)
    if (selectedCode !== null) {
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/')
      }
      setSelectedCode(null)
    }
    scrollToListings()
  }

  const handleFilterPurpose = (purpose: PropertyPurpose) => {
    setCriteria((prev) => ({ ...prev, purpose }))
    if (selectedCode !== null) {
      if (window.location.pathname !== '/') {
        window.history.pushState({}, '', '/')
      }
      setSelectedCode(null)
    }
    scrollToListings()
  }

  const selectedProperty = useMemo(() => {
    if (!selectedCode) return null
    return (
      MOCK_PROPERTIES.find(
        (p) => p.code.toLowerCase() === selectedCode.toLowerCase(),
      ) ?? null
    )
  }, [selectedCode])

  const filteredProperties = useMemo(
    () => filterProperties(MOCK_PROPERTIES, criteria),
    [criteria],
  )

  const hasActiveFilters = Boolean(
    criteria.purpose ||
      criteria.type ||
      criteria.locationQuery?.trim() ||
      criteria.maxPrice,
  )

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
          selectedProperty ? (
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

              {filteredProperties.length === 0 ? (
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
