# Dedicated Listings Page (`/imoveis`) & Featured Streaming Carousel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move search results and full property browsing to a dedicated `/imoveis` route synced with URL query parameters, and turn the Home "Imóveis em destaque" section into a single-row streaming horizontal carousel capped at 6 properties with a "Ver mais" button leading to `/imoveis`.

**Architecture:** Add a pure URL query serializer/parser (`src/utils/searchQueryParams.ts`) and extend `App.tsx`'s lightweight `pushState` router with `/imoveis`. Extract the Home featured section into `src/components/FeaturedPropertiesCarousel.tsx` using native CSS scroll-snap (`overflow-x-auto`, 1/2/3 visible cards per breakpoint, side pagination arrows) capped at 6 visible properties, and update `HeroSearch`, `Header`, `Footer`, and `App.tsx` to route all searches, purpose links, and "Ver mais" actions to `/imoveis`.

**Tech Stack:** React 19, TypeScript 7, Tailwind CSS v4, Lucide React icons, Vitest + Testing Library (`jsdom`).

**Spec:** [2026-11-22-listings-page-and-featured-carousel-design.md](file:///c:/Users/lucas/Documents/DEV/kelwim-imoveis/docs/superpowers/specs/2026-11-22-listings-page-and-featured-carousel-design.md)

## Global Constraints

- Home `#imoveis-destaque` deve exibir **no máximo 6 imóveis** visíveis (`!isHidden`) em **1 linha horizontal** estilo streaming com setas laterais e botão **"Ver mais"** no cabeçalho indo para `/imoveis`.
- Toda busca (`Buscar imóveis`, `Aplicar filtros`, `Ver todos` no passo 2), cliques em `Comprar`/`Alugar` no `Header`/`Footer` e `Ver mais` devem navegar para `/imoveis` com filtros sincronizados na query string da URL.
- Preservar integralmente alterações manuais já existentes no working tree (`Header.tsx`, `Footer.tsx`, `index.css`, etc.): não reverter nada e fazer `git add` apenas dos arquivos modificados/criados de cada tarefa (ou ao final conforme fluxo).
- Paleta visual: fundo `#FAF7F1`, texto `#1F1810`, destaque `#7C4A06` (`#5E3804` hover), bordas `#1F1810/10`.
- Verificação final deve passar `npx vitest run`, `npm run lint` e `npm run build`.

---

### Task 1: URL Query Parameter Serialization & Parsing (`searchQueryParams.ts`)

**Files:**
- Create: `src/utils/searchQueryParams.ts`
- Test: `src/utils/searchQueryParams.test.ts`

**Interfaces:**
- Consumes: `PropertyPurpose`, `PropertyType`, `SearchCriteria` from `src/types/property.ts`
- Produces:
  - `parseSearchCriteria(search: string): SearchCriteria`
  - `serializeSearchCriteria(criteria: SearchCriteria): string`
  - `areSearchCriteriaEqual(a: SearchCriteria, b: SearchCriteria): boolean`

- [ ] **Step 1: Write the failing tests in `src/utils/searchQueryParams.test.ts`**

```ts
import { describe, expect, it } from 'vitest'
import type { SearchCriteria } from '../types/property'
import {
  areSearchCriteriaEqual,
  parseSearchCriteria,
  serializeSearchCriteria,
} from './searchQueryParams'

describe('searchQueryParams', () => {
  it('returns empty string when criteria has no active filters', () => {
    expect(serializeSearchCriteria({})).toBe('')
    expect(
      serializeSearchCriteria({
        purpose: '',
        type: '',
        city: '   ',
        minPrice: 0,
      }),
    ).toBe('')
  })

  it('serializes and parses all SearchCriteria fields in round-trip', () => {
    const criteria: SearchCriteria = {
      purpose: 'Aluguel',
      type: 'Apartamento',
      city: 'Itapema',
      neighborhood: 'Meia Praia',
      locationQuery: 'SC',
      minPrice: 2000,
      maxPrice: 5000,
      minBedrooms: 2,
      minSuites: 1,
      minBathrooms: 2,
      minParkingSpaces: 1,
      minAreaM2: 70,
      maxAreaM2: 140,
      furnishedStatus: 'Mobiliado',
      code: 'KL-107',
    }

    const serialized = serializeSearchCriteria(criteria)
    expect(serialized.startsWith('?')).toBe(true)
    expect(serialized).toContain('finalidade=Aluguel')
    expect(serialized).toContain('tipo=Apartamento')
    expect(serialized).toContain('cidade=Itapema')
    expect(parseSearchCriteria(serialized)).toEqual(criteria)
  })

  it('ignores invalid purpose, invalid type, and non-positive numeric params', () => {
    const parsed = parseSearchCriteria(
      '?finalidade=Invalido&tipo=Outro&precoMin=0&precoMax=-50&quartos=abc&cidade=Itaja%C3%AD',
    )

    expect(parsed).toEqual({
      city: 'Itajaí',
    })
  })

  it('compares two SearchCriteria objects canonically', () => {
    expect(
      areSearchCriteriaEqual(
        { purpose: 'Venda', city: '' },
        { purpose: 'Venda' },
      ),
    ).toBe(true)
    expect(
      areSearchCriteriaEqual(
        { purpose: 'Venda', minPrice: 1000 },
        { purpose: 'Venda', minPrice: 2000 },
      ),
    ).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/utils/searchQueryParams.test.ts`
Expected: FAIL because `./searchQueryParams` does not exist yet.

- [ ] **Step 3: Write minimal implementation in `src/utils/searchQueryParams.ts`**

```ts
import type {
  PropertyPurpose,
  PropertyType,
  SearchCriteria,
} from '../types/property'

const VALID_PURPOSES = new Set<PropertyPurpose>(['Venda', 'Aluguel'])
const VALID_TYPES = new Set<PropertyType>([
  'Casa',
  'Apartamento',
  'Cobertura',
  'Terreno',
])

function parsePositiveInt(raw: string | null): number | undefined {
  if (!raw) return undefined
  const num = Number(raw)
  return Number.isInteger(num) && num > 0 ? num : undefined
}

function parseNonEmptyText(raw: string | null): string | undefined {
  const trimmed = raw?.trim()
  return trimmed ? trimmed : undefined
}

/**
 * Parses URL query string parameters into a SearchCriteria object.
 */
export function parseSearchCriteria(search: string): SearchCriteria {
  const params = new URLSearchParams(search)
  const criteria: SearchCriteria = {}

  const purpose = params.get('finalidade')?.trim()
  if (purpose && VALID_PURPOSES.has(purpose as PropertyPurpose)) {
    criteria.purpose = purpose as PropertyPurpose
  }

  const type = params.get('tipo')?.trim()
  if (type && VALID_TYPES.has(type as PropertyType)) {
    criteria.type = type as PropertyType
  }

  const city = parseNonEmptyText(params.get('cidade'))
  if (city) criteria.city = city

  const neighborhood = parseNonEmptyText(params.get('bairro'))
  if (neighborhood) criteria.neighborhood = neighborhood

  const locationQuery = parseNonEmptyText(params.get('busca'))
  if (locationQuery) criteria.locationQuery = locationQuery

  const minPrice = parsePositiveInt(params.get('precoMin'))
  if (minPrice) criteria.minPrice = minPrice

  const maxPrice = parsePositiveInt(params.get('precoMax'))
  if (maxPrice) criteria.maxPrice = maxPrice

  const minBedrooms = parsePositiveInt(params.get('quartos'))
  if (minBedrooms) criteria.minBedrooms = minBedrooms

  const minSuites = parsePositiveInt(params.get('suites'))
  if (minSuites) criteria.minSuites = minSuites

  const minBathrooms = parsePositiveInt(params.get('banheiros'))
  if (minBathrooms) criteria.minBathrooms = minBathrooms

  const minParkingSpaces = parsePositiveInt(params.get('vagas'))
  if (minParkingSpaces) criteria.minParkingSpaces = minParkingSpaces

  const minAreaM2 = parsePositiveInt(params.get('areaMin'))
  if (minAreaM2) criteria.minAreaM2 = minAreaM2

  const maxAreaM2 = parsePositiveInt(params.get('areaMax'))
  if (maxAreaM2) criteria.maxAreaM2 = maxAreaM2

  const furnishedStatus = parseNonEmptyText(params.get('mobilia'))
  if (furnishedStatus) criteria.furnishedStatus = furnishedStatus

  const code = parseNonEmptyText(params.get('codigo'))
  if (code) criteria.code = code

  return criteria
}

/**
 * Serializes SearchCriteria into a URL query string starting with '?', or '' when empty.
 */
export function serializeSearchCriteria(criteria: SearchCriteria): string {
  const params = new URLSearchParams()

  const setText = (key: string, value?: string) => {
    const trimmed = value?.trim()
    if (trimmed) params.set(key, trimmed)
  }

  const setPositive = (key: string, value?: number) => {
    if (value !== undefined && value > 0) {
      params.set(key, String(Math.trunc(value)))
    }
  }

  setText('finalidade', criteria.purpose)
  setText('tipo', criteria.type)
  setText('cidade', criteria.city)
  setText('bairro', criteria.neighborhood)
  setText('busca', criteria.locationQuery)
  setPositive('precoMin', criteria.minPrice)
  setPositive('precoMax', criteria.maxPrice)
  setPositive('quartos', criteria.minBedrooms)
  setPositive('suites', criteria.minSuites)
  setPositive('banheiros', criteria.minBathrooms)
  setPositive('vagas', criteria.minParkingSpaces)
  setPositive('areaMin', criteria.minAreaM2)
  setPositive('areaMax', criteria.maxAreaM2)
  setText('mobilia', criteria.furnishedStatus)
  setText('codigo', criteria.code)

  const query = params.toString()
  return query ? `?${query}` : ''
}

/**
 * Returns true if two SearchCriteria objects represent the exact same active filters.
 */
export function areSearchCriteriaEqual(
  a: SearchCriteria = {},
  b: SearchCriteria = {},
): boolean {
  return serializeSearchCriteria(a) === serializeSearchCriteria(b)
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/utils/searchQueryParams.test.ts`
Expected: PASS (4/4 tests passing).

- [ ] **Step 5: Commit**

```powershell
git add src/utils/searchQueryParams.ts src/utils/searchQueryParams.test.ts
git commit -m "feat: add URL query param serialization for SearchCriteria"
```

---

### Task 2: Streaming Featured Carousel Component (`FeaturedPropertiesCarousel`)

**Files:**
- Modify: `src/index.css` (add `.scrollbar-none` utility)
- Create: `src/components/FeaturedPropertiesCarousel.tsx`
- Test: `src/components/FeaturedPropertiesCarousel.test.tsx`

**Interfaces:**
- Consumes: `Property` from `src/types/property.ts`, `PropertyCard` from `src/components/PropertyCard.tsx`
- Produces:
  ```ts
  export interface FeaturedPropertiesCarouselProps {
    properties: Property[]
    isLoading?: boolean
    loadError?: string | null
    favoriteIdSet: Set<string>
    onSelectProperty: (property: Property) => void
    onToggleFavorite: (property: Property) => void
    onViewAll: () => void
  }
  ```

- [ ] **Step 1: Write the failing tests in `src/components/FeaturedPropertiesCarousel.test.tsx`**

```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MOCK_PROPERTIES } from '../data/properties'
import { FeaturedPropertiesCarousel } from './FeaturedPropertiesCarousel'

describe('FeaturedPropertiesCarousel', () => {
  it('renders at most 6 properties in a single horizontal row and wires Ver mais button', () => {
    const onViewAll = vi.fn()
    const onSelectProperty = vi.fn()
    const onToggleFavorite = vi.fn()

    render(
      <FeaturedPropertiesCarousel
        properties={MOCK_PROPERTIES}
        favoriteIdSet={new Set()}
        onSelectProperty={onSelectProperty}
        onToggleFavorite={onToggleFavorite}
        onViewAll={onViewAll}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Imóveis em destaque' }),
    ).toBeInTheDocument()

    // MOCK_PROPERTIES has 10 items, carousel must cap at 6
    const articles = screen.getAllByRole('article')
    expect(articles).toHaveLength(6)
    expect(
      screen.getByRole('heading', {
        name: 'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Ver mais/i }))
    expect(onViewAll).toHaveBeenCalledTimes(1)
  })

  it('paginates horizontally when clicking streaming arrow buttons', () => {
    const scrollByMock = vi.fn()

    render(
      <FeaturedPropertiesCarousel
        properties={MOCK_PROPERTIES}
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )

    const track = screen.getByTestId('featured-carousel-track')
    Object.defineProperty(track, 'clientWidth', { value: 900, configurable: true })
    Object.defineProperty(track, 'scrollWidth', { value: 1800, configurable: true })
    Object.defineProperty(track, 'scrollLeft', {
      value: 0,
      writable: true,
      configurable: true,
    })
    track.scrollBy = scrollByMock

    fireEvent.scroll(track)

    const prevBtn = screen.getByRole('button', { name: 'Imóveis anteriores' })
    const nextBtn = screen.getByRole('button', { name: 'Próximos imóveis' })
    expect(prevBtn).toBeDisabled()
    expect(nextBtn).not.toBeDisabled()

    fireEvent.click(nextBtn)
    expect(scrollByMock).toHaveBeenCalledWith({
      left: 900,
      behavior: 'smooth',
    })

    track.scrollLeft = 450
    fireEvent.scroll(track)
    expect(prevBtn).not.toBeDisabled()

    fireEvent.click(prevBtn)
    expect(scrollByMock).toHaveBeenCalledWith({
      left: -900,
      behavior: 'smooth',
    })
  })

  it('renders loading, error, and empty states', () => {
    const { rerender } = render(
      <FeaturedPropertiesCarousel
        properties={[]}
        isLoading
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )
    expect(screen.getByText('Carregando imóveis...')).toBeInTheDocument()

    rerender(
      <FeaturedPropertiesCarousel
        properties={[]}
        loadError="Erro ao carregar"
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Erro ao carregar')

    rerender(
      <FeaturedPropertiesCarousel
        properties={[]}
        favoriteIdSet={new Set()}
        onSelectProperty={vi.fn()}
        onToggleFavorite={vi.fn()}
        onViewAll={vi.fn()}
      />,
    )
    expect(
      screen.getByText('Nenhum imóvel disponível no momento.'),
    ).toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/FeaturedPropertiesCarousel.test.tsx`
Expected: FAIL because `./FeaturedPropertiesCarousel` does not exist yet.

- [ ] **Step 3: Add `.scrollbar-none` to `src/index.css` and implement `src/components/FeaturedPropertiesCarousel.tsx`**

Append to `src/index.css`:

```css
.scrollbar-none {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.scrollbar-none::-webkit-scrollbar {
  display: none;
}
```

Create `src/components/FeaturedPropertiesCarousel.tsx`:

```tsx
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Property } from '../types/property'
import { PropertyCard } from './PropertyCard'

const MAX_FEATURED_PROPERTIES = 6

export interface FeaturedPropertiesCarouselProps {
  properties: Property[]
  isLoading?: boolean
  loadError?: string | null
  favoriteIdSet: Set<string>
  onSelectProperty: (property: Property) => void
  onToggleFavorite: (property: Property) => void
  onViewAll: () => void
}

export function FeaturedPropertiesCarousel({
  properties,
  isLoading = false,
  loadError = null,
  favoriteIdSet,
  onSelectProperty,
  onToggleFavorite,
  onViewAll,
}: FeaturedPropertiesCarouselProps) {
  const featured = properties.slice(0, MAX_FEATURED_PROPERTIES)
  const trackRef = useRef<HTMLDivElement>(null)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(featured.length > 1)

  const syncScrollState = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const { scrollLeft, clientWidth, scrollWidth } = track
    if (scrollWidth <= 0 || clientWidth <= 0) {
      setCanScrollPrev(false)
      setCanScrollNext(featured.length > 1)
      return
    }
    setCanScrollPrev(scrollLeft > 4)
    setCanScrollNext(scrollLeft + clientWidth < scrollWidth - 4)
  }, [featured.length])

  useEffect(() => {
    syncScrollState()
    const track = trackRef.current
    if (!track || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(syncScrollState)
    observer.observe(track)
    return () => observer.disconnect()
  }, [syncScrollState])

  const scrollPage = (direction: -1 | 1) => {
    const track = trackRef.current
    if (!track) return
    const step = track.clientWidth > 0 ? track.clientWidth : 320
    track.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  return (
    <section
      id="imoveis-destaque"
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16"
    >
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-[#7C4A06] uppercase">
            Últimas novidades
          </p>
          <h2 className="font-display text-3xl font-semibold text-[#1F1810] sm:text-4xl">
            Imóveis em destaque
          </h2>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#7C4A06]/25 bg-white px-4 py-2 text-sm font-semibold text-[#7C4A06] shadow-xs transition-colors hover:border-[#7C4A06] hover:bg-[#7C4A06] hover:text-white"
        >
          Ver mais
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-[#1F1810]/10 bg-white p-10 text-center text-sm text-[#1F1810]/70 shadow-sm">
          Carregando imóveis...
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700"
        >
          {loadError}
        </div>
      ) : featured.length === 0 ? (
        <div className="rounded-2xl border border-[#1F1810]/10 bg-white p-10 text-center shadow-sm">
          <p className="text-base text-[#1F1810]/75">
            Nenhum imóvel disponível no momento.
          </p>
        </div>
      ) : (
        <div className="relative">
          <button
            type="button"
            aria-label="Imóveis anteriores"
            disabled={!canScrollPrev}
            onClick={() => scrollPage(-1)}
            className="absolute top-1/2 -left-3 z-10 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#1F1810]/15 bg-white/95 text-[#1F1810] shadow-lg backdrop-blur transition-all hover:bg-[#7C4A06] hover:text-white disabled:pointer-events-none disabled:opacity-0 sm:inline-flex"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>

          <div
            ref={trackRef}
            data-testid="featured-carousel-track"
            onScroll={syncScrollState}
            className="scrollbar-none flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth pb-2"
          >
            {featured.map((property) => (
              <div
                key={property.id}
                className="w-[85%] shrink-0 snap-start sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)]"
              >
                <PropertyCard
                  property={property}
                  onSelect={onSelectProperty}
                  isSaved={favoriteIdSet.has(property.id)}
                  onToggleFavorite={onToggleFavorite}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            aria-label="Próximos imóveis"
            disabled={!canScrollNext}
            onClick={() => scrollPage(1)}
            className="absolute top-1/2 -right-3 z-10 hidden h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#1F1810]/15 bg-white/95 text-[#1F1810] shadow-lg backdrop-blur transition-all hover:bg-[#7C4A06] hover:text-white disabled:pointer-events-none disabled:opacity-0 sm:inline-flex"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/FeaturedPropertiesCarousel.test.tsx`
Expected: PASS (3/3 tests passing).

- [ ] **Step 5: Commit**

```powershell
git add src/index.css src/components/FeaturedPropertiesCarousel.tsx src/components/FeaturedPropertiesCarousel.test.tsx
git commit -m "feat: add FeaturedPropertiesCarousel streaming row capped at 6 properties"
```

---

### Task 3: Sync `HeroSearch` Draft When `activeCriteria` Changes Externally

**Files:**
- Modify: `src/components/HeroSearch.tsx:37-82`
- Test: `src/components/HeroSearch.test.tsx`

**Interfaces:**
- Consumes: `areSearchCriteriaEqual` from `src/utils/searchQueryParams.ts`
- Produces: `HeroSearch` initializes `draft` from `activeCriteria` on mount and syncs `draft` whenever `activeCriteria` changes externally (e.g. direct URL load on `/imoveis`, Header `Comprar`/`Alugar`, `Limpar filtros`, `popstate`).

- [ ] **Step 1: Write the failing tests in `src/components/HeroSearch.test.tsx`**

Append to `src/components/HeroSearch.test.tsx`:

```tsx
  it('initializes compact filter bar from activeCriteria and syncs when activeCriteria changes externally', () => {
    const onSearch = vi.fn()
    const { rerender } = render(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        compact
        selectedPurpose="Aluguel"
        activeCriteria={{
          purpose: 'Aluguel',
          city: 'Itapema',
          maxPrice: 5000,
        }}
      />,
    )

    expect(screen.getByLabelText('Cidade')).toHaveValue('Itapema')
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('5000')

    rerender(
      <HeroSearch
        properties={MOCK_PROPERTIES}
        onSearch={onSearch}
        compact
        selectedPurpose="Venda"
        activeCriteria={{
          purpose: 'Venda',
          city: 'Balneário Camboriú',
        }}
      />,
    )

    expect(screen.getByLabelText('Cidade')).toHaveValue('Balneário Camboriú')
    expect(screen.getByLabelText('Preço máximo')).toHaveValue('')
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/HeroSearch.test.tsx`
Expected: FAIL because `draft` initializes only with `{ purpose: selectedPurpose ?? '' }` and does not sync `city` / `maxPrice` when `activeCriteria` changes to another non-empty criteria.

- [ ] **Step 3: Update `src/components/HeroSearch.tsx`**

Import `areSearchCriteriaEqual` from `../utils/searchQueryParams` and update state initialization + sync block in `src/components/HeroSearch.tsx`:

```tsx
  const [step, setStep] = useState<WizardStep>(() => (compact ? 3 : 1))
  const [draft, setDraft] = useState<SearchCriteria>(() =>
    activeCriteria
      ? { ...activeCriteria, purpose: activeCriteria.purpose ?? selectedPurpose ?? '' }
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
      const nextDraft: SearchCriteria = activeCriteria ? { ...activeCriteria } : {}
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/HeroSearch.test.tsx`
Expected: PASS (all existing + new test passing).

- [ ] **Step 5: Commit**

```powershell
git add src/components/HeroSearch.tsx src/components/HeroSearch.test.tsx
git commit -m "feat: sync HeroSearch draft with external activeCriteria updates"
```

---

### Task 4: Support Off-Home Section Links in `Header` and `Footer`

**Files:**
- Modify: `src/components/Header.tsx`
- Modify: `src/components/Footer.tsx`
- Test: `src/components/HeaderFooter.test.tsx`

**Interfaces:**
- Produces: optional `onNavigateSection?: (sectionId: string) => void` on `HeaderProps` and `FooterProps`. When provided, clicking `#como-funciona` or `#anuncie` prevents default anchor jump and invokes `onNavigateSection('como-funciona')` / `onNavigateSection('anuncie')` so `App.tsx` can return to `/` and scroll to the section when the user is on `/imoveis`, `/favoritos`, or `/imovel/:code`.

- [ ] **Step 1: Write the failing test in `src/components/HeaderFooter.test.tsx`**

Add test case to `src/components/HeaderFooter.test.tsx`:

```tsx
  it('calls onNavigateSection for anchor links when provided', () => {
    const onNavigateSection = vi.fn()

    render(
      <div>
        <Header onNavigateSection={onNavigateSection} />
        <Footer onNavigateSection={onNavigateSection} />
      </div>,
    )

    const howItWorksLinks = screen.getAllByRole('link', {
      name: 'Como funciona',
    })
    fireEvent.click(howItWorksLinks[0])
    fireEvent.click(howItWorksLinks[1])

    const advertiseLinks = screen.getAllByRole('link', { name: 'Anunciar' })
    fireEvent.click(advertiseLinks[0])
    fireEvent.click(advertiseLinks[1])

    expect(onNavigateSection).toHaveBeenNthCalledWith(1, 'como-funciona')
    expect(onNavigateSection).toHaveBeenNthCalledWith(2, 'como-funciona')
    expect(onNavigateSection).toHaveBeenNthCalledWith(3, 'anuncie')
    expect(onNavigateSection).toHaveBeenNthCalledWith(4, 'anuncie')
  })
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/HeaderFooter.test.tsx`
Expected: FAIL because `onNavigateSection` is not handled on `Header` or `Footer`.

- [ ] **Step 3: Update `src/components/Header.tsx` and `src/components/Footer.tsx`**

In `src/components/Header.tsx`:
- Add `onNavigateSection?: (sectionId: string) => void` to `HeaderProps`.
- Add helper:
  ```tsx
  const handleSectionClick = (
    e: MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    if (onNavigateSection) {
      e.preventDefault()
      onNavigateSection(sectionId)
    }
    setMobileMenuOpen(false)
  }
  ```
- Wire `onClick={(e) => handleSectionClick(e, 'como-funciona')}` and `onClick={(e) => handleSectionClick(e, 'anuncie')}` on both desktop and mobile links.

In `src/components/Footer.tsx`:
- Add `onNavigateSection?: (sectionId: string) => void` to `FooterProps`.
- Wire `onClick={(e) => { if (onNavigateSection) { e.preventDefault(); onNavigateSection('como-funciona') } }}` and same for `'anuncie'`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/HeaderFooter.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/Header.tsx src/components/Footer.tsx src/components/HeaderFooter.test.tsx
git commit -m "feat: support off-home section navigation in Header and Footer"
```

---

### Task 5: Wire `/imoveis` Route, URL Filter Sync, and `FeaturedPropertiesCarousel` in `App.tsx`

**Files:**
- Modify: `src/App.tsx`
- Test: `src/App.test.tsx`

**Interfaces:**
- Consumes: `FeaturedPropertiesCarousel`, `parseSearchCriteria`, `serializeSearchCriteria`, `HeroSearch`, `Header`, `Footer`
- Produces:
  - `AppRoute` with `{ view: 'listings'; criteria: SearchCriteria }`
  - `parseRoute(pathname, search)` parsing `/imoveis` + query params
  - Dedicated `/imoveis` view with compact `HeroSearch`, contextual header (`Todos os imóveis`, `Imóveis à venda`, `Imóveis para alugar`, `Resultados da busca`), result count, `Limpar filtros`, and `renderCatalogGrid`
  - Home view using `FeaturedPropertiesCarousel` (max 6 items) with `Ver mais` navigating to `/imoveis`

- [ ] **Step 1: Write/update the failing tests in `src/App.test.tsx`**

Update `src/App.test.tsx` tests to match the new dedicated `/imoveis` routing and 6-item streaming featured carousel on Home:
- Home renders `FeaturedPropertiesCarousel` (6 cards max, `Ver mais` button, `Apartamento mobiliado em Meia Praia, Itapema` is NOT on Home since it's item 7).
- Clicking `Ver mais` on Home navigates to `/imoveis` showing all 10 properties.
- Submitting the search wizard on Home navigates to `/imoveis?...` showing only matching properties (`Apartamento mobiliado em Meia Praia, Itapema`), and `Limpar filtros` clears the URL to `/imoveis`.
- Clicking `Comprar` or `Alugar` in Header/Footer navigates to `/imoveis?finalidade=Venda` / `/imoveis?finalidade=Aluguel`.
- Opening `/imoveis?finalidade=Aluguel&cidade=Itapema` directly renders filtered listings and pre-fills the compact search bar.
- Clicking `Explorar imóveis` on `/favoritos` navigates to `/imoveis`.

```tsx
  it('renders redesigned home sections, up to 6 featured properties, and navigates to /imoveis on Ver mais', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: /O imóvel ideal/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('Anúncios verificados')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Imóveis em destaque' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(6)
    expect(
      screen.queryByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Ver mais/i }))

    expect(window.location.pathname).toBe('/imoveis')
    expect(
      screen.getByRole('heading', { name: 'Todos os imóveis' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Apartamento mobiliado em Meia Praia, Itapema',
      }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(10)
  })
```

(Replace/update existing search/purpose/favorites tests in `src/App.test.tsx` so each test asserts the `/imoveis` URL + query string and filtered grid behavior, plus add a direct-URL load test for `/imoveis?finalidade=Aluguel&cidade=Itapema`.)

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/App.test.tsx`
Expected: FAIL because `App.tsx` still renders all 10 properties on Home and filters inline on `/` instead of `/imoveis`.

- [ ] **Step 3: Update `src/App.tsx`**

Key changes in `src/App.tsx`:
1. Import `FeaturedPropertiesCarousel` and `parseSearchCriteria`, `serializeSearchCriteria` from `./utils/searchQueryParams`.
2. Update `AppRoute` & `parseRoute(pathname, search)`:
   ```tsx
   type AppRoute =
     | { view: 'home' }
     | { view: 'listings'; criteria: SearchCriteria }
     | { view: 'favorites' }
     | { view: 'property'; code: string }
     | { view: 'admin' }

   function parseRoute(pathname: string, search = ''): AppRoute {
     if (/^\/admin(\/|$)/i.test(pathname)) {
       return { view: 'admin' }
     }
     if (/^\/favoritos\/?$/i.test(pathname)) {
       return { view: 'favorites' }
     }
     if (/^\/imoveis\/?$/i.test(pathname)) {
       return { view: 'listings', criteria: parseSearchCriteria(search) }
     }
     const match = pathname.match(/^\/imovel\/([^/]+)\/?$/i)
     if (match) {
       return { view: 'property', code: decodeURIComponent(match[1]) }
     }
     return { view: 'home' }
   }
   ```
3. Replace `[criteria, setCriteria]` with route-derived criteria (`const activeCriteria = route.view === 'listings' ? route.criteria : {}`) and update `popstate` handler to call `parseRoute(window.location.pathname, window.location.search)`.
4. Add `navigateToListings(nextCriteria: SearchCriteria = {})`:
   ```tsx
   const navigateToListings = (nextCriteria: SearchCriteria = {}) => {
     const query = serializeSearchCriteria(nextCriteria)
     const nextUrl = `/imoveis${query}`
     if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
       window.history.pushState({}, '', nextUrl)
     }
     setRoute({ view: 'listings', criteria: parseSearchCriteria(query) })
     window.scrollTo({ top: 0, behavior: 'smooth' })
   }
   ```
5. `handleSearch` calls `navigateToListings(nextCriteria)`.
6. `handleFilterPurpose` calls `navigateToListings({ purpose })`.
7. Add `navigateToSection(sectionId: string)` for Header/Footer `#como-funciona` & `#anuncie`:
   - If `route.view !== 'home'`, navigate to `/` first, then scroll to `document.getElementById(sectionId)` inside `requestAnimationFrame` / `setTimeout(..., 0)`.
   - If already on Home, scroll directly to `document.getElementById(sectionId)`.
8. Compute listings heading cleanly:
   - If no active filters: `'Todos os imóveis'`
   - Else if only `purpose === 'Venda'` (and no other filters): `'Imóveis à venda'`
   - Else if only `purpose === 'Aluguel'`: `'Imóveis para alugar'`
   - Else: `'Resultados da busca'`
9. In JSX:
   - `route.view === 'favorites'`: keep favorites section, update `Ver todos` and `Explorar imóveis` to call `() => navigateToListings()`.
   - `route.view === 'listings'`: render `<HeroSearch key="listings" properties={visibleProperties} onSearch={handleSearch} compact selectedPurpose={activeCriteria.purpose} activeCriteria={activeCriteria} />`, then listings section with heading, count, `Limpar filtros` button (when `hasActiveFilters`), and `renderCatalogGrid(filteredProperties, 'Nenhum imóvel encontrado para os filtros selecionados.', 'Limpar filtros', () => navigateToListings())`.
   - `route.view === 'property'`: render compact `<HeroSearch key="property" ... />` + `<PropertyDetails>` / not-found fallback.
   - `route.view === 'home'`: render `<HeroSearch key="home" properties={visibleProperties} onSearch={handleSearch} />`, `<TrustStats />`, `<FeaturedPropertiesCarousel properties={visibleProperties} isLoading={isLoading} loadError={loadError} favoriteIdSet={favoriteIdSet} onSelectProperty={navigateToProperty} onToggleFavorite={handleToggleFavorite} onViewAll={() => navigateToListings()} />`, `<HowItWorks />`, `<SellRentCta />`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run`
Expected: ALL test suites pass.

- [ ] **Step 5: Run lint and build**

Run: `npm run lint; npm run build`
Expected: Zero lint errors and clean TypeScript + Vite build.

- [ ] **Step 6: Commit**

```powershell
git add src/App.tsx src/App.test.tsx
git commit -m "feat: route search to /imoveis and use streaming carousel on home"
```

---

## Plan Self-Review

1. **Spec coverage:**
   - URL query param serialization/parsing (`src/utils/searchQueryParams.ts`) → Task 1.
   - Home streaming carousel capped at 6 properties, 1 horizontal row, side arrows, `Ver mais` button → Task 2 + Task 5.
   - `HeroSearch` syncing with URL criteria in compact mode → Task 3.
   - Header/Footer `#como-funciona` & `#anuncie` working off-Home → Task 4.
   - `/imoveis` route, Header/Footer `Comprar`/`Alugar`, `HeroSearch` navigation, `Favoritos` buttons → Task 5.
2. **Placeholder scan:** No TBDs, TODOs, or missing code blocks.
3. **Type consistency:** `SearchCriteria`, `AppRoute`, `parseSearchCriteria`, `serializeSearchCriteria`, `areSearchCriteriaEqual`, `FeaturedPropertiesCarouselProps`, `onNavigateSection` match consistently across all 5 tasks.
