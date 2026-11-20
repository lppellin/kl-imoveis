import {
  BadgeCheck,
  ChevronDown,
  Compass,
  MapPin,
  Search,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { HERO_IMAGE_URL } from '../data/properties'
import type {
  PropertyPurpose,
  PropertyType,
  SearchCriteria,
} from '../types/property'

const POPULAR_LOCATIONS = ['Centro', 'Barra Sul', 'Pioneiros', 'Praia Brava']

interface HeroSearchProps {
  onSearch: (criteria: SearchCriteria) => void
  compact?: boolean
  selectedPurpose?: PropertyPurpose | ''
}

export function HeroSearch({
  onSearch,
  compact = false,
  selectedPurpose,
}: HeroSearchProps) {
  const [purpose, setPurpose] = useState<PropertyPurpose | ''>(
    selectedPurpose ?? '',
  )
  const [prevSelectedPurpose, setPrevSelectedPurpose] = useState(selectedPurpose)
  const [type, setType] = useState<PropertyType | ''>('')
  const [locationQuery, setLocationQuery] = useState('')
  const [maxPrice, setMaxPrice] = useState('')

  if (selectedPurpose !== prevSelectedPurpose) {
    setPrevSelectedPurpose(selectedPurpose)
    setPurpose(selectedPurpose ?? '')
  }

  const emitSearch = (overrides?: Partial<SearchCriteria>) => {
    onSearch({
      purpose: overrides?.purpose !== undefined ? overrides.purpose : purpose,
      type: overrides?.type !== undefined ? overrides.type : type,
      locationQuery:
        overrides?.locationQuery !== undefined
          ? overrides.locationQuery
          : locationQuery,
      maxPrice:
        overrides?.maxPrice !== undefined
          ? overrides.maxPrice
          : maxPrice
            ? Number(maxPrice)
            : undefined,
    })
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    emitSearch()
  }

  const handleTabClick = (nextPurpose: PropertyPurpose) => {
    const resolved = purpose === nextPurpose ? '' : nextPurpose
    setPurpose(resolved)
    setMaxPrice('')
  }

  const handleChipClick = (location: string) => {
    setLocationQuery(location)
    emitSearch({ locationQuery: location })
  }

  return (
    <section className="relative overflow-hidden bg-[#0F2B28]">
      <img
        src={HERO_IMAGE_URL}
        alt="Sala de estar moderna"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0F2B28]/80 via-[#0F2B28]/55 to-[#0F2B28]/75" />

      <div
        className={`relative mx-auto flex max-w-5xl flex-col items-center px-4 sm:px-6 ${
          compact ? 'py-6' : 'pt-16 pb-14 sm:pt-24 sm:pb-20'
        }`}
      >
        {!compact && (
          <>
            <span className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-white/95 backdrop-blur">
              <BadgeCheck
                className="h-3.5 w-3.5 text-[#5EEAD4]"
                aria-hidden="true"
              />
              CRECI ativo · Atendimento humano
            </span>

            <h1 className="font-display max-w-2xl text-center text-4xl leading-tight font-semibold text-white sm:text-5xl lg:text-6xl">
              O imóvel ideal,
              <br />
              <span className="text-[#5EEAD4]">sem complicação.</span>
            </h1>
            <p className="mt-4 max-w-xl text-center text-base text-white/85 sm:text-lg">
              Casas, apartamentos e terrenos para comprar ou alugar — com
              corretor de verdade do início ao fim.
            </p>
          </>
        )}

        <div
          className={`w-full rounded-2xl bg-white p-2.5 text-[#134E4A] shadow-2xl shadow-[#0F2B28]/30 sm:p-3 ${
            compact ? '' : 'mt-9'
          }`}
        >
          <div
            role="tablist"
            aria-label="Finalidade do imóvel"
            className="flex items-center gap-1.5 border-b border-[#134E4A]/10 px-1 pb-2"
          >
            {(
              [
                { label: 'Comprar', value: 'Venda' },
                { label: 'Alugar', value: 'Aluguel' },
              ] as const
            ).map((tab) => {
              const isSelected = purpose === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleTabClick(tab.value)}
                  className={`cursor-pointer rounded-xl px-4 py-2 text-sm transition-colors duration-200 ${
                    isSelected
                      ? 'bg-[#EFF5F4] font-semibold text-[#0F766E]'
                      : 'font-medium text-[#134E4A]/65 hover:bg-[#F7FAF9] hover:text-[#134E4A]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 items-center gap-2 pt-2 md:grid-cols-[1.35fr_1fr_1fr_auto]"
          >
            <div className="flex flex-col gap-0.5 rounded-xl px-3 py-2 transition-colors hover:bg-[#F7FAF9]">
              <label
                htmlFor="hero-location"
                className="text-[11px] font-bold tracking-[0.12em] text-[#134E4A]/60 uppercase"
              >
                Localização
              </label>
              <div className="flex items-center gap-2">
                <MapPin
                  className="h-4 w-4 shrink-0 text-[#0F766E]"
                  aria-hidden="true"
                />
                <input
                  id="hero-location"
                  type="text"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                  placeholder="Cidade ou bairro"
                  aria-label="Localização"
                  className="w-full bg-transparent text-sm font-medium text-[#134E4A] placeholder:font-normal placeholder:text-[#134E4A]/45 focus:outline-none"
                />
              </div>
            </div>

            <div className="relative flex flex-col gap-0.5 rounded-xl px-3 py-2 transition-colors hover:bg-[#F7FAF9] md:border-l md:border-[#134E4A]/10">
              <label
                htmlFor="hero-type"
                className="text-[11px] font-bold tracking-[0.12em] text-[#134E4A]/60 uppercase"
              >
                Tipo de imóvel
              </label>
              <div className="relative flex items-center gap-2">
                <Compass
                  className="h-4 w-4 shrink-0 text-[#0F766E]"
                  aria-hidden="true"
                />
                <select
                  id="hero-type"
                  aria-label="Tipo de imóvel"
                  value={type}
                  onChange={(e) =>
                    setType(e.target.value as PropertyType | '')
                  }
                  className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-medium text-[#134E4A] focus:outline-none"
                >
                  <option value="">Todos os tipos</option>
                  <option value="Casa">Casa</option>
                  <option value="Apartamento">Apartamento</option>
                  <option value="Cobertura">Cobertura</option>
                  <option value="Terreno">Terreno</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-0 h-4 w-4 text-[#134E4A]/50"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="relative flex flex-col gap-0.5 rounded-xl px-3 py-2 transition-colors hover:bg-[#F7FAF9] md:border-l md:border-[#134E4A]/10">
              <label
                htmlFor="hero-price"
                className="text-[11px] font-bold tracking-[0.12em] text-[#134E4A]/60 uppercase"
              >
                Faixa de preço
              </label>
              <div className="relative flex items-center">
                <select
                  id="hero-price"
                  aria-label="Faixa de preço"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-medium text-[#134E4A] focus:outline-none"
                >
                  <option value="">Qualquer valor</option>
                  {purpose === 'Aluguel' ? (
                    <>
                      <option value="3500">Até R$ 3.500</option>
                      <option value="5000">Até R$ 5.000</option>
                      <option value="8000">Até R$ 8.000</option>
                    </>
                  ) : (
                    <>
                      <option value="5000">Até R$ 5.000 (aluguel)</option>
                      <option value="500000">Até R$ 500.000</option>
                      <option value="1000000">Até R$ 1.000.000</option>
                      <option value="2000000">Até R$ 2.000.000</option>
                    </>
                  )}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-0 h-4 w-4 text-[#134E4A]/50"
                  aria-hidden="true"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-6 text-sm font-semibold text-white transition-all duration-300 hover:bg-[#0C5F5B] hover:shadow-lg hover:shadow-[#0F766E]/25 active:scale-[0.98]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              Buscar imóveis
            </button>
          </form>

          {!compact && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-[#134E4A]/10 px-2 pt-2.5">
              <span className="text-xs font-medium text-[#134E4A]/60">
                Mais buscados:
              </span>
              {POPULAR_LOCATIONS.map((location) => (
                <button
                  key={location}
                  type="button"
                  onClick={() => handleChipClick(location)}
                  className="cursor-pointer rounded-full bg-[#EFF5F4] px-3 py-1 text-xs font-medium text-[#134E4A] transition-colors duration-200 hover:bg-[#0F766E] hover:text-white"
                >
                  {location}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
