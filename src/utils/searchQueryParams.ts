import type {
  PropertyPurpose,
  PropertySortOption,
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
const SORT_TO_PARAM: Record<Exclude<PropertySortOption, 'recent'>, string> = {
  'price-asc': 'menor-preco',
  'price-desc': 'maior-preco',
  'area-desc': 'maior-area',
  'area-asc': 'menor-area',
}
const PARAM_TO_SORT = new Map<string, PropertySortOption>(
  Object.entries(SORT_TO_PARAM).map(([sort, param]) => [
    param,
    sort as PropertySortOption,
  ]),
)

function parsePositiveInt(raw: string | null): number | undefined {
  if (!raw) return undefined
  const num = Number(raw)
  return Number.isInteger(num) && num > 0 ? num : undefined
}

function parseNonEmptyText(raw: string | null): string | undefined {
  const trimmed = raw?.trim()
  return trimmed ? trimmed : undefined
}

function cleanUniqueList(rawValues?: string[]): string[] {
  if (!rawValues) return []
  const seen = new Set<string>()
  for (const raw of rawValues) {
    const trimmed = raw.trim()
    if (trimmed) seen.add(trimmed)
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b, 'pt-BR'))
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

  const types = cleanUniqueList(params.getAll('tipo')).filter((t) =>
    VALID_TYPES.has(t as PropertyType),
  ) as PropertyType[]
  if (types.length > 0) {
    criteria.types = types
  }

  const cities = cleanUniqueList(params.getAll('cidade'))
  if (cities.length > 0) criteria.cities = cities

  const neighborhoods = cleanUniqueList(params.getAll('bairro'))
  if (neighborhoods.length > 0) criteria.neighborhoods = neighborhoods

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

  const sortParam = params.get('ordenar')?.trim()
  const parsedSort = sortParam ? PARAM_TO_SORT.get(sortParam) : undefined
  if (parsedSort) criteria.sort = parsedSort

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
    if (value !== undefined && Number.isFinite(value)) {
      const truncated = Math.trunc(value)
      if (truncated > 0) params.set(key, String(truncated))
    }
  }

  const setList = (key: string, values?: string[]) => {
    for (const item of cleanUniqueList(values)) {
      params.append(key, item)
    }
  }

  setText('finalidade', criteria.purpose)
  setList('tipo', criteria.types)
  setList('cidade', criteria.cities)
  setList('bairro', criteria.neighborhoods)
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
  if (criteria.sort && criteria.sort !== 'recent') {
    params.set('ordenar', SORT_TO_PARAM[criteria.sort])
  }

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
