import type { Property } from '../types/property'

function buildMapsQuery(property: Property): string {
  if (
    typeof property.latitude === 'number' &&
    Number.isFinite(property.latitude) &&
    typeof property.longitude === 'number' &&
    Number.isFinite(property.longitude)
  ) {
    return `${property.latitude},${property.longitude}`
  }

  return encodeURIComponent(
    `${property.neighborhood}, ${property.city} - ${property.state}, Brasil`,
  )
}

export function getGoogleMapsEmbedUrl(property: Property, zoom = 15): string {
  return `https://maps.google.com/maps?q=${buildMapsQuery(property)}&z=${zoom}&output=embed`
}

export function getGoogleMapsExternalUrl(property: Property): string {
  return `https://www.google.com/maps/search/?api=1&query=${buildMapsQuery(property)}`
}
