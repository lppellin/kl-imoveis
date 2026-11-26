export const FAVORITES_STORAGE_KEY = 'kelwim-imoveis:favorites:v1'

/**
 * Reads saved favorite property IDs from localStorage, returning an empty array
 * if storage is unavailable or contains malformed data.
 */
export function loadFavoriteIds(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const unique = new Set<string>()
    for (const item of parsed) {
      if (typeof item === 'string' && item.length > 0) {
        unique.add(item)
      }
    }
    return [...unique]
  } catch {
    return []
  }
}

/**
 * Persists favorite property IDs to localStorage, ignoring storage quota or
 * access errors.
 */
export function saveFavoriteIds(ids: string[]): void {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(ids))
  } catch {
    // Ignore storage errors (e.g. private browsing quota restrictions)
  }
}

/**
 * Toggles a property ID in the favorites list and persists the updated list.
 */
export function toggleFavoriteId(ids: string[], propertyId: string): string[] {
  const next = ids.includes(propertyId)
    ? ids.filter((id) => id !== propertyId)
    : [...ids, propertyId]
  saveFavoriteIds(next)
  return next
}
