import { MOCK_PROPERTIES } from '../data/properties'
import { getApiBaseUrl, isApiConfigured } from '../lib/api'
import type { Property, PropertyVideo } from '../types/property'
import { getAdminToken, logoutAdmin } from '../utils/adminAuth'
import { AdminSessionExpiredError } from './imageUploadService'

export type PropertyInput = Omit<Property, 'id'>

const DUPLICATE_CODE_MESSAGE = 'Já existe um imóvel cadastrado com este código.'
export const FALLBACK_STORAGE_KEY = 'kelwim_dev_properties'

function cloneProperty(property: Property): Property {
  return {
    ...property,
    images: [...property.images],
    ...(property.videos !== undefined
      ? { videos: property.videos.map((video) => ({ ...video })) }
      : {}),
  }
}

function cloneDefaultProperties(): Property[] {
  return MOCK_PROPERTIES.map(cloneProperty)
}

let fallbackProperties: Property[] = cloneDefaultProperties()

function readFallbackStore(): Property[] {
  if (typeof window === 'undefined') {
    return fallbackProperties
  }
  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY)
    if (!raw) {
      return fallbackProperties
    }
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      fallbackProperties = parsed as Property[]
      return fallbackProperties
    }
  } catch {
    // Ignore malformed localStorage and keep in-memory fallback
  }
  return fallbackProperties
}

function writeFallbackStore(next: Property[]): void {
  fallbackProperties = next
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore quota/storage errors in restricted environments
  }
}

function toOptionalText(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function normalizeInput(input: PropertyInput): PropertyInput {
  return {
    ...input,
    code: input.code.trim(),
    title: input.title.trim(),
    headline: toOptionalText(input.headline),
    neighborhood: input.neighborhood.trim(),
    city: input.city.trim(),
    state: input.state.trim().toUpperCase(),
    furnishedStatus: toOptionalText(input.furnishedStatus),
    description: toOptionalText(input.description),
    images: input.images.map((url) => url.trim()).filter(Boolean),
    videos: (input.videos ?? [])
      .map((video) => {
        const url = video.url.trim()
        if (!url) return null
        const posterUrl = toOptionalText(video.posterUrl)
        return posterUrl ? { url, posterUrl } : { url }
      })
      .filter((video): video is PropertyVideo => video !== null),
    isHidden: Boolean(input.isHidden),
  }
}

function assertUniqueFallbackCode(code: string, excludeId?: string): void {
  const normalized = code.trim().toLowerCase()
  const exists = readFallbackStore().some(
    (p) => p.id !== excludeId && p.code.trim().toLowerCase() === normalized,
  )
  if (exists) {
    throw new Error(DUPLICATE_CODE_MESSAGE)
  }
}

function requireAdminToken(): string {
  const token = getAdminToken()
  if (!token) {
    logoutAdmin()
    throw new AdminSessionExpiredError()
  }
  return token
}

async function readApiError(
  response: Response,
  fallbackMessage: string,
): Promise<Error> {
  if (response.status === 401) {
    logoutAdmin()
    return new AdminSessionExpiredError()
  }
  if (response.status === 409) {
    return new Error(DUPLICATE_CODE_MESSAGE)
  }
  try {
    const payload = (await response.json()) as { error?: unknown }
    if (typeof payload.error === 'string' && payload.error.trim()) {
      return new Error(payload.error)
    }
  } catch {
    // Non-JSON error response
  }
  return new Error(fallbackMessage)
}

export function resetFallbackProperties(): void {
  fallbackProperties = cloneDefaultProperties()
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(FALLBACK_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }
}

export function getFallbackPropertiesSnapshot(): Property[] {
  return readFallbackStore().map(cloneProperty)
}

function resolveApiTarget(apiBaseUrl?: string): string | null {
  if (apiBaseUrl === undefined) {
    return isApiConfigured() ? getApiBaseUrl() : null
  }
  const trimmed = apiBaseUrl.trim()
  if (!trimmed) return null
  return trimmed.replace(/\/+$/, '')
}

export async function listProperties(
  apiBaseUrl?: string,
): Promise<Property[]> {
  const baseUrl = resolveApiTarget(apiBaseUrl)
  if (baseUrl === null) {
    return getFallbackPropertiesSnapshot()
  }

  let response: Response
  try {
    response = await fetch(`${baseUrl}/properties`)
  } catch {
    throw new Error('Não foi possível conectar ao servidor de imóveis.')
  }

  if (!response.ok) {
    throw await readApiError(response, 'Erro ao carregar os imóveis.')
  }

  return (await response.json()) as Property[]
}

export async function listAdminProperties(
  apiBaseUrl?: string,
): Promise<Property[]> {
  const baseUrl = resolveApiTarget(apiBaseUrl)
  if (baseUrl === null) {
    return getFallbackPropertiesSnapshot()
  }

  const token = requireAdminToken()

  let response: Response
  try {
    response = await fetch(`${baseUrl}/admin/properties`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new Error('Não foi possível conectar ao servidor de imóveis.')
  }

  if (!response.ok) {
    throw await readApiError(response, 'Erro ao carregar os imóveis.')
  }

  return (await response.json()) as Property[]
}

export async function createProperty(
  input: PropertyInput,
  apiBaseUrl?: string,
): Promise<Property> {
  const clean = normalizeInput(input)
  const baseUrl = resolveApiTarget(apiBaseUrl)
  if (baseUrl === null) {
    assertUniqueFallbackCode(clean.code)
    const created: Property = {
      ...clean,
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `local-${Date.now()}`,
    }
    writeFallbackStore([created, ...readFallbackStore()])
    return cloneProperty(created)
  }

  const token = requireAdminToken()

  let response: Response
  try {
    response = await fetch(`${baseUrl}/properties`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(clean),
    })
  } catch {
    throw new Error('Não foi possível conectar ao servidor de imóveis.')
  }

  if (!response.ok) {
    throw await readApiError(response, 'Erro ao cadastrar o imóvel.')
  }

  return (await response.json()) as Property
}

export async function updateProperty(
  id: string,
  input: PropertyInput,
  apiBaseUrl?: string,
): Promise<Property> {
  const clean = normalizeInput(input)
  const baseUrl = resolveApiTarget(apiBaseUrl)
  if (baseUrl === null) {
    assertUniqueFallbackCode(clean.code, id)
    const current = readFallbackStore()
    const index = current.findIndex((p) => p.id === id)
    if (index === -1) {
      throw new Error('Imóvel não encontrado.')
    }
    const updated: Property = { ...clean, id }
    writeFallbackStore(current.map((p) => (p.id === id ? updated : p)))
    return cloneProperty(updated)
  }

  const token = requireAdminToken()

  let response: Response
  try {
    response = await fetch(`${baseUrl}/properties/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(clean),
    })
  } catch {
    throw new Error('Não foi possível conectar ao servidor de imóveis.')
  }

  if (!response.ok) {
    throw await readApiError(response, 'Erro ao atualizar o imóvel.')
  }

  return (await response.json()) as Property
}

export async function deleteProperty(
  id: string,
  apiBaseUrl?: string,
): Promise<void> {
  const baseUrl = resolveApiTarget(apiBaseUrl)
  if (baseUrl === null) {
    writeFallbackStore(readFallbackStore().filter((p) => p.id !== id))
    return
  }

  const token = requireAdminToken()

  let response: Response
  try {
    response = await fetch(`${baseUrl}/properties/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    throw new Error('Não foi possível conectar ao servidor de imóveis.')
  }

  if (!response.ok) {
    throw await readApiError(response, 'Erro ao excluir o imóvel.')
  }
}
