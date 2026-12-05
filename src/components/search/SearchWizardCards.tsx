import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Home,
  KeyRound,
  LandPlot,
  LayoutGrid,
  Tag,
} from 'lucide-react'
import type { PropertyPurpose, PropertyType } from '../../types/property'
import {
  PROPERTY_TYPE_PLURAL_LABELS,
  type CatalogSearchOptions,
} from '../../utils/filterProperties'

interface SearchWizardCardsProps {
  step: 1 | 2
  selectedPurpose: PropertyPurpose | ''
  selectedTypes: PropertyType[]
  purposeCounts: CatalogSearchOptions['purposeCounts']
  typeCounts: CatalogSearchOptions['typeCounts']
  onSelectPurpose: (purpose: PropertyPurpose | '') => void
  onToggleType: (type: PropertyType) => void
  onContinueTypes: () => void
  onBackToPurpose: () => void
}

function formatPropertyCount(count: number): string {
  return `${count} ${count === 1 ? 'imóvel' : 'imóveis'}`
}

const PURPOSE_CARDS: Array<{
  value: PropertyPurpose | ''
  label: string
  subtitle: string
  Icon: typeof Tag
}> = [
  {
    value: 'Venda',
    label: 'Comprar',
    subtitle: 'Imóveis à venda para morar ou investir',
    Icon: Tag,
  },
  {
    value: 'Aluguel',
    label: 'Alugar',
    subtitle: 'Opções selecionadas para locação',
    Icon: KeyRound,
  },
  {
    value: '',
    label: 'Todos',
    subtitle: 'Todo o catálogo de compra e locação',
    Icon: LayoutGrid,
  },
]

const TYPE_CARDS: Array<{
  value: PropertyType
  label: string
  Icon: typeof Home
}> = [
  { value: 'Casa', label: PROPERTY_TYPE_PLURAL_LABELS.Casa, Icon: Home },
  {
    value: 'Apartamento',
    label: PROPERTY_TYPE_PLURAL_LABELS.Apartamento,
    Icon: Building2,
  },
  {
    value: 'Terreno',
    label: PROPERTY_TYPE_PLURAL_LABELS.Terreno,
    Icon: LandPlot,
  },
]

export function SearchWizardCards({
  step,
  selectedPurpose,
  selectedTypes,
  purposeCounts,
  typeCounts,
  onSelectPurpose,
  onToggleType,
  onContinueTypes,
  onBackToPurpose,
}: SearchWizardCardsProps) {
  const totalCount = purposeCounts.Venda + purposeCounts.Aluguel

  if (step === 1) {
    return (
      <div className="p-2 sm:p-3">
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-bold tracking-[0.16em] text-[#E95D13] uppercase">
            Passo 1 de 3 · O que você procura?
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {PURPOSE_CARDS.map(({ value, label, subtitle, Icon }) => {
            const count = value ? purposeCounts[value] : totalCount
            return (
              <button
                key={label}
                type="button"
                onClick={() => onSelectPurpose(value)}
                className="group flex cursor-pointer items-center gap-4 rounded-2xl border border-[#1E1E40]/10 bg-[#F6F2EA]/70 p-4 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#E95D13]/50 hover:bg-white hover:shadow-md active:scale-[0.98]"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E95D13]/12 text-[#E95D13] transition-colors group-hover:bg-[#E95D13] group-hover:text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold text-[#1E1E40]">
                    {label}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#1E1E40]/65">
                    {subtitle}
                  </span>
                  <span className="mt-1.5 inline-block text-xs font-semibold text-[#E95D13]">
                    {formatPropertyCount(count)}
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-[#1E1E40]/35 transition-transform group-hover:translate-x-0.5 group-hover:text-[#E95D13]"
                  aria-hidden="true"
                />
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  const purposeTitle =
    selectedPurpose === 'Aluguel'
      ? 'Alugar'
      : selectedPurpose === 'Venda'
        ? 'Comprar'
        : 'Comprar ou Alugar'
  const step2TotalCount = selectedPurpose
    ? purposeCounts[selectedPurpose]
    : totalCount
  const hasSelectedTypes = selectedTypes.length > 0
  const selectedTypesCount = hasSelectedTypes
    ? selectedTypes.reduce((sum, type) => sum + (typeCounts[type] ?? 0), 0)
    : step2TotalCount

  return (
    <div className="p-2 sm:p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToPurpose}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#1E1E40]/70 transition-colors hover:bg-[#F6F2EA] hover:text-[#1E1E40]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Voltar
          </button>
          <span className="text-[11px] font-bold tracking-[0.16em] text-[#E95D13] uppercase">
            Passo 2 de 3 · {purposeTitle} · Tipo de imóvel
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {TYPE_CARDS.map(({ value, label, Icon }) => {
          const count = typeCounts[value]
          const isSelected = selectedTypes.includes(value)
          return (
            <button
              key={label}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onToggleType(value)}
              className={`group relative flex cursor-pointer flex-col items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] sm:p-4 ${
                isSelected
                  ? 'border-[#E95D13] bg-[#F6F2EA] ring-1 ring-[#E95D13] shadow-sm'
                  : 'border-[#1E1E40]/10 bg-white hover:border-[#E95D13]/50 hover:bg-[#F6F2EA]/70 hover:shadow-md'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                    isSelected
                      ? 'bg-[#E95D13] text-white'
                      : 'bg-[#E95D13]/12 text-[#E95D13] group-hover:bg-[#E95D13] group-hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {isSelected && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E95D13] text-white">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                )}
              </div>
              <span>
                <span className="block text-[15px] font-semibold text-[#1E1E40] sm:text-base">
                  {label}
                </span>
                <span className="mt-0.5 block text-xs text-[#1E1E40]/60">
                  {formatPropertyCount(count)}
                </span>
              </span>
            </button>
          )
        })}

        <button
          type="button"
          onClick={onContinueTypes}
          className={`group flex cursor-pointer flex-col items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] sm:p-4 ${
            hasSelectedTypes
              ? 'border-[#E95D13] bg-[#E95D13] text-white shadow-md hover:bg-[#E95D13]/90'
              : 'border-[#1E1E40]/10 bg-white hover:border-[#E95D13]/50 hover:bg-[#F6F2EA]/70 hover:shadow-md'
          }`}
        >
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
              hasSelectedTypes
                ? 'bg-white/15 text-white'
                : 'bg-[#E95D13]/12 text-[#E95D13] group-hover:bg-[#E95D13] group-hover:text-white'
            }`}
          >
            {hasSelectedTypes ? (
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <span>
            <span
              className={`block text-[15px] font-semibold sm:text-base ${
                hasSelectedTypes ? 'text-white' : 'text-[#1E1E40]'
              }`}
            >
              {hasSelectedTypes ? 'Avançar' : 'Todos'}
            </span>
            <span
              className={`mt-0.5 block text-xs ${
                hasSelectedTypes ? 'text-white/80' : 'text-[#1E1E40]/60'
              }`}
            >
              {formatPropertyCount(selectedTypesCount)}
            </span>
          </span>
        </button>
      </div>
    </div>
  )
}
