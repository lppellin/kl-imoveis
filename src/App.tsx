import { useMemo, useState } from 'react'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { HeroSearch } from './components/HeroSearch'
import { PropertyCard } from './components/PropertyCard'
import { MOCK_PROPERTIES } from './data/properties'
import type { SearchCriteria } from './types/property'
import { filterProperties } from './utils/filterProperties'

export function App() {
  const [criteria, setCriteria] = useState<SearchCriteria>({})

  const filteredProperties = useMemo(
    () => filterProperties(MOCK_PROPERTIES, criteria),
    [criteria],
  )

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <Header />

      <main className="flex-1">
        <HeroSearch onSearch={setCriteria} />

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
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default App
