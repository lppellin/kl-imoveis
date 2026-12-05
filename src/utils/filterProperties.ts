import type {
  Property,
  PropertyPurpose,
  PropertySortOption,
  PropertyType,
  SearchCriteria,
} from '../types/property'

export const PROPERTY_TYPE_PLURAL_LABELS: Record<PropertyType, string> = {
  Casa: 'Casas',
  Apartamento: 'Apartamentos',
  Cobertura: 'Coberturas',
  Terreno: 'Terrenos',
}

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

function normalizeList(values?: string[]): Set<string> {
  const normalized = new Set<string>()
  if (!values) return normalized
  for (const raw of values) {
    const trimmed = raw.trim().toLowerCase()
    if (trimmed) normalized.add(trimmed)
  }
  return normalized
}

/**
 * Parses an optional positive integer from user numeric input.
 */
export function parseOptionalNumber(raw: string): number | undefined {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return undefined
  const parsed = Number(digits)
  return parsed > 0 ? parsed : undefined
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
      (property) => property.code.trim().toLowerCase() === normalizedCode,
    )
  }

  const selectedTypes = new Set(criteria.types ?? [])
  const selectedCities = normalizeList(criteria.cities)
  const selectedNeighborhoods = normalizeList(criteria.neighborhoods)
  const normalizedLocation = criteria.locationQuery?.trim().toLowerCase()
  const normalizedFurnished = criteria.furnishedStatus?.trim().toLowerCase()

  return properties.filter((property) => {
    if (criteria.purpose && property.purpose !== criteria.purpose) {
      return false
    }
    if (selectedTypes.size > 0 && !selectedTypes.has(property.type)) {
      return false
    }
    if (
      selectedCities.size > 0 &&
      !selectedCities.has(property.city.trim().toLowerCase())
    ) {
      return false
    }
    if (
      selectedNeighborhoods.size > 0 &&
      !selectedNeighborhoods.has(property.neighborhood.trim().toLowerCase())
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
  types?: PropertyType[],
  cities?: string[],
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

  const selectedTypes = new Set(types ?? [])
  const scoped = properties.filter((property) => {
    if (purpose && property.purpose !== purpose) return false
    if (selectedTypes.size > 0 && !selectedTypes.has(property.type)) return false
    return true
  })
  const locationPool = scoped.length > 0 ? scoped : properties

  const availableCities = uniqueSorted(
    locationPool.map((property) => property.city),
  )
  const selectedCities = normalizeList(cities)
  const neighborhoodPool =
    selectedCities.size > 0
      ? locationPool.filter((property) =>
          selectedCities.has(property.city.trim().toLowerCase()),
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
    cities: availableCities,
    neighborhoods,
    furnishedStatuses,
  }
}

/**
 * Counts active advanced filter groups in search criteria.
 */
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

/**
 * Returns true if any search or advanced filter criterion is active.
 */
export function hasAnySearchCriteria(criteria: SearchCriteria): boolean {
  return Boolean(
    criteria.purpose ||
      (criteria.types && criteria.types.length > 0) ||
      criteria.cities?.some((city) => city.trim()) ||
      criteria.neighborhoods?.some((neighborhood) => neighborhood.trim()) ||
      criteria.locationQuery?.trim() ||
      (criteria.minPrice && criteria.minPrice > 0) ||
      (criteria.maxPrice && criteria.maxPrice > 0) ||
      countActiveAdvancedFilters(criteria) > 0,
  )
}

const SORT_COMPARATORS: Partial<
  Record<PropertySortOption, (a: Property, b: Property) => number>
> = {
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  'area-desc': (a, b) => b.areaM2 - a.areaM2,
  'area-asc': (a, b) => a.areaM2 - b.areaM2,
}

/**
 * Returns a sorted copy of properties according to the selected sort option.
 */
export function sortProperties(
  properties: Property[],
  sort?: PropertySortOption,
): Property[] {
  const comparator = sort ? SORT_COMPARATORS[sort] : undefined
  if (!comparator) return [...properties]
  return [...properties].sort(comparator)
}
