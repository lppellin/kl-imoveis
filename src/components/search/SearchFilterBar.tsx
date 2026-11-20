import {
  ArrowLeft,
  ChevronDown,
  MapPin,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import type { FormEvent } from 'react'
import type { PropertyPurpose, SearchCriteria } from '../../types/property'
import type { CatalogSearchOptions } from '../../utils/filterProperties'

interface SearchFilterBarProps {
  criteria: SearchCriteria
  options: CatalogSearchOptions
  compact: boolean
  showAdvanced: boolean
  activeAdvancedCount: number
  onChangeCriteria: (patch: Partial<SearchCriteria>) => void
  onToggleAdvanced: () => void
  onEditStep: (step: 1 | 2) => void
  onSubmit: (event: FormEvent) => void
}

const SALE_PRESETS = [
  { label: 'Até R$ 500 mil', maxPrice: 500000 },
  { label: 'Até R$ 1 mi', maxPrice: 1000000 },
  { label: 'Até R$ 2 mi', maxPrice: 2000000 },
]

const RENT_PRESETS = [
  { label: 'Até R$ 3.500', maxPrice: 3500 },
  { label: 'Até R$ 5.000', maxPrice: 5000 },
  { label: 'Até R$ 8.000', maxPrice: 8000 },
]

export function parseOptionalNumber(raw: string): number | undefined {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return undefined
  const parsed = Number(digits)
  return parsed > 0 ? parsed : undefined
}

export function SearchFilterBar({
  criteria,
  options,
  compact,
  showAdvanced,
  activeAdvancedCount,
  onChangeCriteria,
  onToggleAdvanced,
  onEditStep,
  onSubmit,
}: SearchFilterBarProps) {
  const purposeLabel =
    criteria.purpose === 'Venda'
      ? 'Comprar'
      : criteria.purpose === 'Aluguel'
        ? 'Alugar'
        : 'Comprar ou Alugar'

  const typeLabel = criteria.type || 'Todos os tipos'
  const presets =
    criteria.purpose === 'Aluguel' ? RENT_PRESETS : SALE_PRESETS

  const handlePurposeToggle = (next: PropertyPurpose) => {
    const resolved = criteria.purpose === next ? '' : next
    onChangeCriteria({
      purpose: resolved,
      minPrice: undefined,
      maxPrice: undefined,
    })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1810]/10 px-2 pb-2.5">
        {compact ? (
          <div
            role="tablist"
            aria-label="Finalidade do imóvel"
            className="flex items-center gap-1.5"
          >
            {(
              [
                { label: 'Comprar', value: 'Venda' },
                { label: 'Alugar', value: 'Aluguel' },
              ] as const
            ).map((tab) => {
              const isSelected = criteria.purpose === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handlePurposeToggle(tab.value)}
                  className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#F1EBE0] text-[#7C4A06]'
                      : 'text-[#1F1810]/65 hover:bg-[#FAF7F1] hover:text-[#1F1810]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onEditStep(2)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#1F1810]/70 transition-colors hover:bg-[#FAF7F1] hover:text-[#1F1810]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Voltar
            </button>
            <button
              type="button"
              onClick={() => onEditStep(1)}
              className="cursor-pointer rounded-full bg-[#F1EBE0] px-3 py-1 text-xs font-semibold text-[#7C4A06] transition-colors hover:bg-[#E7DDD0]"
            >
              {purposeLabel}
            </button>
            <button
              type="button"
              onClick={() => onEditStep(2)}
              className="cursor-pointer rounded-full bg-[#FAF7F1] px-3 py-1 text-xs font-semibold text-[#1F1810] ring-1 ring-[#1F1810]/10 transition-colors hover:bg-[#F1EBE0]"
            >
              {typeLabel}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((preset) => {
            const isActive =
              !criteria.minPrice && criteria.maxPrice === preset.maxPrice
            return (
              <button
                key={preset.maxPrice}
                type="button"
                onClick={() =>
                  onChangeCriteria({
                    minPrice: undefined,
                    maxPrice: isActive ? undefined : preset.maxPrice,
                  })
                }
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[#7C4A06] text-white'
                    : 'bg-[#FAF7F1] text-[#1F1810]/75 hover:bg-[#F1EBE0]'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </div>

      <form
        onSubmit={onSubmit}
        className="grid grid-cols-1 items-center gap-2 pt-2.5 lg:grid-cols-[1fr_1fr_1.15fr_auto]"
      >
        <div className="relative flex flex-col gap-0.5 rounded-xl px-3 py-2 transition-colors hover:bg-[#FAF7F1]">
          <label
            htmlFor="hero-city"
            className="text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase"
          >
            Cidade
          </label>
          <div className="relative flex items-center gap-2">
            <MapPin
              className="h-4 w-4 shrink-0 text-[#7C4A06]"
              aria-hidden="true"
            />
            <select
              id="hero-city"
              aria-label="Cidade"
              value={criteria.city ?? ''}
              onChange={(e) => {
                const nextCity = e.target.value
                onChangeCriteria({
                  city: nextCity,
                  neighborhood: '',
                })
              }}
              className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-medium text-[#1F1810] focus:outline-none"
            >
              <option value="">Todas as cidades</option>
              {options.cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-0 h-4 w-4 text-[#1F1810]/50"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="relative flex flex-col gap-0.5 rounded-xl px-3 py-2 transition-colors hover:bg-[#FAF7F1] lg:border-l lg:border-[#1F1810]/10">
          <label
            htmlFor="hero-neighborhood"
            className="text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase"
          >
            Bairro (opcional)
          </label>
          <div className="relative flex items-center">
            <select
              id="hero-neighborhood"
              aria-label="Bairro (opcional)"
              value={criteria.neighborhood ?? ''}
              onChange={(e) =>
                onChangeCriteria({ neighborhood: e.target.value })
              }
              className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-sm font-medium text-[#1F1810] focus:outline-none"
            >
              <option value="">Todos os bairros</option>
              {options.neighborhoods.map((neighborhood) => (
                <option key={neighborhood} value={neighborhood}>
                  {neighborhood}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-0 h-4 w-4 text-[#1F1810]/50"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="flex flex-col gap-0.5 rounded-xl px-3 py-2 transition-colors hover:bg-[#FAF7F1] lg:border-l lg:border-[#1F1810]/10">
          <span className="text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase">
            Faixa de preço (R$)
          </span>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Preço mínimo"
              placeholder="Mínimo"
              value={criteria.minPrice ? String(criteria.minPrice) : ''}
              onChange={(e) =>
                onChangeCriteria({
                  minPrice: parseOptionalNumber(e.target.value),
                })
              }
              className="w-full rounded-lg border border-[#1F1810]/15 bg-white px-2.5 py-1 text-sm font-medium text-[#1F1810] placeholder:font-normal placeholder:text-[#1F1810]/45 focus:border-[#7C4A06] focus:outline-none"
            />
            <input
              type="text"
              inputMode="numeric"
              aria-label="Preço máximo"
              placeholder="Máximo"
              value={criteria.maxPrice ? String(criteria.maxPrice) : ''}
              onChange={(e) =>
                onChangeCriteria({
                  maxPrice: parseOptionalNumber(e.target.value),
                })
              }
              className="w-full rounded-lg border border-[#1F1810]/15 bg-white px-2.5 py-1 text-sm font-medium text-[#1F1810] placeholder:font-normal placeholder:text-[#1F1810]/45 focus:border-[#7C4A06] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={onToggleAdvanced}
            className={`inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-colors ${
              showAdvanced || activeAdvancedCount > 0
                ? 'border-[#7C4A06] bg-[#F1EBE0] text-[#7C4A06]'
                : 'border-[#1F1810]/15 bg-[#FAF7F1] text-[#1F1810] hover:bg-[#F1EBE0]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Mais filtros</span>
            {activeAdvancedCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#7C4A06] px-1.5 text-[11px] font-bold text-white">
                {activeAdvancedCount}
              </span>
            )}
          </button>

          <button
            type="submit"
            className="inline-flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7C4A06] px-5 text-sm font-semibold text-white transition-all duration-300 hover:bg-[#5E3804] hover:shadow-lg hover:shadow-[#7C4A06]/25 active:scale-[0.98] sm:flex-initial"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            Buscar imóveis
          </button>
        </div>
      </form>
    </div>
  )
}
