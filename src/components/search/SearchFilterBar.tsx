import {
  ArrowLeft,
  ChevronDown,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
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
  previewCount?: number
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
  previewCount,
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
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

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

  const handlePurposeTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const count = COMPACT_PURPOSE_TABS.length
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % count
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + count) % count
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = count - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    tabRefs.current[nextIndex]?.focus()
    handlePurposeSelect(COMPACT_PURPOSE_TABS[nextIndex].value)
  }

  return (
    <div className="px-1 py-0.5 sm:px-2 sm:py-1">
      <div
        data-testid="filter-top-bar"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E1E40]/10 pb-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          {compact ? (
            <div
              role="tablist"
              aria-label="Finalidade do imóvel"
              className="flex items-center gap-1.5"
            >
              {COMPACT_PURPOSE_TABS.map((tab, index) => {
                const isSelected = (criteria.purpose ?? '') === tab.value
                return (
                  <button
                    key={tab.label}
                    ref={(el) => {
                      tabRefs.current[index] = el
                    }}
                    type="button"
                    role="tab"
                    tabIndex={isSelected ? 0 : -1}
                    aria-selected={isSelected}
                    onClick={() => handlePurposeSelect(tab.value)}
                    onKeyDown={(e) => handlePurposeTabKeyDown(e, index)}
                    className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] ${
                      isSelected
                        ? 'bg-[#E95D13]/12 text-[#E95D13]'
                        : 'text-[#1E1E40]/65 hover:bg-[#F6F2EA] hover:text-[#1E1E40]'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onEditStep(criteria.purpose ? 2 : 1)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg ps-2 pe-2.5 py-1 text-xs font-semibold text-[#1E1E40]/70 transition-colors hover:bg-[#F6F2EA] hover:text-[#1E1E40]"
              >
                <ArrowLeft
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                />
                Voltar
              </button>
              <span className="text-[11px] font-bold tracking-[0.14em] text-[#1E1E40]/50 uppercase">
                Passo 3 de 3
              </span>
              <button
                type="button"
                onClick={() => onEditStep(1)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#E95D13]/12 ps-3 pe-2.5 py-1 text-xs font-semibold text-[#E95D13] transition-shadow hover:shadow-[0_0_0_1px_rgba(233,93,19,0.3)]"
              >
                {purposeLabel}
                <ChevronDown
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => onEditStep(2)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#F6F2EA] ps-3 pe-2.5 py-1 text-xs font-semibold text-[#1E1E40] transition-shadow hover:shadow-[0_0_0_1px_rgba(30,30,64,0.2)]"
              >
                {typeLabel}
                <ChevronDown
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="h-3.5 w-3.5 opacity-60"
                  aria-hidden="true"
                />
              </button>
            </>
          )}
        </div>

        <div className="flex items-center justify-end">
          {canClearFilters && (
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null)
                onClearFilters?.()
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg ps-2.5 pe-3 py-1 text-xs font-semibold text-[#E95D13] transition-colors hover:bg-[#E95D13]/10"
            >
              <RotateCcw
                strokeWidth={2}
                absoluteStrokeWidth
                className="h-3 w-3"
                aria-hidden="true"
              />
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
        className="grid grid-cols-1 items-end gap-3 pt-3.5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.25fr_auto]"
      >
        <div className="relative flex flex-col gap-1.5">
          <label
            htmlFor="hero-city"
            className="text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/60 uppercase"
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
                strokeWidth={2}
                absoluteStrokeWidth
                className="h-4 w-4 shrink-0 text-[#E95D13]"
                aria-hidden="true"
              />
            }
          />
        </div>

        <div className="relative flex flex-col gap-1.5">
          <label
            htmlFor="hero-neighborhood"
            className="text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/60 uppercase"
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
          className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1"
        >
          <span className="text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/60 uppercase">
            Faixa de preço
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex h-11 items-center gap-1.5 rounded-xl border border-[#1E1E40]/15 bg-white px-3 transition-colors focus-within:border-[#E95D13] focus-within:ring-2 focus-within:ring-[#E95D13]/15">
              <span
                aria-hidden="true"
                className="text-xs font-semibold text-[#1E1E40]/45 select-none"
              >
                R$
              </span>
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
                className="w-full min-w-0 bg-transparent text-base font-medium text-[#1E1E40] tabular-nums placeholder:font-normal placeholder:text-[#1E1E40]/45 focus:outline-none sm:text-sm"
              />
            </div>
            <div className="flex h-11 items-center gap-1.5 rounded-xl border border-[#1E1E40]/15 bg-white px-3 transition-colors focus-within:border-[#E95D13] focus-within:ring-2 focus-within:ring-[#E95D13]/15">
              <span
                aria-hidden="true"
                className="text-xs font-semibold text-[#1E1E40]/45 select-none"
              >
                R$
              </span>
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
                className="w-full min-w-0 bg-transparent text-base font-medium text-[#1E1E40] tabular-nums placeholder:font-normal placeholder:text-[#1E1E40]/45 focus:outline-none sm:text-sm"
              />
            </div>
          </div>
        </div>

        <div
          data-testid="filter-actions-group"
          className="grid grid-cols-1 gap-2 sm:col-span-2 sm:flex sm:flex-nowrap lg:col-span-1"
        >
          <button
            type="button"
            data-advanced-toggle="true"
            aria-expanded={showAdvanced}
            onClick={() => {
              setOpenDropdown(null)
              onToggleAdvanced()
            }}
            className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap transition-all duration-150 ${
              showAdvanced || activeAdvancedCount > 0
                ? 'border-[#E95D13]/45 bg-[#E95D13]/10 text-[#E95D13]'
                : 'border-transparent bg-white text-[#1E1E40] shadow-[0_0_0_1px_oklch(0_0_0/0.08),0_1px_2px_-1px_oklch(0_0_0/0.06),0_2px_4px_0_oklch(0_0_0/0.04)] hover:text-[#E95D13] hover:shadow-[0_0_0_1px_oklch(0_0_0/0.14),0_2px_6px_-1px_oklch(0_0_0/0.08),0_4px_10px_0_oklch(0_0_0/0.06)]'
            }`}
          >
            <SlidersHorizontal
              strokeWidth={2}
              absoluteStrokeWidth
              className="h-4 w-4"
              aria-hidden="true"
            />
            <span>Mais filtros</span>
            {activeAdvancedCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E95D13] px-1.5 text-[11px] font-bold text-white tabular-nums">
                {activeAdvancedCount}
              </span>
            )}
          </button>

          <button
            type="submit"
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E95D13] ps-4 pe-4.5 text-sm font-semibold text-white whitespace-nowrap transition-all duration-200 hover:bg-[#E95D13]/90 hover:shadow-lg hover:shadow-[#E95D13]/25 active:scale-[0.98] sm:flex-initial"
          >
            <Search
              strokeWidth={2}
              absoluteStrokeWidth
              className="h-4 w-4"
              aria-hidden="true"
            />
            <span>Buscar imóveis</span>
            {previewCount !== undefined && (
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold tabular-nums">
                {previewCount}
              </span>
            )}
          </button>
        </div>
      </form>

      {presets.length > 0 && (
        <div
          data-testid="price-presets-bar"
          className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#1E1E40]/10 pt-3"
        >
          <span className="mr-1 text-[11px] font-semibold text-[#1E1E40]/55">
            Atalhos de valor:
          </span>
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
                className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-[#E95D13] text-white'
                    : 'bg-[#F6F2EA] text-[#1E1E40]/80 hover:bg-[#E95D13]/12 hover:text-[#E95D13]'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
