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
      criteria.type ||
      criteria.city?.trim() ||
      criteria.neighborhood?.trim() ||
      criteria.locationQuery?.trim() ||
      (criteria.minPrice && criteria.minPrice > 0) ||
      (criteria.maxPrice && criteria.maxPrice > 0) ||
      countActiveAdvancedFilters(criteria) > 0,
  )
}
