import type { Property, SearchCriteria } from '../types/property'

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

  const normalizedLocation = criteria.locationQuery?.trim().toLowerCase()

  return properties.filter((property) => {
    if (criteria.purpose && property.purpose !== criteria.purpose) {
      return false
    }
    if (criteria.type && property.type !== criteria.type) {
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
      criteria.maxPrice !== undefined &&
      criteria.maxPrice > 0 &&
      property.price > criteria.maxPrice
    ) {
      return false
    }
    return true
  })
}
