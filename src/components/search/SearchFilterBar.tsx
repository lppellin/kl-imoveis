import {
  BedDouble,
  Check,
  Home,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { PropertyType, SearchCriteria } from '../../types/property'
import {
  hasAnySearchCriteria,
  type CatalogSearchOptions,
} from '../../utils/filterProperties'
import {
  formatThousandsPriceInput,
  parseThousandsPriceInput,
} from '../../utils/formatters'
import { SearchSelect, SingleSelect, type SingleSelectOption } from './SearchSelect'

interface SearchFilterBarProps {
  criteria: SearchCriteria
  options: CatalogSearchOptions
  showAdvanced: boolean
  activeAdvancedCount: number
  previewCount?: number
  onChangeCriteria: (patch: Partial<SearchCriteria>) => void
  onClearFilters?: () => void
  onToggleAdvanced: () => void
  onSubmit: (event: FormEvent) => void
}

const TYPE_OPTIONS: PropertyType[] = [
  'Casa',
  'Apartamento',
  'Terreno',
]

const BEDROOM_OPTIONS: Array<SingleSelectOption<string>> = [
  { value: '0', label: 'Qualquer' },
  { value: '1', label: '1 quarto' },
  { value: '2', label: '2 quartos' },
  { value: '3', label: '3 quartos' },
  { value: '4', label: '4+ quartos' },
]

const MIN_PRICE_PRESETS = [
  { label: 'R$ 250 mil', value: 250000 },
  { label: 'R$ 400 mil', value: 400000 },
  { label: 'R$ 600 mil', value: 600000 },
  { label: 'R$ 1 mi', value: 1000000 },
  { label: 'R$ 1,5 mi', value: 1500000 },
]

const MAX_PRICE_PRESETS = [
  { label: 'R$ 350 mil', value: 350000 },
  { label: 'R$ 600 mil', value: 600000 },
  { label: 'R$ 1 mi', value: 1000000 },
  { label: 'R$ 1,5 mi', value: 1500000 },
  { label: 'R$ 2 mi', value: 2000000 },
]

interface PriceComboboxProps {
  label: string
  placeholder: string
  value?: number
  presets: Array<{ label: string; value: number }>
  isOpen: boolean
  onOpen: () => void
  onClose: () => void
  onChange: (value: number | undefined) => void
}

function PriceCombobox({
  label,
  placeholder,
  value,
  presets,
  isOpen,
  onOpen,
  onClose,
  onChange,
}: PriceComboboxProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const pendingCaretRef = useRef<number | null>(null)
  const formattedValue = formatThousandsPriceInput(value)

  useEffect(() => {
    if (pendingCaretRef.current === null) return
    const pos = pendingCaretRef.current
    pendingCaretRef.current = null
    if (inputRef.current && document.activeElement === inputRef.current) {
      inputRef.current.setSelectionRange(pos, pos)
    }
  }, [formattedValue])

  useEffect(() => {
    if (!isOpen) return

    const handleOutside = (event: Event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        onClose()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('touchstart', handleOutside, { passive: true })
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  return (
    <div ref={containerRef} className="relative min-w-0">
      <div className="flex h-11 items-center gap-1.5 rounded-xl border border-[#1E1E40]/50 bg-white ps-3 pe-2 transition-colors focus-within:border-[#E95D13] focus-within:ring-2 focus-within:ring-[#E95D13]/15">
        <span
          aria-hidden="true"
          className="text-xs font-semibold text-[#1E1E40]/65 select-none"
        >
          R$
        </span>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          aria-label={label}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          placeholder={placeholder}
          value={formattedValue}
          onFocus={() => {
            onOpen()
            if (formattedValue.endsWith('.000') && inputRef.current) {
              const pos = formattedValue.length - 4
              requestAnimationFrame(() => {
                if (
                  inputRef.current &&
                  document.activeElement === inputRef.current
                ) {
                  inputRef.current.setSelectionRange(pos, pos)
                }
              })
            }
          }}
          onClick={onOpen}
          onChange={(e) => {
            const nextValue = parseThousandsPriceInput(e.target.value, value)
            const nextFormatted = formatThousandsPriceInput(nextValue)
            pendingCaretRef.current = nextFormatted.endsWith('.000')
              ? nextFormatted.length - 4
              : null
            onChange(nextValue)
          }}
          className="w-full min-w-0 bg-transparent text-base font-medium text-[#1E1E40] tabular-nums placeholder:font-normal placeholder:text-[#1E1E40]/65 focus:outline-none sm:text-sm"
        />
        {formattedValue && (
          <button
            type="button"
            aria-label={`Limpar ${label}`}
            title={`Limpar ${label}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange(undefined)
              inputRef.current?.focus()
            }}
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#1E1E40]/55 transition-colors hover:bg-[#F6F2EA] hover:text-[#1E1E40] focus-visible:outline-2 focus-visible:outline-[#E95D13]"
          >
            <X
              strokeWidth={2}
              absoluteStrokeWidth
              className="h-3.5 w-3.5"
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {isOpen && presets.length > 0 && (
        <div className="animate-slide-down absolute top-[calc(100%+0.4rem)] left-0 z-50 w-full min-w-[170px] rounded-2xl border border-transparent bg-white p-1.5 shadow-[0_0_0_1px_oklch(0_0_0/0.08),0_20px_40px_-14px_rgba(19,23,65,0.24)]">
          <ul role="listbox" aria-label={`Sugestões de ${label}`} className="max-h-56 overflow-y-auto overscroll-contain">
            {presets.map((preset) => {
              const isSelected = value === preset.value
              return (
                <li key={preset.value} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(isSelected ? undefined : preset.value)
                      onClose()
                    }}
                    className={`flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#E95D13] sm:text-sm ${
                      isSelected
                        ? 'bg-[#E95D13]/10 text-[#E95D13]'
                        : 'text-[#1E1E40] hover:bg-[#F6F2EA]'
                    }`}
                  >
                    <span className="truncate">{preset.label}</span>
                    {isSelected && (
                      <Check
                        strokeWidth={2.5}
                        absoluteStrokeWidth
                        className="h-3.5 w-3.5 shrink-0 text-[#E95D13]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

export function SearchFilterBar({
  criteria,
  options,
  showAdvanced,
  activeAdvancedCount,
  previewCount,
  onChangeCriteria,
  onClearFilters,
  onToggleAdvanced,
  onSubmit,
}: SearchFilterBarProps) {
  const [openDropdown, setOpenDropdown] = useState<
    'type' | 'city' | 'neighborhood' | 'minPrice' | 'maxPrice' | null
  >(null)

  const canClearFilters = Boolean(onClearFilters) && hasAnySearchCriteria(criteria)
  const visibleMinPresets = MIN_PRICE_PRESETS.filter(
    (preset) => !criteria.maxPrice || preset.value <= criteria.maxPrice,
  )
  const visibleMaxPresets = MAX_PRICE_PRESETS.filter(
    (preset) => !criteria.minPrice || preset.value >= criteria.minPrice,
  )

  return (
    <div className="px-1 py-0.5 sm:px-2 sm:py-1">
      <form
        onSubmit={(event) => {
          setOpenDropdown(null)
          onSubmit(event)
        }}
        className="space-y-3 pt-1"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="relative flex flex-col gap-1.5">
            <label
              htmlFor="hero-type"
              className="text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase"
            >
              Tipo
            </label>
            <SearchSelect
              id="hero-type"
              label="Tipo"
              placeholder="Todos os tipos"
              values={criteria.types ?? []}
              options={TYPE_OPTIONS}
              isOpen={openDropdown === 'type'}
              onToggle={() =>
                setOpenDropdown((prev) => (prev === 'type' ? null : 'type'))
              }
              onClose={() => setOpenDropdown(null)}
              onChange={(nextTypes) =>
                onChangeCriteria({ types: nextTypes as PropertyType[] })
              }
              icon={
                <Home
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
              htmlFor="hero-city"
              className="text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase"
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

          <div className="relative flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
            <label
              htmlFor="hero-neighborhood"
              className="text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase"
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
        </div>

        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.7fr)_25.5rem]">
          <div
            data-testid="price-range-group"
            className="flex flex-col gap-1.5"
          >
            <span className="text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase">
              Faixa de preço
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <PriceCombobox
                label="Preço mínimo"
                placeholder="Mínimo"
                value={criteria.minPrice}
                presets={visibleMinPresets}
                isOpen={openDropdown === 'minPrice'}
                onOpen={() => setOpenDropdown('minPrice')}
                onClose={() =>
                  setOpenDropdown((prev) => (prev === 'minPrice' ? null : prev))
                }
                onChange={(minPrice) => onChangeCriteria({ minPrice })}
              />
              <PriceCombobox
                label="Preço máximo"
                placeholder="Máximo"
                value={criteria.maxPrice}
                presets={visibleMaxPresets}
                isOpen={openDropdown === 'maxPrice'}
                onOpen={() => setOpenDropdown('maxPrice')}
                onClose={() =>
                  setOpenDropdown((prev) => (prev === 'maxPrice' ? null : prev))
                }
                onChange={(maxPrice) => onChangeCriteria({ maxPrice })}
              />
            </div>
          </div>

          <div className="relative flex flex-col gap-1.5">
            <label
              htmlFor="hero-bedrooms"
              className="text-[11px] font-bold tracking-[0.12em] text-[#1E1E40]/65 uppercase"
            >
              Quartos
            </label>
            <SingleSelect
              id="hero-bedrooms"
              label="Quartos"
              value={String(criteria.minBedrooms ?? 0)}
              options={BEDROOM_OPTIONS}
              onChange={(val) => {
                const num = Number(val)
                onChangeCriteria({ minBedrooms: num > 0 ? num : undefined })
              }}
              icon={
                <BedDouble
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="h-4 w-4 shrink-0 text-[#E95D13]"
                  aria-hidden="true"
                />
              }
              className="w-full font-medium"
            />
          </div>

          <div
            data-testid="filter-actions-group"
            className="flex flex-wrap items-center gap-2 sm:col-span-2 sm:flex-nowrap lg:col-span-1 lg:justify-end"
          >
            {canClearFilters && (
              <button
                type="button"
                aria-label="Limpar filtros"
                title="Limpar filtros"
                onClick={() => {
                  setOpenDropdown(null)
                  onClearFilters?.()
                }}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E95D13]/30 bg-[#E95D13]/8 text-[#E95D13] transition-colors hover:bg-[#E95D13]/15 focus-visible:border-[#E95D13] focus-visible:ring-2 focus-visible:ring-[#E95D13]/15 focus-visible:outline-none"
              >
                <RotateCcw
                  strokeWidth={2}
                  absoluteStrokeWidth
                  className="h-4 w-4"
                  aria-hidden="true"
                />
              </button>
            )}

            <button
              type="button"
              data-advanced-toggle="true"
              aria-expanded={showAdvanced}
              onClick={() => {
                setOpenDropdown(null)
                onToggleAdvanced()
              }}
              className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-[border-color,background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] ${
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
              className="cta-primary inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl ps-5 pe-5 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E95D13] sm:flex-initial"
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
        </div>
      </form>
    </div>
  )
}
