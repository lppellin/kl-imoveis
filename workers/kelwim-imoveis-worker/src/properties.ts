export type PropertyType = 'Casa' | 'Apartamento' | 'Terreno'
export type PropertyPurpose = 'Venda'

export interface D1RunResult {
  success?: boolean
  meta?: {
    changes?: number
  }
}

export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike
  all<T = unknown>(): Promise<{ results?: T[] }>
  first<T = unknown>(): Promise<T | null>
  run(): Promise<D1RunResult>
}

export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike
}

export interface PropertyVideo {
  url: string
  posterUrl?: string
}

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
  area_m2: number
  built_area_m2: number | null
  land_area_m2: number | null
  suites: number | null
  bedrooms: number
  bathrooms: number
  parking_spaces: number
  furnished_status: string | null
  iptu: number | null
  price: number
  images: string
  videos?: string | null
  description: string | null
  latitude: number | null
  longitude: number | null
  is_hidden: number
  created_at: string
  updated_at: string
}

export interface PropertyPayload {
  code: string
  title: string
  headline?: string
  type: PropertyType
  purpose: PropertyPurpose
  neighborhood: string
  city: string
  state: string
  areaM2: number
  builtAreaM2?: number
  landAreaM2?: number
  suites?: number
  bedrooms: number
  bathrooms: number
  parkingSpaces: number
  furnishedStatus?: string
  iptu?: number
  price: number
  images: string[]
  videos: PropertyVideo[]
  description?: string
  latitude?: number
  longitude?: number
  isHidden: boolean
}

export interface PropertyResponse extends PropertyPayload {
  id: string
}

const VALID_TYPES = new Set<PropertyType>(['Casa', 'Apartamento', 'Terreno'])
const VALID_PURPOSES = new Set<PropertyPurpose>(['Venda'])
const PUBLIC_CACHE_CONTROL = 'public, max-age=60, s-maxage=300'
const DUPLICATE_CODE_MESSAGE = 'Já existe um imóvel cadastrado com este código.'
const MAX_IMAGES_PER_PROPERTY = 50
const MAX_VIDEOS_PER_PROPERTY = 10
const MAX_MEDIA_URL_LENGTH = 2048

function getDefaultEdgeCache(): Cache | null {
  const cacheStorage = (globalThis as { caches?: { default?: Cache } }).caches
  return cacheStorage?.default ?? null
}

function getPublicCacheKey(requestUrl: URL): Request {
  return new Request(`${requestUrl.origin}/properties`, { method: 'GET' })
}

async function purgePublicCache(requestUrl: URL): Promise<void> {
  const cache = getDefaultEdgeCache()
  if (!cache) return
  try {
    await cache.delete(getPublicCacheKey(requestUrl))
  } catch {
    // Best-effort cache purge
  }
}

function buildJsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Headers,
  cacheControl?: string,
): Response {
  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  headers.set('X-Content-Type-Options', 'nosniff')
  if (cacheControl) {
    headers.set('Cache-Control', cacheControl)
  }
  return new Response(JSON.stringify(body), { status, headers })
}

function parseImagesJson(raw: string | null | undefined): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
  } catch {
    return []
  }
}

function parseVideosJson(raw: string | null | undefined): PropertyVideo[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const videos: PropertyVideo[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const candidate = item as Record<string, unknown>
      if (typeof candidate.url !== 'string') continue
      const url = candidate.url.trim()
      if (!url) continue
      const posterUrl =
        typeof candidate.posterUrl === 'string' && candidate.posterUrl.trim().length > 0
          ? candidate.posterUrl.trim()
          : undefined
      videos.push(posterUrl ? { url, posterUrl } : { url })
    }
    return videos
  } catch {
    return []
  }
}

function optionalText(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

function optionalFiniteNumber(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

export function mapRowToProperty(row: PropertyRow): PropertyResponse {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    headline: optionalText(row.headline),
    type: row.type,
    purpose: row.purpose,
    neighborhood: row.neighborhood,
    city: row.city,
    state: row.state,
    areaM2: Number(row.area_m2),
    builtAreaM2: optionalFiniteNumber(row.built_area_m2),
    landAreaM2: optionalFiniteNumber(row.land_area_m2),
    suites: optionalFiniteNumber(row.suites),
    bedrooms: Number(row.bedrooms),
    bathrooms: Number(row.bathrooms),
    parkingSpaces: Number(row.parking_spaces),
    furnishedStatus: optionalText(row.furnished_status),
    iptu: optionalFiniteNumber(row.iptu),
    price: Number(row.price),
    images: parseImagesJson(row.images),
    videos: parseVideosJson(row.videos),
    description: optionalText(row.description),
    latitude: optionalFiniteNumber(row.latitude),
    longitude: optionalFiniteNumber(row.longitude),
    isHidden: Boolean(row.is_hidden),
  }
}

function parseRequiredString(
  value: unknown,
  field: string,
  maxLength: number,
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return { ok: false, error: `Campo "${field}" é obrigatório.` }
  }
  const trimmed = value.trim()
  if (trimmed.length > maxLength) {
    return { ok: false, error: `Campo "${field}" excede o limite de ${maxLength} caracteres.` }
  }
  return { ok: true, value: trimmed }
}

function parseOptionalString(
  value: unknown,
  field: string,
  maxLength: number,
): { ok: true; value: string | undefined } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true, value: undefined }
  if (typeof value !== 'string') {
    return { ok: false, error: `Campo "${field}" deve ser texto.` }
  }
  const trimmed = value.trim()
  if (trimmed.length === 0) return { ok: true, value: undefined }
  if (trimmed.length > maxLength) {
    return { ok: false, error: `Campo "${field}" excede o limite de ${maxLength} caracteres.` }
  }
  return { ok: true, value: trimmed }
}

function isAllowedMediaUrl(value: string): boolean {
  if (value.length > MAX_MEDIA_URL_LENGTH) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function parsePositiveNumber(value: unknown, field: string): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return { ok: false, error: `Campo "${field}" deve ser um número maior que zero.` }
  }
  return { ok: true, value }
}

function parseNonNegativeInt(value: unknown, field: string): { ok: true; value: number } | { ok: false; error: string } {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return { ok: false, error: `Campo "${field}" deve ser um inteiro maior ou igual a zero.` }
  }
  return { ok: true, value }
}

function parseOptionalNumber(value: unknown, field: string): { ok: true; value: number | undefined } | { ok: false; error: string } {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: undefined }
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { ok: false, error: `Campo "${field}" deve ser um número válido.` }
  }
  return { ok: true, value }
}

function parseOptionalNonNegativeInt(value: unknown, field: string): { ok: true; value: number | undefined } | { ok: false; error: string } {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: undefined }
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return { ok: false, error: `Campo "${field}" deve ser um inteiro maior ou igual a zero.` }
  }
  return { ok: true, value }
}

export function validatePropertyPayload(
  raw: unknown,
): { ok: true; data: PropertyPayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Payload de imóvel inválido.' }
  }
  const obj = raw as Record<string, unknown>

  const code = parseRequiredString(obj.code, 'code', 50)
  if (!code.ok) return code
  const title = parseRequiredString(obj.title, 'title', 200)
  if (!title.ok) return title
  const neighborhood = parseRequiredString(obj.neighborhood, 'neighborhood', 120)
  if (!neighborhood.ok) return neighborhood
  const city = parseRequiredString(obj.city, 'city', 120)
  if (!city.ok) return city
  const state = parseRequiredString(obj.state, 'state', 10)
  if (!state.ok) return state
  const headline = parseOptionalString(obj.headline, 'headline', 300)
  if (!headline.ok) return headline
  const furnishedStatus = parseOptionalString(obj.furnishedStatus, 'furnishedStatus', 80)
  if (!furnishedStatus.ok) return furnishedStatus
  const description = parseOptionalString(obj.description, 'description', 10_000)
  if (!description.ok) return description

  if (typeof obj.type !== 'string' || !VALID_TYPES.has(obj.type as PropertyType)) {
    return { ok: false, error: 'Campo "type" inválido.' }
  }
  const purposeValue = obj.purpose === undefined ? 'Venda' : obj.purpose
  if (typeof purposeValue !== 'string' || !VALID_PURPOSES.has(purposeValue as PropertyPurpose)) {
    return { ok: false, error: 'Campo "purpose" inválido.' }
  }

  const areaM2 = parsePositiveNumber(obj.areaM2, 'areaM2')
  if (!areaM2.ok) return areaM2
  const price = parsePositiveNumber(obj.price, 'price')
  if (!price.ok) return price

  const bedrooms = parseNonNegativeInt(obj.bedrooms ?? 0, 'bedrooms')
  if (!bedrooms.ok) return bedrooms
  const bathrooms = parseNonNegativeInt(obj.bathrooms ?? 0, 'bathrooms')
  if (!bathrooms.ok) return bathrooms
  const parkingSpaces = parseNonNegativeInt(obj.parkingSpaces ?? 0, 'parkingSpaces')
  if (!parkingSpaces.ok) return parkingSpaces

  const suites = parseOptionalNonNegativeInt(obj.suites, 'suites')
  if (!suites.ok) return suites
  const builtAreaM2 = parseOptionalNumber(obj.builtAreaM2, 'builtAreaM2')
  if (!builtAreaM2.ok) return builtAreaM2
  const landAreaM2 = parseOptionalNumber(obj.landAreaM2, 'landAreaM2')
  if (!landAreaM2.ok) return landAreaM2
  const iptu = parseOptionalNumber(obj.iptu, 'iptu')
  if (!iptu.ok) return iptu
  const latitude = parseOptionalNumber(obj.latitude, 'latitude')
  if (!latitude.ok) return latitude
  const longitude = parseOptionalNumber(obj.longitude, 'longitude')
  if (!longitude.ok) return longitude

  if (obj.images !== undefined && !Array.isArray(obj.images)) {
    return { ok: false, error: 'Campo "images" deve ser um array de URLs.' }
  }
  const rawImages = Array.isArray(obj.images) ? obj.images : []
  if (rawImages.length > MAX_IMAGES_PER_PROPERTY) {
    return {
      ok: false,
      error: `Limite máximo de ${MAX_IMAGES_PER_PROPERTY} imagens por imóvel.`,
    }
  }
  const images: string[] = []
  for (const item of rawImages) {
    if (typeof item !== 'string') {
      return { ok: false, error: 'Todas as URLs em "images" devem ser strings válidas.' }
    }
    const trimmed = item.trim()
    if (!trimmed) continue
    if (!isAllowedMediaUrl(trimmed)) {
      return { ok: false, error: 'URLs de imagem devem usar protocolo http:// ou https://.' }
    }
    images.push(trimmed)
  }

  if (obj.videos !== undefined && !Array.isArray(obj.videos)) {
    return { ok: false, error: 'Campo "videos" deve ser um array de vídeos.' }
  }
  const rawVideos = Array.isArray(obj.videos) ? obj.videos : []
  if (rawVideos.length > MAX_VIDEOS_PER_PROPERTY) {
    return {
      ok: false,
      error: `Limite máximo de ${MAX_VIDEOS_PER_PROPERTY} vídeos por imóvel.`,
    }
  }
  const videos: PropertyVideo[] = []
  for (const item of rawVideos) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: 'Cada item em "videos" deve ser um objeto válido.' }
    }
    const videoObj = item as Record<string, unknown>
    if (typeof videoObj.url !== 'string') {
      return { ok: false, error: 'Todas as URLs em "videos" devem ser strings válidas.' }
    }
    const trimmedUrl = videoObj.url.trim()
    if (!trimmedUrl || !isAllowedMediaUrl(trimmedUrl)) {
      return { ok: false, error: 'URLs de vídeo devem usar protocolo http:// ou https://.' }
    }
    if (videoObj.posterUrl !== undefined && videoObj.posterUrl !== null) {
      if (typeof videoObj.posterUrl !== 'string') {
        return { ok: false, error: 'Campo "posterUrl" em "videos" deve ser string.' }
      }
      const trimmedPoster = videoObj.posterUrl.trim()
      if (trimmedPoster) {
        if (!isAllowedMediaUrl(trimmedPoster)) {
          return { ok: false, error: 'URLs de capa de vídeo devem usar protocolo http:// ou https://.' }
        }
        videos.push({ url: trimmedUrl, posterUrl: trimmedPoster })
        continue
      }
    }
    videos.push({ url: trimmedUrl })
  }

  return {
    ok: true,
    data: {
      code: code.value,
      title: title.value,
      headline: headline.value,
      type: obj.type as PropertyType,
      purpose: purposeValue as PropertyPurpose,
      neighborhood: neighborhood.value,
      city: city.value,
      state: state.value.toUpperCase(),
      areaM2: areaM2.value,
      builtAreaM2: builtAreaM2.value,
      landAreaM2: landAreaM2.value,
      suites: suites.value,
      bedrooms: bedrooms.value,
      bathrooms: bathrooms.value,
      parkingSpaces: parkingSpaces.value,
      furnishedStatus: furnishedStatus.value,
      iptu: iptu.value,
      price: price.value,
      images,
      videos,
      description: description.value,
      latitude: latitude.value,
      longitude: longitude.value,
      isHidden: Boolean(obj.isHidden),
    },
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return message.toUpperCase().includes('UNIQUE CONSTRAINT FAILED')
}

export async function handleListPublicProperties(
  requestUrl: URL,
  db: D1DatabaseLike,
  corsHeaders: Headers,
): Promise<Response> {
  const cache = getDefaultEdgeCache()
  const cacheKey = getPublicCacheKey(requestUrl)

  if (cache) {
    const cached = await cache.match(cacheKey)
    if (cached) {
      const headers = new Headers(cached.headers)
      corsHeaders.forEach((value, key) => headers.set(key, value))
      return new Response(cached.body, { status: cached.status, headers })
    }
  }

  const { results } = await db
    .prepare('SELECT * FROM properties WHERE is_hidden = 0 ORDER BY created_at DESC')
    .all<PropertyRow>()
  const properties = (results ?? []).map(mapRowToProperty)
  const payload = JSON.stringify(properties)

  if (cache) {
    const cacheable = new Response(payload, {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': PUBLIC_CACHE_CONTROL,
        'X-Content-Type-Options': 'nosniff',
      },
    })
    await cache.put(cacheKey, cacheable)
  }

  const headers = new Headers(corsHeaders)
  headers.set('Content-Type', 'application/json')
  headers.set('Cache-Control', PUBLIC_CACHE_CONTROL)
  headers.set('X-Content-Type-Options', 'nosniff')
  return new Response(payload, { status: 200, headers })
}

export async function handleListAdminProperties(
  db: D1DatabaseLike,
  corsHeaders: Headers,
): Promise<Response> {
  const { results } = await db
    .prepare('SELECT * FROM properties ORDER BY created_at DESC')
    .all<PropertyRow>()
  const properties = (results ?? []).map(mapRowToProperty)
  return buildJsonResponse(properties, 200, corsHeaders, 'no-store')
}

export async function handleCreateProperty(
  request: Request,
  requestUrl: URL,
  db: D1DatabaseLike,
  corsHeaders: Headers,
): Promise<Response> {
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return buildJsonResponse({ error: 'Payload JSON inválido.' }, 400, corsHeaders)
  }

  const validated = validatePropertyPayload(rawBody)
  if (!validated.ok) {
    return buildJsonResponse({ error: validated.error }, 400, corsHeaders)
  }

  const data = validated.data
  const id = crypto.randomUUID()
  const now = new Date().toISOString()

  try {
    await db
      .prepare(
        `INSERT INTO properties (
          id, code, title, headline, type, purpose, neighborhood, city, state,
          area_m2, built_area_m2, land_area_m2, suites, bedrooms, bathrooms,
          parking_spaces, furnished_status, iptu, price, images, videos, description,
          latitude, longitude, is_hidden, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        data.code,
        data.title,
        data.headline ?? null,
        data.type,
        data.purpose,
        data.neighborhood,
        data.city,
        data.state,
        data.areaM2,
        data.builtAreaM2 ?? null,
        data.landAreaM2 ?? null,
        data.suites ?? null,
        data.bedrooms,
        data.bathrooms,
        data.parkingSpaces,
        data.furnishedStatus ?? null,
        data.iptu ?? null,
        data.price,
        JSON.stringify(data.images),
        JSON.stringify(data.videos),
        data.description ?? null,
        data.latitude ?? null,
        data.longitude ?? null,
        data.isHidden ? 1 : 0,
        now,
        now,
      )
      .run()
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return buildJsonResponse({ error: DUPLICATE_CODE_MESSAGE }, 409, corsHeaders)
    }
    throw error
  }

  await purgePublicCache(requestUrl)
  const created: PropertyResponse = { id, ...data }
  return buildJsonResponse(created, 201, corsHeaders, 'no-store')
}

export async function handleUpdateProperty(
  id: string,
  request: Request,
  requestUrl: URL,
  db: D1DatabaseLike,
  corsHeaders: Headers,
): Promise<Response> {
  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return buildJsonResponse({ error: 'Payload JSON inválido.' }, 400, corsHeaders)
  }

  const validated = validatePropertyPayload(rawBody)
  if (!validated.ok) {
    return buildJsonResponse({ error: validated.error }, 400, corsHeaders)
  }

  const data = validated.data
  const now = new Date().toISOString()

  let runResult: D1RunResult
  try {
    runResult = await db
      .prepare(
        `UPDATE properties SET
          code = ?, title = ?, headline = ?, type = ?, purpose = ?,
          neighborhood = ?, city = ?, state = ?, area_m2 = ?,
          built_area_m2 = ?, land_area_m2 = ?, suites = ?, bedrooms = ?,
          bathrooms = ?, parking_spaces = ?, furnished_status = ?, iptu = ?,
          price = ?, images = ?, videos = ?, description = ?, latitude = ?, longitude = ?,
          is_hidden = ?, updated_at = ?
        WHERE id = ?`,
      )
      .bind(
        data.code,
        data.title,
        data.headline ?? null,
        data.type,
        data.purpose,
        data.neighborhood,
        data.city,
        data.state,
        data.areaM2,
        data.builtAreaM2 ?? null,
        data.landAreaM2 ?? null,
        data.suites ?? null,
        data.bedrooms,
        data.bathrooms,
        data.parkingSpaces,
        data.furnishedStatus ?? null,
        data.iptu ?? null,
        data.price,
        JSON.stringify(data.images),
        JSON.stringify(data.videos),
        data.description ?? null,
        data.latitude ?? null,
        data.longitude ?? null,
        data.isHidden ? 1 : 0,
        now,
        id,
      )
      .run()
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return buildJsonResponse({ error: DUPLICATE_CODE_MESSAGE }, 409, corsHeaders)
    }
    throw error
  }

  if ((runResult.meta?.changes ?? 0) === 0) {
    return buildJsonResponse({ error: 'Imóvel não encontrado.' }, 404, corsHeaders)
  }

  await purgePublicCache(requestUrl)
  const updated = await db
    .prepare('SELECT * FROM properties WHERE id = ?')
    .bind(id)
    .first<PropertyRow>()

  return buildJsonResponse(
    updated ? mapRowToProperty(updated) : { id, ...data },
    200,
    corsHeaders,
    'no-store',
  )
}

export async function handleDeleteProperty(
  id: string,
  requestUrl: URL,
  db: D1DatabaseLike,
  corsHeaders: Headers,
): Promise<Response> {
  const result = await db
    .prepare('DELETE FROM properties WHERE id = ?')
    .bind(id)
    .run()

  if ((result.meta?.changes ?? 0) === 0) {
    return buildJsonResponse({ error: 'Imóvel não encontrado.' }, 404, corsHeaders)
  }

  await purgePublicCache(requestUrl)
  return buildJsonResponse({ deleted: true }, 200, corsHeaders, 'no-store')
}
