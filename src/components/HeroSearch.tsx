import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { HERO_IMAGE_URL } from '../data/properties'
import type { PropertyPurpose, PropertyType, SearchCriteria } from '../types/property'

interface HeroSearchProps {
  onSearch: (criteria: SearchCriteria) => void
  compact?: boolean
}

export function HeroSearch({ onSearch, compact = false }: HeroSearchProps) {
  const [purpose, setPurpose] = useState<PropertyPurpose | ''>('')
  const [type, setType] = useState<PropertyType | ''>('')
  const [locationQuery, setLocationQuery] = useState('')
  const [showMoreFilters, setShowMoreFilters] = useState(false)
  const [minBedrooms, setMinBedrooms] = useState<string>('')
  const [maxPrice, setMaxPrice] = useState<string>('')
  const [showCodeSearch, setShowCodeSearch] = useState(false)
  const [code, setCode] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    onSearch({
      purpose,
      type,
      locationQuery,
      minBedrooms: minBedrooms ? Number(minBedrooms) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      code: showCodeSearch ? code : undefined,
    })
  }

  return (
    <section
      className={`relative flex items-center justify-center overflow-hidden bg-neutral-900 px-4 sm:px-6 ${
        compact ? 'py-5' : 'min-h-[340px] py-14'
      }`}
    >
      <img
        src={HERO_IMAGE_URL}
        alt="Sala de estar moderna"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-black/45" />

      <div className="relative z-10 flex w-full max-w-4xl flex-col items-center gap-6">
        {!compact && (
          <div className="text-center text-white">
            <h1 className="text-3xl font-semibold tracking-tight drop-shadow sm:text-4xl">
              Kelwim Longo Imóveis
            </h1>
            <p className="mt-1 text-sm text-white/90 sm:text-base">
              Encontre o imóvel ideal para morar ou investir
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="w-full space-y-3">
          <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-xl md:flex-row md:items-center">
            <div className="relative md:w-44">
              <select
                aria-label="Comprar ou alugar"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as PropertyPurpose | '')}
                className="h-11 w-full appearance-none rounded-xl border border-neutral-200 bg-white px-3 pr-8 text-sm text-neutral-700 focus:border-[#0A66C2] focus:outline-none"
              >
                <option value="">Comprar ou alugar</option>
                <option value="Venda">Comprar</option>
                <option value="Aluguel">Alugar</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            </div>

            <div className="relative md:w-40">
              <select
                aria-label="Tipo imóvel"
                value={type}
                onChange={(e) => setType(e.target.value as PropertyType | '')}
                className="h-11 w-full appearance-none rounded-xl border border-neutral-200 bg-white px-3 pr-8 text-sm text-neutral-700 focus:border-[#0A66C2] focus:outline-none"
              >
                <option value="">Tipo imóvel</option>
                <option value="Casa">Casa</option>
                <option value="Apartamento">Apartamento</option>
                <option value="Cobertura">Cobertura</option>
                <option value="Terreno">Terreno</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            </div>

            <div className="relative flex-1">
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                placeholder="Digite a cidade ou bairro"
                aria-label="Digite a cidade ou bairro"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-white pl-3 pr-9 text-sm text-neutral-800 placeholder:text-neutral-400 focus:border-[#0A66C2] focus:outline-none"
              />
              <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            </div>

            <button
              type="button"
              onClick={() => setShowMoreFilters((prev) => !prev)}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Mais filtros</span>
            </button>

            <button
              type="submit"
              className="h-11 rounded-xl bg-[#0A66C2] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#08529c]"
            >
              Encontrar imóvel
            </button>
          </div>

          {showMoreFilters && (
            <div className="grid grid-cols-1 gap-2 rounded-xl bg-white/95 p-3 shadow-lg sm:grid-cols-2">
              <select
                aria-label="Mínimo de quartos"
                value={minBedrooms}
                onChange={(e) => setMinBedrooms(e.target.value)}
                className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-700 focus:border-[#0A66C2] focus:outline-none"
              >
                <option value="">Quartos (qualquer)</option>
                <option value="1">1+ quartos</option>
                <option value="2">2+ quartos</option>
                <option value="3">3+ quartos</option>
                <option value="4">4+ quartos</option>
              </select>

              <select
                aria-label="Preço máximo"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-700 focus:border-[#0A66C2] focus:outline-none"
              >
                <option value="">Preço máximo (sem limite)</option>
                <option value="5000">Até R$ 5.000 (aluguel)</option>
                <option value="500000">Até R$ 500.000</option>
                <option value="1000000">Até R$ 1.000.000</option>
                <option value="2000000">Até R$ 2.000.000</option>
              </select>
            </div>
          )}

          {!compact && (
            <div className="flex flex-col items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowCodeSearch((prev) => {
                    const next = !prev
                    if (!next) setCode('')
                    return next
                  })
                }}
                className="rounded-md bg-black/55 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-black/75"
              >
                Busca por código
              </button>

              {showCodeSearch && (
                <div className="flex items-center gap-2 rounded-xl bg-white p-1.5 shadow-lg">
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Ex.: KL-101"
                    aria-label="Código do imóvel"
                    className="h-9 w-36 rounded-lg border border-neutral-200 px-2.5 text-sm text-neutral-800 focus:border-[#0A66C2] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-[#0A66C2] px-3 text-xs font-semibold text-white hover:bg-[#08529c]"
                  >
                    Buscar
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </section>
  )
}
