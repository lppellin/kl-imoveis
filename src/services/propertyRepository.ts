import type { SupabaseClient } from '@supabase/supabase-js'
import { MOCK_PROPERTIES } from '../data/properties'
import { getSupabaseClient } from '../lib/supabase'
import type { Property, PropertyPurpose, PropertyType } from '../types/property'

export type PropertyInput = Omit<Property, 'id'>

export interface PropertyRow {
  id: string
  code: string
  title: string
  headline: string | null
  type: PropertyType
  purpose: PropertyPurpose
  neighborhood: string
  city: string
  state: string
  area_m2: number | string
  built_area_m2: number | string | null
  land_area_m2: number | string | null
  suites: number | null
  bedrooms: number
  bathrooms: number
  parking_spaces: number
  furnished_status: string | null
  iptu: number | string | null
  price: number | string
  images: string[] | null
  description: string | null
  is_hidden?: boolean | null
  created_at?: string
  updated_at?: string
}

const DUPLICATE_CODE_MESSAGE = 'Já existe um imóvel cadastrado com este código.'
export const FALLBACK_STORAGE_KEY = 'kelwim_dev_properties'

function cloneDefaultProperties(): Property[] {
  return MOCK_PROPERTIES.map((property) => ({
    ...property,
    images: [...property.images],
  }))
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

function toOptionalNumber(value: number | string | null | undefined): number | undefined {
  if (value === null || value === undefined || value === '') return undefined
  const parsed = Number(value)
  return Number.isNaN(parsed) ? undefined : parsed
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
    isHidden: Boolean(input.isHidden),
  }
}

export function mapRowToProperty(row: PropertyRow): Property {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    headline: toOptionalText(row.headline),
    type: row.type,
    purpose: row.purpose,
    neighborhood: row.neighborhood,
    city: row.city,
    state: row.state,
    areaM2: Number(row.area_m2),
    builtAreaM2: toOptionalNumber(row.built_area_m2),
    landAreaM2: toOptionalNumber(row.land_area_m2),
    suites: toOptionalNumber(row.suites),
    bedrooms: Number(row.bedrooms),
    bathrooms: Number(row.bathrooms),
    parkingSpaces: Number(row.parking_spaces),
    furnishedStatus: toOptionalText(row.furnished_status),
    iptu: toOptionalNumber(row.iptu),
    price: Number(row.price),
    images: Array.isArray(row.images) ? row.images : [],
    description: toOptionalText(row.description),
    isHidden: Boolean(row.is_hidden),
  }
}

export function mapPropertyToRow(
  input: PropertyInput,
): Omit<PropertyRow, 'id' | 'created_at' | 'updated_at'> {
  const clean = normalizeInput(input)
  return {
    code: clean.code,
    title: clean.title,
    headline: clean.headline ?? null,
    type: clean.type,
    purpose: clean.purpose,
    neighborhood: clean.neighborhood,
    city: clean.city,
    state: clean.state,
    area_m2: clean.areaM2,
    built_area_m2: clean.builtAreaM2 ?? null,
    land_area_m2: clean.landAreaM2 ?? null,
    suites: clean.suites ?? null,
    bedrooms: clean.bedrooms,
    bathrooms: clean.bathrooms,
    parking_spaces: clean.parkingSpaces,
    furnished_status: clean.furnishedStatus ?? null,
    iptu: clean.iptu ?? null,
    price: clean.price,
    images: clean.images,
    description: clean.description ?? null,
    is_hidden: Boolean(clean.isHidden),
  }
}

function toRepositoryError(error: { code?: string; message?: string }): Error {
  if (error.code === '23505') {
    return new Error(DUPLICATE_CODE_MESSAGE)
  }
  return new Error(error.message || 'Erro ao comunicar com o banco de dados.')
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
  return readFallbackStore().map((property) => ({
    ...property,
    images: [...property.images],
  }))
}

export async function listProperties(
  client: SupabaseClient | null = getSupabaseClient(),
): Promise<Property[]> {
  if (!client) {
    return getFallbackPropertiesSnapshot()
  }

  const { data, error } = await client
    .from('properties')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw toRepositoryError(error)
  return ((data ?? []) as PropertyRow[]).map(mapRowToProperty)
}

export async function createProperty(
  input: PropertyInput,
  client: SupabaseClient | null = getSupabaseClient(),
): Promise<Property> {
  const clean = normalizeInput(input)
  if (!client) {
    assertUniqueFallbackCode(clean.code)
    const created: Property = {
      ...clean,
      id:
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `local-${Date.now()}`,
    }
    writeFallbackStore([created, ...readFallbackStore()])
    return { ...created, images: [...created.images] }
  }

  const { data, error } = await client
    .from('properties')
    .insert(mapPropertyToRow(clean))
    .select('*')
    .single()

  if (error) throw toRepositoryError(error)
  return mapRowToProperty(data as PropertyRow)
}

export async function updateProperty(
  id: string,
  input: PropertyInput,
  client: SupabaseClient | null = getSupabaseClient(),
): Promise<Property> {
  const clean = normalizeInput(input)
  if (!client) {
    assertUniqueFallbackCode(clean.code, id)
    const current = readFallbackStore()
    const index = current.findIndex((p) => p.id === id)
    if (index === -1) {
      throw new Error('Imóvel não encontrado.')
    }
    const updated: Property = { ...clean, id }
    writeFallbackStore(current.map((p) => (p.id === id ? updated : p)))
    return { ...updated, images: [...updated.images] }
  }

  const { data, error } = await client
    .from('properties')
    .update(mapPropertyToRow(clean))
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw toRepositoryError(error)
  return mapRowToProperty(data as PropertyRow)
}

export async function deleteProperty(
  id: string,
  client: SupabaseClient | null = getSupabaseClient(),
): Promise<void> {
  if (!client) {
    writeFallbackStore(readFallbackStore().filter((p) => p.id !== id))
    return
  }

  const { error } = await client.from('properties').delete().eq('id', id)
  if (error) throw toRepositoryError(error)
}
