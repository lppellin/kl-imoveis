import { BadgeCheck, ChevronDown, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { HERO_IMAGE_URL } from '../data/properties'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useModalFocusTrap } from '../hooks/useModalFocusTrap'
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
import { EDITORIAL_EASE, SHEET_EASE } from './motion/motionTokens'
import { SearchAdvancedPanel } from './search/SearchAdvancedPanel'
import { SearchFilterBar } from './search/SearchFilterBar'
import { SearchWizardCards } from './search/SearchWizardCards'

interface HeroSearchProps {
  properties: Property[]
  onSearch: (criteria: SearchCriteria) => void
  compact?: boolean
  collapsibleOnMobile?: boolean
  selectedPurpose?: PropertyPurpose | ''
  activeCriteria?: SearchCriteria
}

type WizardStep = 1 | 2 | 3

export function HeroSearch({
  properties,
  onSearch,
  compact = false,
  collapsibleOnMobile = false,
  selectedPurpose,
  activeCriteria,
}: HeroSearchProps) {
  const isCompactViewport = useMediaQuery('(max-width: 1023px)')
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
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
  const mobileSheetRef = useRef<HTMLDivElement>(null)
  const hasCenteredRef = useRef(false)
  const ignoreScrollUntilRef = useRef(0)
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
        draft.types,
        draft.cities,
      ),
    [properties, draft.purpose, draft.types, draft.cities],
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
  const totalActiveFilterCount = useMemo(() => {
    let count = activeAdvancedCount
    if (draft.purpose) count += 1
    if (draft.types && draft.types.length > 0) count += 1
    if (draft.cities && draft.cities.length > 0) count += 1
    if (draft.neighborhoods && draft.neighborhoods.length > 0) count += 1
    if (draft.minPrice || draft.maxPrice) count += 1
    return count
  }, [activeAdvancedCount, draft])
  const isMobileCollapsed =
    compact && collapsibleOnMobile && isCompactViewport && !mobileSearchOpen
  const showMobileFiltersHeader =
    compact && collapsibleOnMobile && isCompactViewport
  const canClearFilters = hasAnySearchCriteria(draft)
  const isAdvancedOpen = step === 3 && showAdvanced
  useModalFocusTrap(isCompactViewport && isAdvancedOpen, mobileSheetRef)
  if (!isCompactViewport && isAdvancedOpen && !renderedAdvanced) {
    setRenderedAdvanced(true)
  }

  const updateDraft = (patch: Partial<SearchCriteria>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  const handleSelectPurpose = (purpose: PropertyPurpose | '') => {
    setDraft({ purpose })
    setStep(purpose ? 2 : 3)
  }

  const handleToggleType = (type: PropertyType) => {
    setDraft((prev) => {
      const current = prev.types ?? []
      const exists = current.includes(type)
      return {
        ...prev,
        types: exists ? current.filter((t) => t !== type) : [...current, type],
      }
    })
  }

  const handleContinueTypes = () => {
    setDraft((prev) => ({ ...prev, types: prev.types ?? [] }))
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
    setMobileSearchOpen(false)
    onSearch(draft)
  }

  const scrollSearchContainer = (block: 'center' | 'start') => {
    const container = searchContainerRef.current
    if (!container || typeof container.scrollIntoView !== 'function') return

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    ignoreScrollUntilRef.current = Date.now() + 700
    hasCenteredRef.current = true
    container.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block,
    })
  }

  const handleSearchInteraction = (event: MouseEvent<HTMLDivElement>) => {
    if (hasCenteredRef.current) return
    const target = event.target as HTMLElement | null
    if (
      !target ||
      target.closest('button[type="submit"], [data-advanced-toggle="true"]')
    ) {
      return
    }
    if (
      !target.closest(
        'button, input, select, [role="tab"], [role="option"], [role="checkbox"]',
      )
    ) {
      return
    }

    scrollSearchContainer('center')
  }

  const handleToggleAdvanced = () => {
    const next = !showAdvanced
    setShowAdvanced(next)
    if (next && !isCompactViewport) {
      scrollSearchContainer('start')
    }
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
    const onScroll = () => {
      if (Date.now() > ignoreScrollUntilRef.current) {
        hasCenteredRef.current = false
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (isCompactViewport || isAdvancedOpen || !renderedAdvanced) return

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
  }, [isAdvancedOpen, renderedAdvanced, isCompactViewport])

  useEffect(() => {
    if (!showAdvanced || step !== 3 || !isCompactViewport) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [showAdvanced, step, isCompactViewport])

  useEffect(() => {
    if (!showAdvanced || step !== 3) return

    const handleOutside = (event: Event) => {
      if (isCompactViewport) return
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

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('touchstart', handleOutside, { passive: true })
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [showAdvanced, step, isCompactViewport])

  return (
    <section
      className={`relative z-30 bg-[#131741] ${
        compact ? '' : 'min-h-[560px] sm:min-h-[640px] lg:min-h-[700px]'
      }`}
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <m.img
          src={HERO_IMAGE_URL}
          alt=""
          initial={compact ? false : { opacity: 0.7, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, ease: EDITORIAL_EASE }}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#131741]/78 via-[#131741]/52 to-[#131741]/72" />
      </div>

      <div
        className={`relative mx-auto flex max-w-5xl flex-col items-center px-4 sm:px-6 ${
          compact ? 'py-4 sm:py-6' : 'pt-12 pb-10 sm:pt-20 sm:pb-14'
        }`}
      >
        {!compact && (
          <>
            <m.span
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.04, ease: EDITORIAL_EASE }}
              className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-medium tracking-wide text-white/95 backdrop-blur"
            >
              <BadgeCheck
                className="h-3.5 w-3.5 text-[#E95D13]"
                aria-hidden="true"
              />
              CRECI ativo · Atendimento humano
            </m.span>

            <m.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.12, ease: EDITORIAL_EASE }}
              className="font-display max-w-2xl text-center text-4xl leading-tight font-semibold text-white sm:text-5xl lg:text-6xl"
            >
              O imóvel ideal,
              <br />
              <span className="text-[#E95D13]">sem complicação.</span>
            </m.h1>
            <m.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.2, ease: EDITORIAL_EASE }}
              className="mt-4 max-w-xl text-center text-base text-white/85 sm:text-lg"
            >
              Casas, apartamentos e terrenos para comprar ou alugar — com
              corretor de verdade do início ao fim.
            </m.p>
          </>
        )}

        <m.div
          ref={searchContainerRef}
          initial={compact ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: compact ? 0 : 0.26, ease: EDITORIAL_EASE }}
          className={`relative w-full scroll-mt-24 ${compact ? '' : 'mt-8 sm:mt-9'}`}
        >
          <div
            data-testid="search-bar-card"
            onClick={handleSearchInteraction}
            className={`relative z-20 w-full rounded-2xl bg-white p-2.5 text-[#1E1E40] transition-shadow duration-300 ease-out sm:p-3 ${
              renderedAdvanced
                ? 'shadow-[0_8px_18px_-6px_rgba(19,23,65,0.2)]'
                : 'shadow-2xl shadow-[#131741]/35'
            }`}
          >
            {isMobileCollapsed ? (
              <m.div
                key="collapsed"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
              >
                <button
                  type="button"
                  aria-expanded={false}
                  onClick={() => setMobileSearchOpen(true)}
                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#1E1E40] transition-colors hover:bg-[#F6F2EA] active:scale-[0.99]"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal
                      className="h-4 w-4 text-[#E95D13]"
                      aria-hidden="true"
                    />
                    <span>Buscar ou filtrar imóveis</span>
                    {totalActiveFilterCount > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E95D13] px-1.5 text-[11px] font-bold text-white">
                        {totalActiveFilterCount}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[#1E1E40]/60"
                    aria-hidden="true"
                  />
                </button>
              </m.div>
            ) : step !== 3 ? (
              <m.div
                key={`wizard-step-${step}`}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
              >
                <SearchWizardCards
                  step={step}
                  selectedPurpose={draft.purpose ?? ''}
                  selectedTypes={draft.types ?? []}
                  purposeCounts={options.purposeCounts}
                  typeCounts={options.typeCounts}
                  onSelectPurpose={handleSelectPurpose}
                  onToggleType={handleToggleType}
                  onContinueTypes={handleContinueTypes}
                  onBackToPurpose={() => setStep(1)}
                />
              </m.div>
            ) : (
              <m.div
                key="wizard-step-3"
                initial={compact ? false : { opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
              >
                {showMobileFiltersHeader && (
                  <div
                    data-testid="mobile-filters-header"
                    className="mb-1 flex items-center justify-end gap-2 px-1 lg:hidden"
                  >
                    {canClearFilters && (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#E95D13] transition-colors hover:bg-[#F6F2EA] hover:text-[#E95D13]/85"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        Limpar filtros
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowAdvanced(false)
                        setMobileSearchOpen(false)
                      }}
                      className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#E95D13] transition-colors hover:bg-[#F6F2EA]"
                    >
                      Ocultar filtros
                    </button>
                  </div>
                )}
                <SearchFilterBar
                  criteria={draft}
                  options={options}
                  compact={compact}
                  showAdvanced={showAdvanced}
                  activeAdvancedCount={activeAdvancedCount}
                  previewCount={previewCount}
                  onChangeCriteria={updateDraft}
                  onSelectCompactPurpose={handleSelectCompactPurpose}
                  onClearFilters={
                    showMobileFiltersHeader ? undefined : handleClearFilters
                  }
                  onToggleAdvanced={handleToggleAdvanced}
                  onEditStep={(targetStep) => {
                    setShowAdvanced(false)
                    setStep(targetStep)
                  }}
                  onSubmit={handleSubmit}
                />
              </m.div>
            )}
          </div>

          {isCompactViewport ? (
            typeof document !== 'undefined' &&
            createPortal(
              <AnimatePresence>
                {isAdvancedOpen && (
                  <m.div
                    ref={mobileSheetRef}
                    data-testid="advanced-filters-mobile-sheet"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                    onClick={(e) => {
                      if (e.target === e.currentTarget) {
                        setShowAdvanced(false)
                      }
                    }}
                    className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-[1px]"
                  >
                    <m.div
                      initial={{ y: '100%' }}
                      animate={{ y: 0 }}
                      exit={{ y: '100%' }}
                      transition={{ duration: 0.42, ease: SHEET_EASE }}
                      className="w-full"
                    >
                      <SearchAdvancedPanel
                        criteria={draft}
                        furnishedStatuses={options.furnishedStatuses}
                        previewCount={previewCount}
                        isMobileSheet
                        onClose={() => setShowAdvanced(false)}
                        onChangeCriteria={updateDraft}
                        onClearAdvanced={handleClearAdvanced}
                        onApply={() => {
                          setShowAdvanced(false)
                          setMobileSearchOpen(false)
                          onSearch(draft)
                        }}
                      />
                    </m.div>
                  </m.div>
                )}
              </AnimatePresence>,
              document.body,
            )
          ) : (
            renderedAdvanced && (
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
            )
          )}
        </m.div>
      </div>
    </section>
  )
}
