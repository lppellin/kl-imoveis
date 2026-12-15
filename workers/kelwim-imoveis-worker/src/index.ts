import {
  handleCreateProperty,
  handleDeleteProperty,
  handleListAdminProperties,
  handleListPublicProperties,
  handleUpdateProperty,
  type D1DatabaseLike,
} from './properties'
import {
  applySeoToHtml,
  handleRobotsTxt,
  handleSitemapXml,
  isSpaHtmlRoute,
  normalizeSiteUrl,
  resolveRouteSeo,
} from './seo'

export interface R2PutOptions {
  httpMetadata?: {
    contentType?: string
    cacheControl?: string
  }
}

export interface R2BucketLike {
  put(key: string, value: ArrayBuffer, options?: R2PutOptions): Promise<unknown>
  delete(keys: string | string[]): Promise<void>
}

export interface RateLimitLike {
  limit(options: { key: string }): Promise<{ success: boolean }>
}

export interface WorkerEnv {
  BUCKET: R2BucketLike
  DB: D1DatabaseLike
  ASSETS?: { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> }
  LOGIN_RATE_LIMITER?: RateLimitLike
  ADMIN_USER: string
  ADMIN_PASS: string
  AUTH_SECRET: string
  PUBLIC_BASE_URL: string
  ALLOWED_ORIGINS?: string
  SITE_URL?: string
  GA_MEASUREMENT_ID?: string
}

export const TOKEN_TTL_SECONDS = 86_400 // 24 hours
const MAX_UPLOAD_BYTES = 1_572_864 // 1.5 MB
const MAX_VIDEO_UPLOAD_BYTES = 36_700_160 // 35 MB
const MAX_DELETE_IMAGE_URLS = 100
const MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/')
    const padLength = (4 - (padded.length % 4)) % 4
    const binary = atob(padded + '='.repeat(padLength))
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i]
  }
  return diff === 0
}

async function constantTimeStringEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ])
  return constantTimeEqual(new Uint8Array(hashA), new Uint8Array(hashB))
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
}

async function signToken(username: string, secret: string): Promise<{ token: string; expiresAt: number }> {
  const iat = Math.floor(Date.now() / 1000)
  const exp = iat + TOKEN_TTL_SECONDS
  const payloadB64 = toBase64Url(encoder.encode(JSON.stringify({ sub: username, iat, exp })))
  const key = await importHmacKey(secret)
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64))
  return {
    token: `${payloadB64}.${toBase64Url(new Uint8Array(signature))}`,
    expiresAt: exp * 1000,
  }
}

async function verifyToken(token: string, secret: string): Promise<boolean> {
  const parts = token.split('.')
  if (parts.length !== 2) return false
  const [payloadB64, sigB64] = parts
  const providedSig = fromBase64Url(sigB64)
  if (!providedSig) return false

  const key = await importHmacKey(secret)
  const expectedSig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64)),
  )
  if (!constantTimeEqual(providedSig, expectedSig)) return false

  const payloadBytes = fromBase64Url(payloadB64)
  if (!payloadBytes) return false
  try {
    const payload = JSON.parse(decoder.decode(payloadBytes)) as { exp?: number }
    return typeof payload.exp === 'number' && payload.exp > Math.floor(Date.now() / 1000)
  } catch {
    return false
  }
}

function buildCorsHeaders(request: Request, env: WorkerEnv): Headers {
  const headers = new Headers()
  const origin = request.headers.get('Origin')
  if (!origin) return headers

  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

  if (allowed.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    headers.set('Access-Control-Max-Age', '86400')
    headers.set('Vary', 'Origin')
  }
  return headers
}

function jsonResponse(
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

function matchesImageMagicBytes(bytes: Uint8Array, ext: string): boolean {
  if (ext === 'webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    )
  }
  if (ext === 'jpg') {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (ext === 'png') {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    )
  }
  return false
}

function matchesMp4MagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  )
}

async function isAuthorized(request: Request, env: WorkerEnv): Promise<boolean> {
  const header = request.headers.get('Authorization') ?? ''
  if (!header.startsWith('Bearer ')) return false
  const token = header.slice('Bearer '.length).trim()
  if (!token || !env.AUTH_SECRET) return false
  return verifyToken(token, env.AUTH_SECRET)
}

function buildObjectKey(extension: string, prefix = 'properties'): string {
  const now = new Date()
  const year = String(now.getUTCFullYear())
  const month = String(now.getUTCMonth() + 1).padStart(2, '0')
  return `${prefix}/${year}/${month}/${crypto.randomUUID()}.${extension}`
}

function buildVideoObjectKey(): string {
  return buildObjectKey('mp4', 'properties/videos')
}

function extractOwnedKeys(urls: string[], publicBaseUrl: string): string[] {
  const trimmedBase = publicBaseUrl.replace(/\/+$/, '')
  if (!trimmedBase) return []
  const normalizedBase = `${trimmedBase}/`
  const keys: string[] = []
  for (const item of urls) {
    if (typeof item !== 'string' || !item.startsWith(normalizedBase)) continue
    const key = item.slice(normalizedBase.length)
    if (!key || !key.startsWith('properties/') || key.includes('..') || key.startsWith('/')) {
      continue
    }
    keys.push(key)
  }
  return keys
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const corsHeaders = buildCorsHeaders(request, env)
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    try {
      const url = new URL(request.url)

      if (url.pathname === '/auth/login' && request.method === 'POST') {
        if (env.LOGIN_RATE_LIMITER) {
          const clientIp = request.headers.get('CF-Connecting-IP') ?? 'unknown'
          const { success } = await env.LOGIN_RATE_LIMITER.limit({ key: `login:${clientIp}` })
          if (!success) {
            return jsonResponse(
              { error: 'Muitas tentativas de login. Aguarde um minuto.' },
              429,
              corsHeaders,
              'no-store',
            )
          }
        }

        let payload: { username?: unknown; password?: unknown }
        try {
          payload = (await request.json()) as { username?: unknown; password?: unknown }
        } catch {
          return jsonResponse({ error: 'Credenciais inválidas.' }, 401, corsHeaders, 'no-store')
        }

        const expectedUser = (env.ADMIN_USER ?? '').trim()
        const expectedPass = env.ADMIN_PASS ?? ''
        const username = typeof payload.username === 'string' ? payload.username.trim() : ''
        const password = typeof payload.password === 'string' ? payload.password : ''

        const [userOk, passOk] = await Promise.all([
          constantTimeStringEqual(username, expectedUser),
          constantTimeStringEqual(password, expectedPass),
        ])

        if (!expectedUser || !expectedPass || !env.AUTH_SECRET || !userOk || !passOk) {
          return jsonResponse({ error: 'Usuário ou senha inválidos.' }, 401, corsHeaders, 'no-store')
        }

        const session = await signToken(username, env.AUTH_SECRET)
        return jsonResponse(session, 200, corsHeaders, 'no-store')
      }

      if (url.pathname === '/images' && request.method === 'POST') {
        if (!(await isAuthorized(request, env))) {
          return jsonResponse({ error: 'Sessão expirada ou não autorizada.' }, 401, corsHeaders)
        }

        let formData: FormData
        try {
          formData = await request.formData()
        } catch {
          return jsonResponse({ error: 'Envie o arquivo via multipart/form-data.' }, 400, corsHeaders)
        }

        const file = formData.get('file')
        if (!(file instanceof File)) {
          return jsonResponse({ error: 'Campo "file" é obrigatório.' }, 400, corsHeaders)
        }

        const ext = MIME_TO_EXT[file.type]
        if (!ext) {
          return jsonResponse(
            { error: 'Formato não suportado. Envie imagens WebP, JPG ou PNG.' },
            415,
            corsHeaders,
          )
        }

        if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
          return jsonResponse(
            { error: 'Imagem excede o limite permitido de 1,5 MB.' },
            413,
            corsHeaders,
          )
        }

        const buffer = await file.arrayBuffer()
        if (!matchesImageMagicBytes(new Uint8Array(buffer), ext)) {
          return jsonResponse(
            { error: 'Conteúdo do arquivo não corresponde ao formato de imagem informado.' },
            415,
            corsHeaders,
          )
        }

        const key = buildObjectKey(ext)
        await env.BUCKET.put(key, buffer, {
          httpMetadata: {
            contentType: file.type,
            cacheControl: 'public, max-age=31536000, immutable',
          },
        })

        const publicBase = env.PUBLIC_BASE_URL.replace(/\/+$/, '')
        return jsonResponse({ key, url: `${publicBase}/${key}` }, 201, corsHeaders)
      }

      if (url.pathname === '/videos' && request.method === 'POST') {
        if (!(await isAuthorized(request, env))) {
          return jsonResponse({ error: 'Sessão expirada ou não autorizada.' }, 401, corsHeaders)
        }

        let formData: FormData
        try {
          formData = await request.formData()
        } catch {
          return jsonResponse({ error: 'Envie o arquivo via multipart/form-data.' }, 400, corsHeaders)
        }

        const file = formData.get('file')
        if (!(file instanceof File)) {
          return jsonResponse({ error: 'Campo "file" é obrigatório.' }, 400, corsHeaders)
        }

        if (file.type !== 'video/mp4') {
          return jsonResponse(
            { error: 'Formato não suportado. Envie vídeos MP4.' },
            415,
            corsHeaders,
          )
        }

        if (file.size <= 0 || file.size > MAX_VIDEO_UPLOAD_BYTES) {
          return jsonResponse(
            { error: 'Vídeo excede o limite permitido de 35 MB.' },
            413,
            corsHeaders,
          )
        }

        const buffer = await file.arrayBuffer()
        if (!matchesMp4MagicBytes(new Uint8Array(buffer))) {
          return jsonResponse(
            { error: 'Conteúdo do arquivo não corresponde ao formato MP4 informado.' },
            415,
            corsHeaders,
          )
        }

        const key = buildVideoObjectKey()
        await env.BUCKET.put(key, buffer, {
          httpMetadata: {
            contentType: 'video/mp4',
            cacheControl: 'public, max-age=31536000, immutable',
          },
        })

        const publicBase = env.PUBLIC_BASE_URL.replace(/\/+$/, '')
        return jsonResponse({ key, url: `${publicBase}/${key}` }, 201, corsHeaders)
      }

      if (url.pathname === '/images' && request.method === 'DELETE') {
        if (!(await isAuthorized(request, env))) {
          return jsonResponse({ error: 'Sessão expirada ou não autorizada.' }, 401, corsHeaders)
        }

        let payload: { urls?: unknown }
        try {
          payload = (await request.json()) as { urls?: unknown }
        } catch {
          return jsonResponse({ error: 'Payload JSON inválido.' }, 400, corsHeaders)
        }

        if (!Array.isArray(payload.urls)) {
          return jsonResponse({ error: 'Campo "urls" deve ser um array.' }, 400, corsHeaders)
        }
        if (payload.urls.length > MAX_DELETE_IMAGE_URLS) {
          return jsonResponse(
            { error: `Limite máximo de ${MAX_DELETE_IMAGE_URLS} URLs por requisição.` },
            400,
            corsHeaders,
          )
        }

        const keys = extractOwnedKeys(payload.urls, env.PUBLIC_BASE_URL)
        if (keys.length > 0) {
          await env.BUCKET.delete(keys)
        }
        return jsonResponse({ deleted: keys.length }, 200, corsHeaders)
      }

      if (url.pathname === '/properties' && request.method === 'GET') {
        return await handleListPublicProperties(url, env.DB, corsHeaders)
      }

      if (url.pathname === '/admin/properties' && request.method === 'GET') {
        if (!(await isAuthorized(request, env))) {
          return jsonResponse({ error: 'Sessão expirada ou não autorizada.' }, 401, corsHeaders)
        }
        return await handleListAdminProperties(env.DB, corsHeaders)
      }

      if (url.pathname === '/properties' && request.method === 'POST') {
        if (!(await isAuthorized(request, env))) {
          return jsonResponse({ error: 'Sessão expirada ou não autorizada.' }, 401, corsHeaders)
        }
        return await handleCreateProperty(request, url, env.DB, corsHeaders)
      }

      const propertyIdMatch = /^\/properties\/([^/]+)$/.exec(url.pathname)
      if (propertyIdMatch && (request.method === 'PUT' || request.method === 'DELETE')) {
        if (!(await isAuthorized(request, env))) {
          return jsonResponse({ error: 'Sessão expirada ou não autorizada.' }, 401, corsHeaders)
        }
        let id: string
        try {
          id = decodeURIComponent(propertyIdMatch[1])
        } catch {
          return jsonResponse({ error: 'Identificador de imóvel inválido.' }, 400, corsHeaders)
        }
        if (request.method === 'PUT') {
          return await handleUpdateProperty(id, request, url, env.DB, corsHeaders)
        }
        return await handleDeleteProperty(id, url, env.DB, corsHeaders)
      }

      if (request.method === 'GET' || request.method === 'HEAD') {
        const siteUrl = normalizeSiteUrl(env.SITE_URL, url.origin)

        if (url.pathname === '/robots.txt') {
          return handleRobotsTxt(siteUrl)
        }

        if (url.pathname === '/sitemap.xml') {
          return await handleSitemapXml(env.DB, siteUrl)
        }

        const acceptsHtml = (request.headers.get('Accept') ?? '').includes('text/html')
        if (env.ASSETS && (isSpaHtmlRoute(url.pathname) || acceptsHtml)) {
          const assetResponse = await env.ASSETS.fetch(
            new Request(new URL('/index.html', url.origin)),
          )
          if (!assetResponse.ok) {
            return assetResponse
          }
          const meta = await resolveRouteSeo(url, siteUrl, env.DB)
          return applySeoToHtml(assetResponse, meta, env.GA_MEASUREMENT_ID)
        }
      }

      return jsonResponse({ error: 'Rota não encontrada.' }, 404, corsHeaders)
    } catch {
      return jsonResponse({ error: 'Erro interno do servidor.' }, 500, corsHeaders, 'no-store')
    }
  },
}
