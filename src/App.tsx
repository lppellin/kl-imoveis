import { useEffect, useMemo, useState } from 'react'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HeroSearch } from './components/HeroSearch'
import { PropertyCard } from './components/PropertyCard'
import { PropertyDetails } from './components/PropertyDetails'
import { MOCK_PROPERTIES } from './data/properties'
import type { Property, SearchCriteria } from './types/property'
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

  const handleSearch = (nextCriteria: SearchCriteria) => {
    setCriteria(nextCriteria)
    if (selectedCode !== null) {
      navigateToHome()
    }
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

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <Header onNavigateHome={navigateToHome} />

      <main className="flex-1">
        <HeroSearch onSearch={handleSearch} compact={selectedCode !== null} />

        {selectedCode !== null ? (
          selectedProperty ? (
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

            {filteredProperties.length === 0 ? (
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
