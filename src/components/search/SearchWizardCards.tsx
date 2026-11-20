import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Home,
  KeyRound,
  LandPlot,
  Tag,
} from 'lucide-react'
import type { PropertyPurpose, PropertyType } from '../../types/property'
import type { CatalogSearchOptions } from '../../utils/filterProperties'

interface SearchWizardCardsProps {
  step: 1 | 2
  selectedPurpose: PropertyPurpose | ''
  purposeCounts: CatalogSearchOptions['purposeCounts']
  typeCounts: CatalogSearchOptions['typeCounts']
  onSelectPurpose: (purpose: PropertyPurpose) => void
  onSelectType: (type: PropertyType) => void
  onViewAllForPurpose: () => void
  onBackToPurpose: () => void
}

function formatPropertyCount(count: number): string {
  return `${count} ${count === 1 ? 'imóvel' : 'imóveis'}`
}

const PURPOSE_CARDS: Array<{
  value: PropertyPurpose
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
]

const TYPE_CARDS: Array<{
  value: PropertyType
  label: string
  Icon: typeof Home
}> = [
  { value: 'Casa', label: 'Casas', Icon: Home },
  { value: 'Apartamento', label: 'Apartamentos', Icon: Building2 },
  { value: 'Terreno', label: 'Terrenos', Icon: LandPlot },
]

export function SearchWizardCards({
  step,
  selectedPurpose,
  purposeCounts,
  typeCounts,
  onSelectPurpose,
  onSelectType,
  onViewAllForPurpose,
  onBackToPurpose,
}: SearchWizardCardsProps) {
  if (step === 1) {
    return (
      <div className="p-2 sm:p-3">
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <span className="text-[11px] font-bold tracking-[0.16em] text-[#7C4A06] uppercase">
            Passo 1 de 3 · O que você procura?
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {PURPOSE_CARDS.map(({ value, label, subtitle, Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => onSelectPurpose(value)}
              className="group flex cursor-pointer items-center gap-4 rounded-2xl border border-[#1F1810]/10 bg-[#FAF7F1]/70 p-4 text-left transition-all duration-200 hover:border-[#7C4A06]/50 hover:bg-white hover:shadow-md"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F1EBE0] text-[#7C4A06] transition-colors group-hover:bg-[#7C4A06] group-hover:text-white">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold text-[#1F1810]">
                  {label}
                </span>
                <span className="mt-0.5 block text-xs text-[#1F1810]/65">
                  {subtitle}
                </span>
                <span className="mt-1.5 inline-block text-xs font-semibold text-[#7C4A06]">
                  {formatPropertyCount(purposeCounts[value])}
                </span>
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-[#1F1810]/35 transition-transform group-hover:translate-x-0.5 group-hover:text-[#7C4A06]"
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="p-2 sm:p-3">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToPurpose}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#1F1810]/70 transition-colors hover:bg-[#FAF7F1] hover:text-[#1F1810]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Voltar
          </button>
          <span className="text-[11px] font-bold tracking-[0.16em] text-[#7C4A06] uppercase">
            Passo 2 de 3 ·{' '}
            {selectedPurpose === 'Aluguel' ? 'Alugar' : 'Comprar'} · Tipo de
            imóvel
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {TYPE_CARDS.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => onSelectType(value)}
            className="group flex cursor-pointer flex-col items-start gap-3 rounded-2xl border border-[#1F1810]/10 bg-white p-4 text-left transition-all duration-200 hover:border-[#7C4A06]/50 hover:bg-[#FAF7F1]/70 hover:shadow-md"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1EBE0] text-[#7C4A06] transition-colors group-hover:bg-[#7C4A06] group-hover:text-white">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-base font-semibold text-[#1F1810]">
                {label}
              </span>
              <span className="mt-0.5 block text-xs text-[#1F1810]/60">
                {formatPropertyCount(typeCounts[value])}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex justify-end px-1">
        <button
          type="button"
          onClick={onViewAllForPurpose}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#7C4A06] transition-colors hover:text-[#5E3804]"
        >
          Ver todos
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
