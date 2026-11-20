# Search Wizard & Advanced Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the horizontal search bar in `HeroSearch` with a 3-step search wizard (Purpose cards → Property Type cards + "Ver todos" → City, optional Neighborhood, Price range + inline expandable "Mais filtros" panel) powered strictly by active properties from Supabase/catalog.

**Architecture:** Extend `SearchCriteria` and `filterProperties.ts` with pure filtering and catalog-derived option extraction (`getCatalogSearchOptions`). Split the Hero search UI into three cohesive components (`SearchWizardCards`, `SearchFilterBar`, `SearchAdvancedPanel`) orchestrated by `HeroSearch` and wired to `visibleProperties` in `App.tsx`.

**Tech Stack:** React 19, TypeScript 7, Tailwind CSS v4, Lucide React icons, Vitest + Testing Library (`jsdom`).

**Spec:** [2026-11-20-search-wizard-filters-design.md](file:///c:/Users/lucas/Documents/DEV/kelwim-imoveis/docs/superpowers/specs/2026-11-20-search-wizard-filters-design.md)

## Global Constraints

- Todos os contadores nos cards e todas as opções dinâmicas de filtro (cidades, bairros, mobília) devem ser derivados exclusivamente dos imóveis ativos (`!isHidden`) fornecidos via `properties` (carregados do Supabase ou fallback).
- Paleta visual do projeto: fundo `#FAF7F1`, texto `#1F1810`, destaque `#7C4A06` (`#5E3804` hover), cards brancos com borda sutil `#1F1810/10` e ícone circular suave.
- Modo `compact` (página `/imovel/:code`) deve pular as etapas de cards (1 e 2) e abrir diretamente na Etapa 3.
- Preservar alterações não relacionadas já existentes no working tree: fazer `git add` apenas dos arquivos modificados/criados em cada tarefa.
- Verificação final deve passar `npx vitest run`, `npm run lint` e `npm run build`.

---

### Task 1: Expand `SearchCriteria`, Filtering Logic, and Catalog Option Extraction

**Files:**
- Modify: `src/types/property.ts:30-37`
- Modify: `src/utils/filterProperties.ts:1-49`
- Test: `src/utils/filterProperties.test.ts`

**Interfaces:**
- Consumes: `Property`, `PropertyPurpose`, `PropertyType` from `src/types/property.ts`
- Produces:
  - Updated `SearchCriteria` in `src/types/property.ts`:
    `purpose`, `type`, `city`, `neighborhood`, `locationQuery`, `minBedrooms`, `minSuites`, `minBathrooms`, `minParkingSpaces`, `minAreaM2`, `maxAreaM2`, `minPrice`, `maxPrice`, `furnishedStatus`, `code`
  - `filterProperties(properties: Property[], criteria: SearchCriteria): Property[]`
  - `CatalogSearchOptions` interface & `getCatalogSearchOptions(properties: Property[], purpose?: PropertyPurpose | '', type?: PropertyType | '', city?: string): CatalogSearchOptions`
  - `countActiveAdvancedFilters(criteria: SearchCriteria): number`
  - `hasAnySearchCriteria(criteria: SearchCriteria): boolean`

- [ ] **Step 1: Write the failing tests in `src/utils/filterProperties.test.ts`**

Add tests covering all new `SearchCriteria` filters and `getCatalogSearchOptions` / `countActiveAdvancedFilters` / `hasAnySearchCriteria` to `src/utils/filterProperties.test.ts`:

```ts
import { describe, expect, it } from 'vitest'
import type { Property } from '../types/property'
import {
  countActiveAdvancedFilters,
  filterProperties,
  getCatalogSearchOptions,
  hasAnySearchCriteria,
} from './filterProperties'

const sampleProperties: Property[] = [
  {
    id: '1',
    code: 'KL-101',
    title: 'Casa para venda',
    type: 'Casa',
    purpose: 'Venda',
    neighborhood: 'Centro',
    city: 'Balneário Camboriú',
    state: 'SC',
    areaM2: 150,
    suites: 1,
    bedrooms: 2,
    bathrooms: 1,
    parkingSpaces: 1,
    furnishedStatus: 'Mobília parcial',
    price: 350000,
    images: ['https://example.com/1.jpg'],
  },
  {
    id: '2',
    code: 'KL-102',
    title: 'Apartamento frente mar',
    type: 'Apartamento',
    purpose: 'Aluguel',
    neighborhood: 'Praia Brava',
    city: 'Itajaí',
    state: 'SC',
    areaM2: 95,
    suites: 1,
    bedrooms: 3,
    bathrooms: 2,
    parkingSpaces: 2,
    furnishedStatus: 'Mobiliado',
    price: 4500,
    images: ['https://example.com/2.jpg'],
  },
  {
    id: '3',
    code: 'KL-103',
    title: 'Cobertura duplex',
    type: 'Cobertura',
    purpose: 'Venda',
    neighborhood: 'Barra Sul',
    city: 'Balneário Camboriú',
    state: 'SC',
    areaM2: 240,
    suites: 3,
    bedrooms: 4,
    bathrooms: 3,
    parkingSpaces: 3,
    furnishedStatus: 'Sem mobília',
    price: 1850000,
    images: ['https://example.com/3.jpg'],
  },
]

describe('filterProperties', () => {
  it('returns all properties when criteria is empty', () => {
    expect(filterProperties(sampleProperties, {})).toHaveLength(3)
  })

  it('filters by purpose (Venda or Aluguel)', () => {
    const result = filterProperties(sampleProperties, { purpose: 'Aluguel' })
    expect(result).toHaveLength(1)
    expect(result[0].code).toBe('KL-102')
  })

  it('filters by property type', () => {
    const result = filterProperties(sampleProperties, { type: 'Casa' })
    expect(result).toHaveLength(1)
    expect(result[0].code).toBe('KL-101')
  })

  it('filters by city or neighborhood case-insensitively', () => {
    expect(
      filterProperties(sampleProperties, { locationQuery: 'praia brava' }),
    ).toHaveLength(1)
    expect(
      filterProperties(sampleProperties, { locationQuery: 'balneário' }),
    ).toHaveLength(2)
  })

  it('filters by structured city and optional neighborhood', () => {
    expect(
      filterProperties(sampleProperties, { city: 'balneário camboriú' }),
    ).toHaveLength(2)
    const exact = filterProperties(sampleProperties, {
      city: 'Balneário Camboriú',
      neighborhood: 'barra sul',
    })
    expect(exact).toHaveLength(1)
    expect(exact[0].code).toBe('KL-103')
  })

  it('filters by minBedrooms, minSuites, minBathrooms, minParkingSpaces, area range, price range, and furnishedStatus', () => {
    const byRoomsAndArea = filterProperties(sampleProperties, {
      purpose: 'Venda',
      minBedrooms: 3,
      minSuites: 2,
      minBathrooms: 3,
      minParkingSpaces: 3,
      minAreaM2: 200,
      maxAreaM2: 300,
      minPrice: 1000000,
      maxPrice: 2000000,
      furnishedStatus: 'Sem mobília',
    })
    expect(byRoomsAndArea).toHaveLength(1)
    expect(byRoomsAndArea[0].code).toBe('KL-103')
  })

  it('filters by property code case-insensitively and ignores other filters when code is set', () => {
    const result = filterProperties(sampleProperties, {
      purpose: 'Aluguel',
      code: '  kl-101 ',
    })
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('1')
  })
})

describe('getCatalogSearchOptions', () => {
  it('computes counts, sorted cities, city-scoped neighborhoods, and furnished statuses from properties', () => {
    const options = getCatalogSearchOptions(
      sampleProperties,
      'Venda',
      '',
      'Balneário Camboriú',
    )

    expect(options.purposeCounts).toEqual({ Venda: 2, Aluguel: 1 })
    expect(options.typeCounts).toEqual({
      Casa: 1,
      Apartamento: 0,
      Cobertura: 1,
      Terreno: 0,
    })
    expect(options.cities).toEqual(['Balneário Camboriú'])
    expect(options.neighborhoods).toEqual(['Barra Sul', 'Centro'])
    expect(options.furnishedStatuses).toEqual([
      'Mobília parcial',
      'Mobiliado',
      'Sem mobília',
    ])
  })

  it('falls back to all catalog cities when selected purpose/type has no matches', () => {
    const options = getCatalogSearchOptions(
      sampleProperties,
      'Aluguel',
      'Terreno',
      '',
    )
    expect(options.cities).toEqual(['Balneário Camboriú', 'Itajaí'])
    expect(options.neighborhoods).toEqual(['Barra Sul', 'Centro', 'Praia Brava'])
  })
})

describe('criteria helpers', () => {
  it('counts active advanced filters and detects active criteria', () => {
    expect(countActiveAdvancedFilters({})).toBe(0)
    expect(hasAnySearchCriteria({})).toBe(false)

    const advanced = {
      purpose: 'Venda' as const,
      minBedrooms: 2,
      minParkingSpaces: 1,
      minAreaM2: 80,
      code: 'KL-101',
    }
    expect(countActiveAdvancedFilters(advanced)).toBe(4)
    expect(hasAnySearchCriteria(advanced)).toBe(true)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/filterProperties.test.ts`
Expected: FAIL because `getCatalogSearchOptions`, `countActiveAdvancedFilters`, `hasAnySearchCriteria`, and new `SearchCriteria` fields do not exist yet.

- [ ] **Step 3: Update `src/types/property.ts` and `src/utils/filterProperties.ts`**

Update `SearchCriteria` in `src/types/property.ts`:

```ts
export interface SearchCriteria {
  purpose?: PropertyPurpose | ''
  type?: PropertyType | ''
  city?: string
  neighborhood?: string
  locationQuery?: string
  minBedrooms?: number
  minSuites?: number
  minBathrooms?: number
  minParkingSpaces?: number
  minAreaM2?: number
  maxAreaM2?: number
  minPrice?: number
  maxPrice?: number
  furnishedStatus?: string
  code?: string
}
```

Implement `src/utils/filterProperties.ts`:

```ts
import type {
  Property,
  PropertyPurpose,
  PropertyType,
  SearchCriteria,
} from '../types/property'

export interface CatalogSearchOptions {
  purposeCounts: Record<PropertyPurpose, number>
  typeCounts: Record<PropertyType, number>
  cities: string[]
  neighborhoods: string[]
  furnishedStatuses: string[]
}

function uniqueSorted(values: Iterable<string>): string[] {
  const cleaned = new Set<string>()
  for (const raw of values) {
    const trimmed = raw.trim()
    if (trimmed) cleaned.add(trimmed)
  }
  return Array.from(cleaned).sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/**
 * Filters properties by code (when provided) or by search criteria.
 */
export function filterProperties(
  properties: Property[],
  criteria: SearchCriteria,
): Property[] {
  const normalizedCode = criteria.code?.trim().toLowerCase()
  if (normalizedCode) {
    return properties.filter(
      (property) => property.code.toLowerCase() === normalizedCode,
    )
  }

  const normalizedCity = criteria.city?.trim().toLowerCase()
  const normalizedNeighborhood = criteria.neighborhood?.trim().toLowerCase()
  const normalizedLocation = criteria.locationQuery?.trim().toLowerCase()
  const normalizedFurnished = criteria.furnishedStatus?.trim().toLowerCase()

  return properties.filter((property) => {
    if (criteria.purpose && property.purpose !== criteria.purpose) {
      return false
    }
    if (criteria.type && property.type !== criteria.type) {
      return false
    }
    if (
      normalizedCity &&
      property.city.trim().toLowerCase() !== normalizedCity
    ) {
      return false
    }
    if (
      normalizedNeighborhood &&
      property.neighborhood.trim().toLowerCase() !== normalizedNeighborhood
    ) {
      return false
    }
    if (normalizedLocation) {
      const locationText =
        `${property.neighborhood} ${property.city} ${property.state}`.toLowerCase()
      if (!locationText.includes(normalizedLocation)) {
        return false
      }
    }
    if (
      criteria.minBedrooms !== undefined &&
      criteria.minBedrooms > 0 &&
      property.bedrooms < criteria.minBedrooms
    ) {
      return false
    }
    if (
      criteria.minSuites !== undefined &&
      criteria.minSuites > 0 &&
      (property.suites ?? 0) < criteria.minSuites
    ) {
      return false
    }
    if (
      criteria.minBathrooms !== undefined &&
      criteria.minBathrooms > 0 &&
      property.bathrooms < criteria.minBathrooms
    ) {
      return false
    }
    if (
      criteria.minParkingSpaces !== undefined &&
      criteria.minParkingSpaces > 0 &&
      property.parkingSpaces < criteria.minParkingSpaces
    ) {
      return false
    }
    if (
      criteria.minAreaM2 !== undefined &&
      criteria.minAreaM2 > 0 &&
      property.areaM2 < criteria.minAreaM2
    ) {
      return false
    }
    if (
      criteria.maxAreaM2 !== undefined &&
      criteria.maxAreaM2 > 0 &&
      property.areaM2 > criteria.maxAreaM2
    ) {
      return false
    }
    if (
      criteria.minPrice !== undefined &&
      criteria.minPrice > 0 &&
      property.price < criteria.minPrice
    ) {
      return false
    }
    if (
      criteria.maxPrice !== undefined &&
      criteria.maxPrice > 0 &&
      property.price > criteria.maxPrice
    ) {
      return false
    }
    if (
      normalizedFurnished &&
      (property.furnishedStatus?.trim().toLowerCase() ?? '') !==
        normalizedFurnished
    ) {
      return false
    }
    return true
  })
}

/**
 * Derives dynamic counts and filter options strictly from catalog properties.
 */
export function getCatalogSearchOptions(
  properties: Property[],
  purpose?: PropertyPurpose | '',
  type?: PropertyType | '',
  city?: string,
): CatalogSearchOptions {
  const purposeCounts: Record<PropertyPurpose, number> = {
    Venda: 0,
    Aluguel: 0,
  }
  const typeCounts: Record<PropertyType, number> = {
    Casa: 0,
    Apartamento: 0,
    Cobertura: 0,
    Terreno: 0,
  }

  for (const property of properties) {
    purposeCounts[property.purpose] += 1
    if (!purpose || property.purpose === purpose) {
      typeCounts[property.type] += 1
    }
  }

  const scoped = properties.filter((property) => {
    if (purpose && property.purpose !== purpose) return false
    if (type && property.type !== type) return false
    return true
  })
  const locationPool = scoped.length > 0 ? scoped : properties

  const cities = uniqueSorted(locationPool.map((property) => property.city))
  const normalizedCity = city?.trim().toLowerCase()
  const neighborhoodPool = normalizedCity
    ? locationPool.filter(
        (property) => property.city.trim().toLowerCase() === normalizedCity,
      )
    : locationPool

  const neighborhoods = uniqueSorted(
    neighborhoodPool.map((property) => property.neighborhood),
  )
  const furnishedStatuses = uniqueSorted(
    properties.map((property) => property.furnishedStatus ?? ''),
  )

  return {
    purposeCounts,
    typeCounts,
    cities,
    neighborhoods,
    furnishedStatuses,
  }
}

export function countActiveAdvancedFilters(criteria: SearchCriteria): number {
  let count = 0
  if (criteria.minBedrooms && criteria.minBedrooms > 0) count += 1
  if (criteria.minSuites && criteria.minSuites > 0) count += 1
  if (criteria.minBathrooms && criteria.minBathrooms > 0) count += 1
  if (criteria.minParkingSpaces && criteria.minParkingSpaces > 0) count += 1
  if (
    (criteria.minAreaM2 && criteria.minAreaM2 > 0) ||
    (criteria.maxAreaM2 && criteria.maxAreaM2 > 0)
  ) {
    count += 1
  }
  if (criteria.furnishedStatus?.trim()) count += 1
  if (criteria.code?.trim()) count += 1
  return count
}

export function hasAnySearchCriteria(criteria: SearchCriteria): boolean {
  return Boolean(
    criteria.purpose ||
      criteria.type ||
      criteria.city?.trim() ||
      criteria.neighborhood?.trim() ||
      criteria.locationQuery?.trim() ||
      (criteria.minPrice && criteria.minPrice > 0) ||
      (criteria.maxPrice && criteria.maxPrice > 0) ||
      countActiveAdvancedFilters(criteria) > 0,
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/utils/filterProperties.test.ts`
Expected: PASS (all 9 tests in `src/utils/filterProperties.test.ts` pass).

- [ ] **Step 5: Commit**

```bash
git add -- src/types/property.ts src/utils/filterProperties.ts src/utils/filterProperties.test.ts
git commit -m "feat: expand search criteria and catalog-derived filter options" -- src/types/property.ts src/utils/filterProperties.ts src/utils/filterProperties.test.ts
```

---

### Task 2: Create `SearchWizardCards` (Steps 1 & 2)

**Files:**
- Create: `src/components/search/SearchWizardCards.tsx`
- Test: `src/components/search/SearchWizardCards.test.tsx`

**Interfaces:**
- Consumes: `PropertyPurpose`, `PropertyType` from `src/types/property.ts`; `CatalogSearchOptions` from `src/utils/filterProperties.ts`
- Produces:
  - `SearchWizardCards(props: { step: 1 | 2; selectedPurpose: PropertyPurpose | ''; purposeCounts: CatalogSearchOptions['purposeCounts']; typeCounts: CatalogSearchOptions['typeCounts']; onSelectPurpose: (purpose: PropertyPurpose) => void; onSelectType: (type: PropertyType) => void; onViewAllForPurpose: () => void; onBackToPurpose: () => void })`

- [ ] **Step 1: Write the failing test in `src/components/search/SearchWizardCards.test.tsx`**

```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SearchWizardCards } from './SearchWizardCards'

describe('SearchWizardCards', () => {
  const defaultProps = {
    selectedPurpose: '' as const,
    purposeCounts: { Venda: 7, Aluguel: 2 },
    typeCounts: { Casa: 3, Apartamento: 4, Cobertura: 1, Terreno: 1 },
    onSelectPurpose: vi.fn(),
    onSelectType: vi.fn(),
    onViewAllForPurpose: vi.fn(),
    onBackToPurpose: vi.fn(),
  }

  it('renders step 1 with Comprar and Alugar cards and dynamic counts', () => {
    const onSelectPurpose = vi.fn()
    render(
      <SearchWizardCards
        {...defaultProps}
        step={1}
        onSelectPurpose={onSelectPurpose}
      />,
    )

    expect(screen.getByText('7 imóveis')).toBeInTheDocument()
    expect(screen.getByText('2 imóveis')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Comprar/i }))
    expect(onSelectPurpose).toHaveBeenCalledWith('Venda')

    fireEvent.click(screen.getByRole('button', { name: /Alugar/i }))
    expect(onSelectPurpose).toHaveBeenCalledWith('Aluguel')
  })

  it('renders step 2 with Casa, Apartamento, Terreno cards and right-aligned Ver todos button', () => {
    const onSelectType = vi.fn()
    const onViewAllForPurpose = vi.fn()
    const onBackToPurpose = vi.fn()

    render(
      <SearchWizardCards
        {...defaultProps}
        step={2}
        selectedPurpose="Venda"
        onSelectType={onSelectType}
        onViewAllForPurpose={onViewAllForPurpose}
        onBackToPurpose={onBackToPurpose}
      />,
    )

    expect(screen.getByText('3 imóveis')).toBeInTheDocument()
    expect(screen.getByText('4 imóveis')).toBeInTheDocument()
    expect(screen.getByText('1 imóvel')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Casas/i }))
    expect(onSelectType).toHaveBeenCalledWith('Casa')

    fireEvent.click(screen.getByRole('button', { name: /Ver todos/i }))
    expect(onViewAllForPurpose).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }))
    expect(onBackToPurpose).toHaveBeenCalledTimes(1)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/search/SearchWizardCards.test.tsx`
Expected: FAIL because `SearchWizardCards.tsx` does not exist yet.

- [ ] **Step 3: Implement `src/components/search/SearchWizardCards.tsx`**

```tsx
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/search/SearchWizardCards.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- src/components/search/SearchWizardCards.tsx src/components/search/SearchWizardCards.test.tsx
git commit -m "feat: add SearchWizardCards for purpose and property type steps" -- src/components/search/SearchWizardCards.tsx src/components/search/SearchWizardCards.test.tsx
```

---

### Task 3: Create `SearchFilterBar` & `SearchAdvancedPanel` (Step 3 + "Mais filtros")

**Files:**
- Create: `src/components/search/SearchFilterBar.tsx`
- Create: `src/components/search/SearchAdvancedPanel.tsx`
- Test: `src/components/search/SearchFilterBar.test.tsx`

**Interfaces:**
- Consumes: `PropertyPurpose`, `PropertyType`, `SearchCriteria` from `src/types/property.ts`; `CatalogSearchOptions` from `src/utils/filterProperties.ts`
- Produces:
  - `SearchFilterBar(props: { criteria: SearchCriteria; options: CatalogSearchOptions; compact: boolean; showAdvanced: boolean; activeAdvancedCount: number; onChangeCriteria: (patch: Partial<SearchCriteria>) => void; onToggleAdvanced: () => void; onEditStep: (step: 1 | 2) => void; onSubmit: (event: FormEvent) => void })`
  - `SearchAdvancedPanel(props: { criteria: SearchCriteria; furnishedStatuses: string[]; previewCount: number; onChangeCriteria: (patch: Partial<SearchCriteria>) => void; onClearAdvanced: () => void; onApply: () => void })`

- [ ] **Step 1: Write the failing test in `src/components/search/SearchFilterBar.test.tsx`**

```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SearchAdvancedPanel } from './SearchAdvancedPanel'
import { SearchFilterBar } from './SearchFilterBar'

const mockOptions = {
  purposeCounts: { Venda: 4, Aluguel: 2 },
  typeCounts: { Casa: 2, Apartamento: 2, Cobertura: 1, Terreno: 1 },
  cities: ['Balneário Camboriú', 'Itapema'],
  neighborhoods: ['Barra Sul', 'Centro'],
  furnishedStatuses: ['Mobiliado', 'Sem mobília'],
}

describe('SearchFilterBar', () => {
  it('renders city, optional neighborhood, min/max price, Mais filtros badge, and submits', () => {
    const onChangeCriteria = vi.fn()
    const onToggleAdvanced = vi.fn()
    const onSubmit = vi.fn((e) => e.preventDefault())

    render(
      <SearchFilterBar
        criteria={{ purpose: 'Venda', type: 'Casa' }}
        options={mockOptions}
        compact={false}
        showAdvanced={false}
        activeAdvancedCount={2}
        onChangeCriteria={onChangeCriteria}
        onToggleAdvanced={onToggleAdvanced}
        onEditStep={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.change(screen.getByLabelText('Cidade'), {
      target: { value: 'Balneário Camboriú' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({
      city: 'Balneário Camboriú',
      neighborhood: '',
    })

    fireEvent.change(screen.getByLabelText('Bairro (opcional)'), {
      target: { value: 'Centro' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({ neighborhood: 'Centro' })

    fireEvent.change(screen.getByLabelText('Preço máximo'), {
      target: { value: '1000000' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({ maxPrice: 1000000 })

    const moreFiltersBtn = screen.getByRole('button', {
      name: /Mais filtros/i,
    })
    expect(moreFiltersBtn).toHaveTextContent('2')
    fireEvent.click(moreFiltersBtn)
    expect(onToggleAdvanced).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})

describe('SearchAdvancedPanel', () => {
  it('allows selecting bedrooms, parking spaces, area, furnished status, code, and clearing/applying', () => {
    const onChangeCriteria = vi.fn()
    const onClearAdvanced = vi.fn()
    const onApply = vi.fn()

    render(
      <SearchAdvancedPanel
        criteria={{ purpose: 'Venda', type: 'Casa' }}
        furnishedStatuses={mockOptions.furnishedStatuses}
        previewCount={3}
        onChangeCriteria={onChangeCriteria}
        onClearAdvanced={onClearAdvanced}
        onApply={onApply}
      />,
    )

    expect(screen.getByText('3 imóveis encontrados')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cobertura' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ type: 'Cobertura' })

    fireEvent.click(screen.getByRole('button', { name: '3+ quartos' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ minBedrooms: 3 })

    fireEvent.click(screen.getByRole('button', { name: '2+ vagas' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({ minParkingSpaces: 2 })

    fireEvent.click(screen.getByRole('button', { name: 'Mobiliado' }))
    expect(onChangeCriteria).toHaveBeenCalledWith({
      furnishedStatus: 'Mobiliado',
    })

    fireEvent.change(screen.getByLabelText('Código do imóvel'), {
      target: { value: 'KL-101' },
    })
    expect(onChangeCriteria).toHaveBeenCalledWith({ code: 'KL-101' })

    fireEvent.click(
      screen.getByRole('button', { name: 'Limpar mais filtros' }),
    )
    expect(onClearAdvanced).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }))
    expect(onApply).toHaveBeenCalledTimes(1)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/search/SearchFilterBar.test.tsx`
Expected: FAIL because `SearchFilterBar.tsx` and `SearchAdvancedPanel.tsx` do not exist yet.

- [ ] **Step 3: Implement `src/components/search/SearchFilterBar.tsx` and `src/components/search/SearchAdvancedPanel.tsx`**

Create `src/components/search/SearchFilterBar.tsx`:

```tsx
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

function parseOptionalNumber(raw: string): number | undefined {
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
```

Create `src/components/search/SearchAdvancedPanel.tsx`:

```tsx
import type { PropertyType, SearchCriteria } from '../../types/property'

interface SearchAdvancedPanelProps {
  criteria: SearchCriteria
  furnishedStatuses: string[]
  previewCount: number
  onChangeCriteria: (patch: Partial<SearchCriteria>) => void
  onClearAdvanced: () => void
  onApply: () => void
}

const PROPERTY_TYPE_OPTIONS: Array<{ label: string; value: PropertyType | '' }> =
  [
    { label: 'Todos', value: '' },
    { label: 'Casa', value: 'Casa' },
    { label: 'Apartamento', value: 'Apartamento' },
    { label: 'Cobertura', value: 'Cobertura' },
    { label: 'Terreno', value: 'Terreno' },
  ]

const COUNT_CHOICES = [0, 1, 2, 3, 4] as const

function parseOptionalNumber(raw: string): number | undefined {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return undefined
  const parsed = Number(digits)
  return parsed > 0 ? parsed : undefined
}

function renderChipGroup(
  title: string,
  values: readonly number[],
  unitSingular: string,
  selected: number | undefined,
  onSelect: (value: number | undefined) => void,
) {
  return (
    <div>
      <span className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase">
        {title}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {values.map((val) => {
          const isSelected =
            val === 0 ? !selected || selected === 0 : selected === val
          const label = val === 0 ? 'Qualquer' : `${val}+`
          const ariaLabel =
            val === 0
              ? `${title}: Qualquer`
              : `${val}+ ${unitSingular}`
          return (
            <button
              key={val}
              type="button"
              aria-label={ariaLabel}
              onClick={() => onSelect(val === 0 ? undefined : val)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                isSelected
                  ? 'bg-[#7C4A06] text-white'
                  : 'bg-[#FAF7F1] text-[#1F1810] ring-1 ring-[#1F1810]/10 hover:bg-[#F1EBE0]'
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function SearchAdvancedPanel({
  criteria,
  furnishedStatuses,
  previewCount,
  onChangeCriteria,
  onClearAdvanced,
  onApply,
}: SearchAdvancedPanelProps) {
  return (
    <div className="mt-3 rounded-2xl border border-[#1F1810]/10 bg-white p-4 text-[#1F1810] shadow-xl">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div>
          <span className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase">
            Tipo de imóvel
          </span>
          <div className="flex flex-wrap gap-1.5">
            {PROPERTY_TYPE_OPTIONS.map((opt) => {
              const isSelected = (criteria.type ?? '') === opt.value
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onChangeCriteria({ type: opt.value })}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#7C4A06] text-white'
                      : 'bg-[#FAF7F1] text-[#1F1810] ring-1 ring-[#1F1810]/10 hover:bg-[#F1EBE0]'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        {renderChipGroup(
          'Quartos',
          COUNT_CHOICES,
          'quartos',
          criteria.minBedrooms,
          (val) => onChangeCriteria({ minBedrooms: val }),
        )}

        {renderChipGroup(
          'Vagas de garagem',
          [0, 1, 2, 3],
          'vagas',
          criteria.minParkingSpaces,
          (val) => onChangeCriteria({ minParkingSpaces: val }),
        )}

        {renderChipGroup(
          'Suítes',
          [0, 1, 2, 3],
          'suítes',
          criteria.minSuites,
          (val) => onChangeCriteria({ minSuites: val }),
        )}

        {renderChipGroup(
          'Banheiros',
          [0, 1, 2, 3],
          'banheiros',
          criteria.minBathrooms,
          (val) => onChangeCriteria({ minBathrooms: val }),
        )}

        <div>
          <span className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase">
            Área (m²)
          </span>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              inputMode="numeric"
              aria-label="Área mínima (m²)"
              placeholder="Mín. m²"
              value={criteria.minAreaM2 ? String(criteria.minAreaM2) : ''}
              onChange={(e) =>
                onChangeCriteria({
                  minAreaM2: parseOptionalNumber(e.target.value),
                })
              }
              className="w-full rounded-lg border border-[#1F1810]/15 bg-[#FAF7F1]/50 px-3 py-1.5 text-sm font-medium text-[#1F1810] placeholder:font-normal placeholder:text-[#1F1810]/45 focus:border-[#7C4A06] focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              inputMode="numeric"
              aria-label="Área máxima (m²)"
              placeholder="Máx. m²"
              value={criteria.maxAreaM2 ? String(criteria.maxAreaM2) : ''}
              onChange={(e) =>
                onChangeCriteria({
                  maxAreaM2: parseOptionalNumber(e.target.value),
                })
              }
              className="w-full rounded-lg border border-[#1F1810]/15 bg-[#FAF7F1]/50 px-3 py-1.5 text-sm font-medium text-[#1F1810] placeholder:font-normal placeholder:text-[#1F1810]/45 focus:border-[#7C4A06] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {furnishedStatuses.length > 0 && (
          <div className="lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase">
              Mobília
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onChangeCriteria({ furnishedStatus: '' })}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  !criteria.furnishedStatus
                    ? 'bg-[#7C4A06] text-white'
                    : 'bg-[#FAF7F1] text-[#1F1810] ring-1 ring-[#1F1810]/10 hover:bg-[#F1EBE0]'
                }`}
              >
                Qualquer
              </button>
              {furnishedStatuses.map((status) => {
                const isSelected = criteria.furnishedStatus === status
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => onChangeCriteria({ furnishedStatus: status })}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#7C4A06] text-white'
                        : 'bg-[#FAF7F1] text-[#1F1810] ring-1 ring-[#1F1810]/10 hover:bg-[#F1EBE0]'
                    }`}
                  >
                    {status}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="hero-code"
            className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] text-[#1F1810]/60 uppercase"
          >
            Código do imóvel
          </label>
          <input
            id="hero-code"
            type="text"
            aria-label="Código do imóvel"
            placeholder="Ex.: KL-101"
            value={criteria.code ?? ''}
            onChange={(e) => onChangeCriteria({ code: e.target.value })}
            className="w-full rounded-lg border border-[#1F1810]/15 bg-[#FAF7F1]/50 px-3 py-1.5 text-sm font-medium text-[#1F1810] placeholder:font-normal placeholder:text-[#1F1810]/45 focus:border-[#7C4A06] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#1F1810]/10 pt-3">
        <span className="text-xs font-medium text-[#1F1810]/70">
          {previewCount} {previewCount === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClearAdvanced}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold text-[#1F1810]/70 transition-colors hover:bg-[#FAF7F1] hover:text-[#1F1810]"
          >
            Limpar mais filtros
          </button>
          <button
            type="button"
            onClick={onApply}
            className="cursor-pointer rounded-xl bg-[#7C4A06] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5E3804]"
          >
            Aplicar filtros
          </button>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/search/SearchFilterBar.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- src/components/search/SearchFilterBar.tsx src/components/search/SearchAdvancedPanel.tsx src/components/search/SearchFilterBar.test.tsx
git commit -m "feat: add SearchFilterBar and expandable SearchAdvancedPanel" -- src/components/search/SearchFilterBar.tsx src/components/search/SearchAdvancedPanel.tsx src/components/search/SearchFilterBar.test.tsx
```

---

### Task 4: Orchestrate Wizard in `HeroSearch` and Wire to `App.tsx`

**Files:**
- Modify: `src/components/HeroSearch.tsx:1-277`
- Modify: `src/App.tsx:147-199` and `src/App.tsx:306-310`
- Modify: `src/components/HeroSearch.test.tsx:1-79`
- Modify: `src/App.test.tsx:53-84`

**Interfaces:**
- Consumes:
  - `SearchWizardCards` from `src/components/search/SearchWizardCards.tsx`
  - `SearchFilterBar` from `src/components/search/SearchFilterBar.tsx`
  - `SearchAdvancedPanel` from `src/components/search/SearchAdvancedPanel.tsx`
  - `countActiveAdvancedFilters`, `filterProperties`, `getCatalogSearchOptions`, `hasAnySearchCriteria` from `src/utils/filterProperties.ts`
- Produces:
  - `HeroSearch({ properties, onSearch, compact, selectedPurpose, activeCriteria }: HeroSearchProps)` in `src/components/HeroSearch.tsx`

- [ ] **Step 1: Update `src/components/HeroSearch.test.tsx` and `src/App.test.tsx` with failing tests for the wizard flow**

Replace `src/components/HeroSearch.test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MOCK_PROPERTIES } from '../data/properties'
import { HeroSearch } from './HeroSearch'

describe('HeroSearch', () => {
  it('walks through wizard steps 1 -> 2 -> 3 and submits location, price, and advanced filters', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    expect(
      screen.getByText(/CRECI ativo · Atendimento humano/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /O imóvel ideal/i }),
    ).toBeInTheDocument()

    // Step 1: choose Comprar or Alugar
    fireEvent.click(screen.getByRole('button', { name: /Alugar/i }))

    // Step 2: choose Casa, Apartamento, Terreno
    fireEvent.click(screen.getByRole('button', { name: /Apartamentos/i }))

    // Step 3: City, optional Neighborhood, Price, and Mais filtros
    fireEvent.change(screen.getByLabelText('Cidade'), {
      target: { value: 'Itapema' },
    })
    fireEvent.change(screen.getByLabelText('Bairro (opcional)'), {
      target: { value: 'Meia Praia' },
    })
    fireEvent.change(screen.getByLabelText('Preço máximo'), {
      target: { value: '5000' },
    })

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    fireEvent.click(screen.getByRole('button', { name: '2+ quartos' }))
    fireEvent.click(screen.getByRole('button', { name: '1+ vagas' }))

    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(onSearch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        purpose: 'Aluguel',
        type: 'Apartamento',
        city: 'Itapema',
        neighborhood: 'Meia Praia',
        maxPrice: 5000,
        minBedrooms: 2,
        minParkingSpaces: 1,
      }),
    )
  })

  it('triggers purpose-only search when clicking Ver todos in step 2', () => {
    const onSearch = vi.fn()
    render(<HeroSearch properties={MOCK_PROPERTIES} onSearch={onSearch} />)

    fireEvent.click(screen.getByRole('button', { name: /Comprar/i }))
    fireEvent.click(screen.getByRole('button', { name: /Ver todos/i }))

    expect(onSearch).toHaveBeenCalledWith({
      purpose: 'Venda',
      type: '',
    })
  })

  it('starts directly in step 3 when compact mode is active', () => {
    render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={vi.fn()}
        compact
      />,
    )

    expect(screen.getByLabelText('Cidade')).toBeInTheDocument()
    expect(screen.getByLabelText('Bairro (opcional)')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Mais filtros/i }),
    ).toBeInTheDocument()
  })
})
```

Update the location filter test in `src/App.test.tsx:53-84`:

```tsx
  it('filters properties through the search wizard and allows clearing filters', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: /Alugar/i }))
    fireEvent.click(screen.getByRole('button', { name: /Apartamentos/i }))
    fireEvent.change(screen.getByLabelText('Cidade'), {
      target: { value: 'Itapema' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Buscar imóveis/i }))

    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Mais filtros/i }))
    fireEvent.change(screen.getByLabelText('Código do imóvel'), {
      target: { value: 'KL-999999' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Aplicar filtros/i }))

    expect(
      screen.getByText(/Nenhum imóvel encontrado/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }))
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/HeroSearch.test.tsx src/App.test.tsx`
Expected: FAIL because `HeroSearch` still renders the old tabs/input bar and does not accept `properties`.

- [ ] **Step 3: Refactor `src/components/HeroSearch.tsx` and update `src/App.tsx`**

Rewrite `src/components/HeroSearch.tsx`:

```tsx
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
  const [draft, setDraft] = useState<SearchCriteria>(() => ({
    purpose: selectedPurpose ?? '',
  }))
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [prevSelectedPurpose, setPrevSelectedPurpose] = useState(selectedPurpose)
  const [prevActiveCriteria, setPrevActiveCriteria] = useState(activeCriteria)

  if (compact && step !== 3) {
    setStep(3)
  }

  if (selectedPurpose !== prevSelectedPurpose) {
    setPrevSelectedPurpose(selectedPurpose)
    setDraft((prev) => ({
      ...prev,
      purpose: selectedPurpose ?? '',
      minPrice: undefined,
      maxPrice: undefined,
    }))
    if (!compact && selectedPurpose && step === 1) {
      setStep(2)
    }
  }

  if (activeCriteria !== prevActiveCriteria) {
    const hadActive = prevActiveCriteria
      ? hasAnySearchCriteria(prevActiveCriteria)
      : false
    const hasActive = activeCriteria
      ? hasAnySearchCriteria(activeCriteria)
      : false
    setPrevActiveCriteria(activeCriteria)
    if (hadActive && !hasActive) {
      setDraft({})
      setShowAdvanced(false)
      if (!compact) {
        setStep(1)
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
```

Update `src/App.tsx`:
- Import `hasAnySearchCriteria` from `./utils/filterProperties`
- Replace `hasActiveFilters` (lines 193-198) with `const hasActiveFilters = hasAnySearchCriteria(criteria)`
- Pass `properties={visibleProperties}` and `activeCriteria={criteria}` to `<HeroSearch />` (lines 306-310):

```tsx
            <HeroSearch
              properties={visibleProperties}
              onSearch={handleSearch}
              compact={selectedCode !== null}
              selectedPurpose={criteria.purpose}
              activeCriteria={criteria}
            />
```

- [ ] **Step 4: Run full test suite, lint, and build**

Run: `npx vitest run`
Expected: PASS (all test files pass).

Run: `npm run lint && npm run build`
Expected: PASS with zero lint or TypeScript/Vite build errors.

- [ ] **Step 5: Commit**

```bash
git add -- src/components/HeroSearch.tsx src/App.tsx src/components/HeroSearch.test.tsx src/App.test.tsx
git commit -m "feat: integrate 3-step search wizard with catalog-backed filters" -- src/components/HeroSearch.tsx src/App.tsx src/components/HeroSearch.test.tsx src/App.test.tsx
```
