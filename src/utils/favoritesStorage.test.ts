import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FAVORITES_STORAGE_KEY,
  loadFavoriteIds,
  saveFavoriteIds,
  toggleFavoriteId,
} from './favoritesStorage'

describe('favoritesStorage', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('returns an empty array when localStorage has no saved favorites', () => {
    expect(loadFavoriteIds()).toEqual([])
  })

  it('reads valid unique string IDs and ignores invalid entries or malformed JSON', () => {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, 'not-json{')
    expect(loadFavoriteIds()).toEqual([])

    window.localStorage.setItem(
      FAVORITES_STORAGE_KEY,
      JSON.stringify(['1', 42, '2', '1', null, '']),
    )
    expect(loadFavoriteIds()).toEqual(['1', '2'])
  })

  it('persists and toggles favorite IDs in localStorage', () => {
    saveFavoriteIds(['10', '20'])
    expect(
      JSON.parse(window.localStorage.getItem(FAVORITES_STORAGE_KEY) ?? '[]'),
    ).toEqual(['10', '20'])

    const added = toggleFavoriteId(['10', '20'], '30')
    expect(added).toEqual(['10', '20', '30'])
    expect(loadFavoriteIds()).toEqual(['10', '20', '30'])

    const removed = toggleFavoriteId(added, '10')
    expect(removed).toEqual(['20', '30'])
    expect(loadFavoriteIds()).toEqual(['20', '30'])
  })

  it('fails gracefully when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })

    expect(loadFavoriteIds()).toEqual([])
    expect(() => saveFavoriteIds(['1'])).not.toThrow()
  })
})
