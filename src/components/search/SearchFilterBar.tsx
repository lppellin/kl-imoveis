import {
  ArrowLeft,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { PropertyPurpose, SearchCriteria } from '../../types/property'
import {
  PROPERTY_TYPE_PLURAL_LABELS,
  hasAnySearchCriteria,
  parseOptionalNumber,
  type CatalogSearchOptions,
} from '../../utils/filterProperties'
import { SearchSelect } from './SearchSelect'

interface SearchFilterBarProps {
  criteria: SearchCriteria
  options: CatalogSearchOptions
  compact: boolean
  showAdvanced: boolean
  activeAdvancedCount: number
  onChangeCriteria: (patch: Partial<SearchCriteria>) => void
  onSelectCompactPurpose?: (purpose: PropertyPurpose | '') => void
  onClearFilters?: () => void
  onToggleAdvanced: () => void
  onEditStep: (step: 1 | 2) => void
  onSubmit: (event: FormEvent) => void
}

const COMPACT_PURPOSE_TABS: Array<{
  label: string
  value: PropertyPurpose | ''
}> = [
  { label: 'Comprar', value: 'Venda' },
  { label: 'Alugar', value: 'Aluguel' },
  { label: 'Todos', value: '' },
]

const SALE_PRESETS = [
  { label: 'Até R$ 350 mil', maxPrice: 350000 },
  { label: 'Até R$ 600 mil', maxPrice: 600000 },
  { label: 'Até R$ 1 mi', maxPrice: 1000000 },
  { label: 'Até R$ 2 mi', maxPrice: 2000000 },
]

const RENT_PRESETS = [
  { label: 'Até R$ 1.500', maxPrice: 1500 },
  { label: 'Até R$ 2.200', maxPrice: 2200 },
  { label: 'Até R$ 3.500', maxPrice: 3500 },
  { label: 'Até R$ 5.000', maxPrice: 5000 },
]

export function SearchFilterBar({
  criteria,
  options,
  compact,
  showAdvanced,
  activeAdvancedCount,
  onChangeCriteria,
  onSelectCompactPurpose,
  onClearFilters,
  onToggleAdvanced,
  onEditStep,
  onSubmit,
}: SearchFilterBarProps) {
  const [openDropdown, setOpenDropdown] = useState<
    'city' | 'neighborhood' | null
  >(null)

  const purposeLabel =
    criteria.purpose === 'Venda'
      ? 'Comprar'
      : criteria.purpose === 'Aluguel'
        ? 'Alugar'
        : 'Comprar ou Alugar'

  const selectedTypes = criteria.types ?? []
  const typeLabel =
    selectedTypes.length > 0
      ? selectedTypes
          .map((type) => PROPERTY_TYPE_PLURAL_LABELS[type])
          .join(', ')
      : 'Todos os tipos'
  const presets =
    criteria.purpose === 'Venda'
      ? SALE_PRESETS
      : criteria.purpose === 'Aluguel'
        ? RENT_PRESETS
        : []
  const canClearFilters = Boolean(onClearFilters) && hasAnySearchCriteria(criteria)

  const handlePurposeSelect = (next: PropertyPurpose | '') => {
    setOpenDropdown(null)
    if (onSelectCompactPurpose) {
      onSelectCompactPurpose(next)
      return
    }
    onChangeCriteria({
      purpose: next,
      minPrice: undefined,
      maxPrice: undefined,
    })
  }

  return (
    <div>
      {!compact && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-2 pt-0.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEditStep(criteria.purpose ? 2 : 1)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#1F1810]/70 transition-colors hover:bg-[#FAF7F1] hover:text-[#1F1810]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Voltar
            </button>
            <span className="text-[11px] font-bold tracking-[0.16em] text-[#7C4A06] uppercase">
              Passo 3 de 3 · Localização e faixa de preço
            </span>
          </div>
        </div>
      )}

      <div
        data-testid="filter-top-bar"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1810]/10 px-2 pb-2.5 lg:grid lg:grid-cols-[1.35fr_auto_1fr] lg:items-center"
      >
        <div className="order-1 lg:order-none lg:justify-self-start">
          {compact ? (
            <div
              role="tablist"
              aria-label="Finalidade do imóvel"
              className="flex items-center gap-1.5"
            >
              {COMPACT_PURPOSE_TABS.map((tab) => {
                const isSelected = (criteria.purpose ?? '') === tab.value
                return (
                  <button
                    key={tab.label}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handlePurposeSelect(tab.value)}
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
        </div>

        <div
          className={
            presets.length > 0
              ? 'order-3 w-full min-w-0 basis-full lg:order-none lg:w-auto lg:basis-auto lg:justify-self-center'
              : 'hidden lg:block lg:justify-self-center'
          }
        >
          {presets.length > 0 && (
            <div
              data-testid="price-presets-bar"
              className="scrollbar-none flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
            >
              {presets.map((preset) => {
                const isActive =
                  !criteria.minPrice && criteria.maxPrice === preset.maxPrice
                return (
                  <button
                    key={preset.maxPrice}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() =>
                      onChangeCriteria({
                        minPrice: undefined,
                        maxPrice: isActive ? undefined : preset.maxPrice,
                      })
                    }
                    className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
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
          )}
        </div>

        <div className="order-2 flex items-center justify-end lg:order-none lg:justify-self-end">
          {canClearFilters && (
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null)
                onClearFilters?.()
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#7C4A06] transition-colors hover:bg-[#FAF7F1] hover:text-[#5E3804]"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={(event) => {
          setOpenDropdown(null)
          onSubmit(event)
        }}
        className="grid grid-cols-1 items-center gap-2 pt-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.15fr_auto] lg:items-end"
      >
        <div className="relative flex flex-col gap-1 rounded-xl px-2.5 py-2 transition-colors hover:bg-[#FAF7F1]">
          <label
            htmlFor="hero-city"
            className="text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase"
          >
            Cidade
          </label>
          <SearchSelect
            id="hero-city"
            label="Cidade"
            placeholder="Todas as cidades"
            values={criteria.cities ?? []}
            options={options.cities}
            isOpen={openDropdown === 'city'}
            onToggle={() =>
              setOpenDropdown((prev) => (prev === 'city' ? null : 'city'))
            }
            onClose={() => setOpenDropdown(null)}
            onChange={(nextCities) => onChangeCriteria({ cities: nextCities })}
            icon={
              <MapPin
                className="h-4 w-4 shrink-0 text-[#7C4A06]"
                aria-hidden="true"
              />
            }
          />
        </div>

        <div className="relative flex flex-col gap-1 rounded-xl px-2.5 py-2 transition-colors hover:bg-[#FAF7F1] lg:border-l lg:border-[#1F1810]/10">
          <label
            htmlFor="hero-neighborhood"
            className="text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase"
          >
            Bairro (opcional)
          </label>
          <SearchSelect
            id="hero-neighborhood"
            label="Bairro (opcional)"
            placeholder="Todos os bairros"
            values={criteria.neighborhoods ?? []}
            options={options.neighborhoods}
            isOpen={openDropdown === 'neighborhood'}
            onToggle={() =>
              setOpenDropdown((prev) =>
                prev === 'neighborhood' ? null : 'neighborhood',
              )
            }
            onClose={() => setOpenDropdown(null)}
            onChange={(nextNeighborhoods) =>
              onChangeCriteria({ neighborhoods: nextNeighborhoods })
            }
          />
        </div>

        <div
          data-testid="price-range-group"
          className="flex flex-col gap-1 rounded-xl px-2.5 py-2 transition-colors hover:bg-[#FAF7F1] sm:col-span-2 lg:col-span-1 lg:border-l lg:border-[#1F1810]/10"
        >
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
              className="w-full rounded-lg border border-[#1F1810]/15 bg-white px-2.5 py-1.5 text-base font-medium text-[#1F1810] placeholder:font-normal placeholder:text-[#1F1810]/45 focus:border-[#7C4A06] focus:outline-none sm:text-sm"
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
              className="w-full rounded-lg border border-[#1F1810]/15 bg-white px-2.5 py-1.5 text-base font-medium text-[#1F1810] placeholder:font-normal placeholder:text-[#1F1810]/45 focus:border-[#7C4A06] focus:outline-none sm:text-sm"
            />
          </div>
        </div>

        <div
          data-testid="filter-actions-group"
          className="grid grid-cols-2 gap-2 sm:col-span-2 sm:flex sm:flex-nowrap lg:col-span-1 lg:pb-2"
        >
          <button
            type="button"
            aria-expanded={showAdvanced}
            onClick={() => {
              setOpenDropdown(null)
              onToggleAdvanced()
            }}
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
