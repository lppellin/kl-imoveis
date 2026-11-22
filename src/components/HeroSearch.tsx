import { BadgeCheck } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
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
        draft.city,
      ),
    [properties, draft.purpose, draft.type, draft.city],
  )

  if (properties.length > 0) {
    const effectiveCity =
      draft.city && !options.cities.includes(draft.city)
        ? ''
        : (draft.city ?? '')
    const effectiveNeighborhood =
      draft.neighborhood &&
      (!options.neighborhoods.includes(draft.neighborhood) ||
        (draft.city && !effectiveCity))
        ? ''
        : (draft.neighborhood ?? '')

    if (
      (draft.city ?? '') !== effectiveCity ||
      (draft.neighborhood ?? '') !== effectiveNeighborhood
    ) {
      setDraft((prev) => ({
        ...prev,
        city: effectiveCity,
        neighborhood: effectiveNeighborhood,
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

  const updateDraft = (patch: Partial<SearchCriteria>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  const handleSelectPurpose = (purpose: PropertyPurpose) => {
    setDraft({ purpose })
    setStep(2)
  }

  const handleSelectType = (type: PropertyType) => {
    updateDraft({ type })
    setStep(3)
  }

  const handleViewAllForPurpose = () => {
    const nextCriteria: SearchCriteria = {
      purpose: draft.purpose ?? '',
      type: '',
    }
    setDraft(nextCriteria)
    setShowAdvanced(false)
    onSearch(nextCriteria)
  }

  const handleSubmit = (event?: FormEvent) => {
    event?.preventDefault()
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

  return (
    <section className="relative overflow-hidden bg-[#1A140C]">
      <img
        src={HERO_IMAGE_URL}
        alt="Sala de estar moderna"
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#1A140C]/80 via-[#1A140C]/55 to-[#1A140C]/75" />

      <div
        className={`relative mx-auto flex max-w-5xl flex-col items-center px-4 sm:px-6 ${
          compact ? 'py-6' : 'pt-16 pb-14 sm:pt-24 sm:pb-20'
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
          className={`w-full rounded-2xl bg-white p-2.5 text-[#1F1810] shadow-2xl shadow-[#1A140C]/35 sm:p-3 ${
            compact ? '' : 'mt-9'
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
              onViewAllForPurpose={handleViewAllForPurpose}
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
              onToggleAdvanced={() => setShowAdvanced((prev) => !prev)}
              onEditStep={(targetStep) => {
                setShowAdvanced(false)
                setStep(targetStep)
              }}
              onSubmit={handleSubmit}
            />
          )}
        </div>

        {step === 3 && showAdvanced && (
          <div className="w-full">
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
    </section>
  )
}
