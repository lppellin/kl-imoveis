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
    if (value !== undefined && Number.isFinite(value)) {
      const truncated = Math.trunc(value)
      if (truncated > 0) params.set(key, String(truncated))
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
