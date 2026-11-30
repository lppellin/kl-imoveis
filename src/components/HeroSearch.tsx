import { BadgeCheck } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { HERO_IMAGE_URL } from '../data/properties'
import type {
  Property,
  PropertyPurpose,
  PropertyType,
  SearchCriteria,
} from '../types/property'
import {
  countActiveAdvancedFilters,
  filterProperties,
  getCatalogSearchOptions,
  hasAnySearchCriteria,
} from '../utils/filterProperties'
import { areSearchCriteriaEqual } from '../utils/searchQueryParams'
import { SearchAdvancedPanel } from './search/SearchAdvancedPanel'
import { SearchFilterBar } from './search/SearchFilterBar'
import { SearchWizardCards } from './search/SearchWizardCards'

interface HeroSearchProps {
  properties: Property[]
  onSearch: (criteria: SearchCriteria) => void
  compact?: boolean
  selectedPurpose?: PropertyPurpose | ''
  activeCriteria?: SearchCriteria
}

type WizardStep = 1 | 2 | 3

export function HeroSearch({
  properties,
  onSearch,
  compact = false,
  selectedPurpose,
  activeCriteria,
}: HeroSearchProps) {
  const [step, setStep] = useState<WizardStep>(() => (compact ? 3 : 1))
  const [draft, setDraft] = useState<SearchCriteria>(() =>
    activeCriteria
      ? {
          ...activeCriteria,
          purpose: activeCriteria.purpose ?? selectedPurpose ?? '',
        }
      : { purpose: selectedPurpose ?? '' },
  )
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [renderedAdvanced, setRenderedAdvanced] = useState(false)
  const searchContainerRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const [prevSelectedPurpose, setPrevSelectedPurpose] = useState(selectedPurpose)
  const [prevActiveCriteria, setPrevActiveCriteria] = useState(activeCriteria)

  if (compact && step !== 3) {
    setStep(3)
  }

  const purposeChanged = selectedPurpose !== prevSelectedPurpose
  const criteriaChanged = !areSearchCriteriaEqual(
    activeCriteria,
    prevActiveCriteria,
  )

  if (purposeChanged || criteriaChanged) {
    const nextPurpose = selectedPurpose ?? ''
    const switchedPurposeAwayFromDraft =
      purposeChanged && nextPurpose !== (draft.purpose ?? '')

    if (purposeChanged) {
      setPrevSelectedPurpose(selectedPurpose)
    }
    if (criteriaChanged) {
      setPrevActiveCriteria(activeCriteria)
    }

    if (criteriaChanged) {
      const nextDraft: SearchCriteria = activeCriteria
        ? { ...activeCriteria }
        : {}
      if (switchedPurposeAwayFromDraft) {
        nextDraft.purpose = nextPurpose
        nextDraft.minPrice = undefined
        nextDraft.maxPrice = undefined
        setShowAdvanced(false)
      }
      setDraft(nextDraft)

      const hasActive = activeCriteria
        ? hasAnySearchCriteria(activeCriteria)
        : false
      if (!hasActive) {
        setShowAdvanced(false)
        if (!compact) {
          setStep(1)
        }
      } else if (!compact && selectedPurpose && step === 1) {
        setStep(2)
      }
    } else if (switchedPurposeAwayFromDraft) {
      setDraft((prev) => ({
        ...prev,
        purpose: nextPurpose,
        minPrice: undefined,
        maxPrice: undefined,
      }))
      setShowAdvanced(false)
      if (!compact && selectedPurpose && step === 1) {
        setStep(2)
      }
    }
  }

  const options = useMemo(
    () =>
      getCatalogSearchOptions(
        properties,
        draft.purpose,
        draft.type,
        draft.cities,
      ),
    [properties, draft.purpose, draft.type, draft.cities],
  )

  if (properties.length > 0) {
    const currentCities = draft.cities ?? []
    const currentNeighborhoods = draft.neighborhoods ?? []
    const effectiveCities = currentCities.filter((city) =>
      options.cities.includes(city),
    )
    const effectiveNeighborhoods = currentNeighborhoods.filter(
      (neighborhood) =>
        options.neighborhoods.includes(neighborhood) &&
        (currentCities.length === 0 || effectiveCities.length > 0),
    )

    const citiesChanged =
      effectiveCities.length !== currentCities.length ||
      effectiveCities.some((city, idx) => city !== currentCities[idx])
    const neighborhoodsChanged =
      effectiveNeighborhoods.length !== currentNeighborhoods.length ||
      effectiveNeighborhoods.some(
        (neighborhood, idx) => neighborhood !== currentNeighborhoods[idx],
      )

    if (citiesChanged || neighborhoodsChanged) {
      setDraft((prev) => ({
        ...prev,
        cities: effectiveCities,
        neighborhoods: effectiveNeighborhoods,
      }))
    }
  }

  const previewCount = useMemo(
    () => filterProperties(properties, draft).length,
    [properties, draft],
  )

  const activeAdvancedCount = useMemo(
    () => countActiveAdvancedFilters(draft),
    [draft],
  )
  const isAdvancedOpen = step === 3 && showAdvanced
  if (isAdvancedOpen && !renderedAdvanced) {
    setRenderedAdvanced(true)
  }

  const updateDraft = (patch: Partial<SearchCriteria>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  const handleSelectPurpose = (purpose: PropertyPurpose | '') => {
    setDraft({ purpose })
    setStep(purpose ? 2 : 3)
  }

  const handleSelectType = (type: PropertyType | '') => {
    updateDraft({ type })
    setStep(3)
  }

  const handleSelectCompactPurpose = (purpose: PropertyPurpose | '') => {
    const nextCriteria: SearchCriteria = {
      ...draft,
      purpose,
      minPrice: undefined,
      maxPrice: undefined,
    }
    setDraft(nextCriteria)
    setShowAdvanced(false)
    onSearch(nextCriteria)
  }

  const handleClearFilters = () => {
    const preserved = draft.sort ? { sort: draft.sort } : {}
    setDraft(preserved)
    setShowAdvanced(false)
    if (compact) {
      onSearch(preserved)
    }
  }

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault()
    setShowAdvanced(false)
    onSearch(draft)
  }

  const handleClearAdvanced = () => {
    updateDraft({
      minBedrooms: undefined,
      minSuites: undefined,
      minBathrooms: undefined,
      minParkingSpaces: undefined,
      minAreaM2: undefined,
      maxAreaM2: undefined,
      furnishedStatus: '',
      code: '',
    })
  }

  useEffect(() => {
    if (isAdvancedOpen || !renderedAdvanced) return

    const el = overlayRef.current
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const animName = el ? getComputedStyle(el).animationName : ''

    if (prefersReducedMotion || !animName || animName === 'none') {
      setRenderedAdvanced(false)
      return
    }

    const handleAnimationEnd = (event: Event) => {
      if (event.target === el) {
        setRenderedAdvanced(false)
      }
    }

    el?.addEventListener('animationend', handleAnimationEnd)
    const fallbackTimer = window.setTimeout(() => {
      setRenderedAdvanced(false)
    }, 360)

    return () => {
      el?.removeEventListener('animationend', handleAnimationEnd)
      window.clearTimeout(fallbackTimer)
    }
  }, [isAdvancedOpen, renderedAdvanced])

  useEffect(() => {
    if (!showAdvanced || step !== 3) return

    const handleMouseDown = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setShowAdvanced(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowAdvanced(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [showAdvanced, step])

  return (
    <section
      className={`relative z-30 bg-[#1A140C] ${
        compact ? '' : 'min-h-[820px] lg:min-h-[700px]'
      }`}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={HERO_IMAGE_URL}
          alt="Sala de estar moderna"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#1A140C]/80 via-[#1A140C]/55 to-[#1A140C]/75" />
      </div>

      <div
        className={`relative mx-auto flex max-w-5xl flex-col items-center px-4 sm:px-6 ${
          compact ? 'py-6' : 'pt-14 pb-12 sm:pt-20 sm:pb-14'
        }`}
      >
        {!compact && (
          <>
            <span className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-white/95 backdrop-blur">
              <BadgeCheck
                className="h-3.5 w-3.5 text-[#E8C98A]"
                aria-hidden="true"
              />
              CRECI ativo · Atendimento humano
            </span>

            <h1 className="font-display max-w-2xl text-center text-4xl leading-tight font-semibold text-white sm:text-5xl lg:text-6xl">
              O imóvel ideal,
              <br />
              <span className="text-[#E8C98A]">sem complicação.</span>
            </h1>
            <p className="mt-4 max-w-xl text-center text-base text-white/85 sm:text-lg">
              Casas, apartamentos e terrenos para comprar ou alugar — com
              corretor de verdade do início ao fim.
            </p>
          </>
        )}

        <div
          ref={searchContainerRef}
          className={`relative w-full ${compact ? '' : 'mt-9'}`}
        >
          <div
            data-testid="search-bar-card"
            className={`relative z-20 w-full rounded-2xl bg-white p-2.5 text-[#1F1810] transition-shadow duration-300 ease-out sm:p-3 ${
              renderedAdvanced
                ? 'shadow-[0_8px_18px_-6px_rgba(26,20,12,0.2)]'
                : 'shadow-2xl shadow-[#1A140C]/35'
            }`}
          >
            {step !== 3 ? (
              <SearchWizardCards
                step={step}
                selectedPurpose={draft.purpose ?? ''}
                purposeCounts={options.purposeCounts}
                typeCounts={options.typeCounts}
                onSelectPurpose={handleSelectPurpose}
                onSelectType={handleSelectType}
                onBackToPurpose={() => setStep(1)}
              />
            ) : (
              <SearchFilterBar
                criteria={draft}
                options={options}
                compact={compact}
                showAdvanced={showAdvanced}
                activeAdvancedCount={activeAdvancedCount}
                onChangeCriteria={updateDraft}
                onSelectCompactPurpose={handleSelectCompactPurpose}
                onClearFilters={handleClearFilters}
                onToggleAdvanced={() => setShowAdvanced((prev) => !prev)}
                onEditStep={(targetStep) => {
                  setShowAdvanced(false)
                  setStep(targetStep)
                }}
                onSubmit={handleSubmit}
              />
            )}
          </div>

          {renderedAdvanced && (
            <div
              ref={overlayRef}
              data-testid="advanced-filters-overlay"
              className={`absolute top-[calc(100%-1rem)] right-0 left-0 z-10 ${
                isAdvancedOpen
                  ? 'animate-slide-down'
                  : 'animate-slide-up pointer-events-none'
              }`}
            >
              <SearchAdvancedPanel
                criteria={draft}
                furnishedStatuses={options.furnishedStatuses}
                previewCount={previewCount}
                onChangeCriteria={updateDraft}
                onClearAdvanced={handleClearAdvanced}
                onApply={() => {
                  setShowAdvanced(false)
                  onSearch(draft)
                }}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
