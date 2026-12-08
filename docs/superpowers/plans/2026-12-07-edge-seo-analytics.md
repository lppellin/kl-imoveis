# Edge SEO, Static Assets & GA4 Analytics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve the Vite SPA and existing D1/R2 API from a single Cloudflare Worker (`kelwim-imoveis-worker`) with D1-backed Edge SEO (`HTMLRewriter`, Open Graph, JSON-LD, `/sitemap.xml`, `/robots.txt`, real `404`), conditional GA4 analytics, and crawlable `<a href>` navigation links.

**Architecture:** `kelwim-imoveis-worker` binds `dist/` via Cloudflare Workers Static Assets (`ASSETS`), letting static files bypass the Worker while routing API, `/robots.txt`, `/sitemap.xml`, and SPA HTML paths through the Worker. A dedicated `seo.ts` module resolves per-route metadata from D1 and transforms `/index.html` using `HTMLRewriter` (with a deterministic HTML fallback for Node Vitest). On the frontend, `src/lib/api.ts` adds same-origin support (`VITE_API_URL="/"`), `src/lib/analytics.ts` wraps `window.gtag` for SPA `page_view`/`view_item`/`generate_lead` events, `App.tsx` keeps `document.title` synchronized, and `Header`/`Footer` expose `<a href="/imoveis?purpose=...">` links.

**Tech Stack:** TypeScript, React 19, Vite 8, Vitest 5, Cloudflare Workers (`wrangler` v4, Static Assets, `HTMLRewriter`, D1 SQLite, R2).

**Spec:** `docs/superpowers/specs/2026-12-07-edge-seo-analytics-design.md`

## Global Constraints

- Production domain: `https://kelwimlongoimoveis.com.br` (configured via `SITE_URL` in `wrangler.toml`, fallback `url.origin`).
- Must stay within Cloudflare Workers Free tier limits (10 ms CPU/request, static assets bypass Worker).
- Zero new npm dependencies in root `package.json` or `workers/kelwim-imoveis-worker/package.json`.
- `GA_MEASUREMENT_ID` defaults to `""` in `wrangler.toml`; GA4 snippet is injected only when `GA_MEASUREMENT_ID` matches `/^G-[A-Z0-9]+$/i` and uses `send_page_view: false`.
- All D1-sourced strings must be HTML/XML escaped; JSON-LD must escape `<` as `\u003c`.
- Never alter existing visual design or styling of UI components.
- Preserve existing API behavior, CORS for `http://localhost:5173`, and local mock fallback when `VITE_API_URL` is unset.

---

## File Structure

- **Create:** `workers/kelwim-imoveis-worker/src/seo.ts` — Pure SEO metadata/JSON-LD/sitemap/robots builders + `HTMLRewriter`/HTML response handlers.
- **Create:** `workers/kelwim-imoveis-worker/src/seo.test.ts` — Unit tests for `seo.ts`.
- **Modify:** `workers/kelwim-imoveis-worker/wrangler.toml` — Add `[assets]`, `SITE_URL`, `GA_MEASUREMENT_ID`.
- **Modify:** `workers/kelwim-imoveis-worker/src/index.ts` — Extend `WorkerEnv` and route `/robots.txt`, `/sitemap.xml`, and SPA HTML routes to `seo.ts`.
- **Modify:** `workers/kelwim-imoveis-worker/src/index.test.ts` — Integration tests for Worker SEO/HTML/404 routes.
- **Delete:** `public/_redirects` — Cloudflare Pages-only file replaced by Workers Static Assets.
- **Modify:** `src/lib/api.ts` — Support `VITE_API_URL="/"` for same-origin production requests.
- **Modify:** `src/utils/adminAuth.test.ts` — Add test coverage for `VITE_API_URL="/"`.
- **Create:** `src/lib/analytics.ts` — Safe `window.gtag` wrapper (`trackPageView`, `trackPropertyView`, `trackWhatsAppClick`).
- **Create:** `src/lib/analytics.test.ts` — Unit tests for `src/lib/analytics.ts`.
- **Modify:** `src/App.tsx` — Synchronize `document.title` and invoke `trackPageView` / `trackPropertyView`.
- **Modify:** `src/components/Header.tsx` — Convert "Comprar" and "Alugar" buttons to crawlable `<a href="/imoveis?purpose=...">` links and track WhatsApp clicks.
- **Modify:** `src/components/Footer.tsx` — Convert "Comprar" and "Alugar" buttons to crawlable `<a href="/imoveis?purpose=...">` links and track WhatsApp clicks.
- **Modify:** `src/components/PropertyDetails.tsx` — Track WhatsApp clicks with `trackWhatsAppClick`.
- **Modify:** `src/components/SellRentCta.tsx` — Track WhatsApp clicks with `trackWhatsAppClick`.

---

### Task 1: Worker Edge SEO Module (`seo.ts`)

**Files:**
- Create: `workers/kelwim-imoveis-worker/src/seo.ts`
- Test: `workers/kelwim-imoveis-worker/src/seo.test.ts`

**Interfaces:**
- Consumes: `D1DatabaseLike`, `PropertyRow` from `./properties`.
- Produces (exported from `workers/kelwim-imoveis-worker/src/seo.ts`):
  - `export interface SeoMeta { title: string; description: string; canonical: string; robots: string; ogType: 'website' | 'article'; ogImage: string; jsonLd?: Record<string, unknown>; status: number; cacheControl: string }`
  - `export function normalizeSiteUrl(siteUrl: string | undefined, fallbackOrigin: string): string`
  - `export function isValidGaId(gaId: string | undefined): gaId is string`
  - `export function resolveRouteSeo(url: URL, siteUrl: string, db: D1DatabaseLike): Promise<SeoMeta>`
  - `export function applySeoToHtml(htmlResponse: Response, meta: SeoMeta, gaMeasurementId?: string): Response`
  - `export function handleRobotsTxt(siteUrl: string): Response`
  - `export function handleSitemapXml(db: D1DatabaseLike, siteUrl: string): Promise<Response>`
  - `export function isSpaHtmlRoute(pathname: string): boolean`

- [ ] **Step 1: Write the failing unit tests in `workers/kelwim-imoveis-worker/src/seo.test.ts`**

```ts
// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { D1DatabaseLike, PropertyRow } from './properties'
import {
  applySeoToHtml,
  handleRobotsTxt,
  handleSitemapXml,
  isSpaHtmlRoute,
  normalizeSiteUrl,
  resolveRouteSeo,
} from './seo'

const SITE_URL = 'https://kelwimlongoimoveis.com.br'

function makeRow(overrides: Partial<PropertyRow> = {}): PropertyRow {
  return {
    id: 'prop-1',
    code: 'KL-101',
    title: 'Apartamento Frente Mar',
    headline: 'Apartamento 3 Suítes Frente Mar',
    type: 'Apartamento',
    purpose: 'Venda',
    neighborhood: 'Centro',
    city: 'Balneário Camboriú',
    state: 'SC',
    area_m2: 145,
    built_area_m2: 145,
    land_area_m2: null,
    suites: 3,
    bedrooms: 3,
    bathrooms: 4,
    parking_spaces: 2,
    furnished_status: 'Mobiliado',
    iptu: 3200,
    price: 2450000,
    images: JSON.stringify(['https://pub.r2.dev/properties/foto1.webp']),
    description: 'Amplo apartamento com vista panorâmica.',
    latitude: -26.9906,
    longitude: -48.6348,
    is_hidden: 0,
    created_at: '2026-12-01T10:00:00.000Z',
    updated_at: '2026-12-05T15:30:00.000Z',
    ...overrides,
  }
}

function createMockDb(rows: PropertyRow[], options?: { fail?: boolean }): D1DatabaseLike {
  return {
    prepare(sql: string) {
      let bindings: unknown[] = []
      const upper = sql.replace(/\s+/g, ' ').trim().toUpperCase()
      const stmt = {
        bind(...values: unknown[]) {
          bindings = values
          return stmt
        },
        async all<T = unknown>() {
          if (options?.fail) throw new Error('D1 unavailable')
          const visible = rows.filter((r) => r.is_hidden === 0)
          return { results: visible as T[] }
        },
        async first<T = unknown>() {
          if (options?.fail) throw new Error('D1 unavailable')
          if (upper.includes('WHERE CODE = ?')) {
            const code = String(bindings[0])
            const found = rows.find((r) => r.code === code && r.is_hidden === 0)
            return (found ?? null) as T | null
          }
          return null
        },
        async run() {
          return { success: true }
        },
      }
      return stmt
    },
  }
}

const SAMPLE_HTML = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="description" content="Descrição padrão" />
    <title>Kelwim Longo Imóveis — Encontre seu imóvel</title>
  </head>
  <body><div id="root"></div></body>
</html>`

describe('seo.ts', () => {
  it('normalizes SITE_URL and identifies SPA HTML routes', () => {
    expect(normalizeSiteUrl('https://kelwimlongoimoveis.com.br///', 'http://localhost:8787')).toBe(
      SITE_URL,
    )
    expect(normalizeSiteUrl('', 'http://localhost:8787')).toBe('http://localhost:8787')
    expect(isSpaHtmlRoute('/')).toBe(true)
    expect(isSpaHtmlRoute('/imoveis')).toBe(true)
    expect(isSpaHtmlRoute('/imovel/KL-101')).toBe(true)
    expect(isSpaHtmlRoute('/favoritos')).toBe(true)
    expect(isSpaHtmlRoute('/admin')).toBe(true)
    expect(isSpaHtmlRoute('/admin/novo')).toBe(true)
    expect(isSpaHtmlRoute('/properties')).toBe(false)
    expect(isSpaHtmlRoute('/desconhecida')).toBe(false)
  })

  it('resolves home metadata with RealEstateAgent JSON-LD', async () => {
    const db = createMockDb([])
    const meta = await resolveRouteSeo(new URL(`${SITE_URL}/`), SITE_URL, db)
    expect(meta.status).toBe(200)
    expect(meta.canonical).toBe(`${SITE_URL}/`)
    expect(meta.robots).toBe('index, follow')
    expect(meta.ogImage).toBe(`${SITE_URL}/logo-kelwim.png`)
    expect(meta.jsonLd?.['@type']).toBe('RealEstateAgent')
  })

  it('resolves /imoveis metadata from filters and omits sort from canonical', async () => {
    const db = createMockDb([])
    const meta = await resolveRouteSeo(
      new URL(`${SITE_URL}/imoveis?purpose=Venda&type=Apartamento&city=Itapema&sort=price-asc`),
      SITE_URL,
      db,
    )
    expect(meta.status).toBe(200)
    expect(meta.title).toContain('Apartamento')
    expect(meta.title).toContain('Itapema')
    expect(meta.canonical).toBe(`${SITE_URL}/imoveis?purpose=Venda&type=Apartamento&city=Itapema`)
    expect(meta.jsonLd?.['@type']).toBe('CollectionPage')
  })

  it('resolves /imovel/:code from D1 with cover image and RealEstateListing JSON-LD', async () => {
    const db = createMockDb([makeRow()])
    const meta = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/KL-101`), SITE_URL, db)
    expect(meta.status).toBe(200)
    expect(meta.ogType).toBe('article')
    expect(meta.title).toBe('Apartamento 3 Suítes Frente Mar — Centro, Balneário Camboriú | Kelwim Longo Imóveis')
    expect(meta.ogImage).toBe('https://pub.r2.dev/properties/foto1.webp')
    expect(meta.canonical).toBe(`${SITE_URL}/imovel/KL-101`)
    expect(meta.jsonLd?.['@type']).toBe('RealEstateListing')
  })

  it('returns 404 + noindex when property is missing or hidden', async () => {
    const db = createMockDb([makeRow({ code: 'KL-HIDDEN', is_hidden: 1 })])
    const missing = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/NAO-EXISTE`), SITE_URL, db)
    expect(missing.status).toBe(404)
    expect(missing.robots).toBe('noindex, nofollow')
    expect(missing.jsonLd).toBeUndefined()

    const hidden = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/KL-HIDDEN`), SITE_URL, db)
    expect(hidden.status).toBe(404)
    expect(hidden.robots).toBe('noindex, nofollow')
  })

  it('marks /favoritos and /admin as noindex, nofollow with private no-store cache', async () => {
    const db = createMockDb([])
    for (const path of ['/favoritos', '/admin']) {
      const meta = await resolveRouteSeo(new URL(`${SITE_URL}${path}`), SITE_URL, db)
      expect(meta.status).toBe(200)
      expect(meta.robots).toBe('noindex, nofollow')
      expect(meta.cacheControl).toBe('private, no-store')
    }
  })

  it('degrades gracefully to status 200 default metadata when D1 throws on /imovel/:code', async () => {
    const db = createMockDb([], { fail: true })
    const meta = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/KL-101`), SITE_URL, db)
    expect(meta.status).toBe(200)
    expect(meta.cacheControl).toBe('private, no-store')
  })

  it('injects escaped meta tags, JSON-LD, and conditional GA4 into HTML', async () => {
    const db = createMockDb([
      makeRow({
        headline: 'Casa "Top" </script><script>alert(1)</script>',
        description: 'Vista & conforto "únicos"',
      }),
    ])
    const meta = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/KL-101`), SITE_URL, db)

    const withGa = applySeoToHtml(
      new Response(SAMPLE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      meta,
      'G-ABC123XYZ',
    )
    const htmlWithGa = await withGa.text()
    expect(withGa.status).toBe(200)
    expect(htmlWithGa).toContain('<link rel="canonical" href="https://kelwimlongoimoveis.com.br/imovel/KL-101" />')
    expect(htmlWithGa).toContain('og:image')
    expect(htmlWithGa).toContain('application/ld+json')
    expect(htmlWithGa).not.toContain('</script><script>alert(1)')
    expect(htmlWithGa).toContain('https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ')
    expect(htmlWithGa).toContain('send_page_view:false')

    const withoutGa = applySeoToHtml(
      new Response(SAMPLE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      meta,
      '',
    )
    expect(await withoutGa.text()).not.toContain('googletagmanager.com')
  })

  it('serves robots.txt with Sitemap and Disallow rules', async () => {
    const res = handleRobotsTxt(SITE_URL)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('text/plain')
    const text = await res.text()
    expect(text).toContain('Disallow: /admin')
    expect(text).toContain('Disallow: /favoritos')
    expect(text).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
  })

  it('generates sitemap.xml with only visible properties and returns 503 on D1 failure', async () => {
    const db = createMockDb([
      makeRow({ code: 'KL-101', is_hidden: 0, updated_at: '2026-12-05T15:30:00.000Z' }),
      makeRow({ id: 'prop-2', code: 'KL-HIDDEN', is_hidden: 1 }),
    ])
    const res = await handleSitemapXml(db, SITE_URL)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toContain('application/xml')
    const xml = await res.text()
    expect(xml).toContain(`<loc>${SITE_URL}/</loc>`)
    expect(xml).toContain(`<loc>${SITE_URL}/imoveis?purpose=Venda</loc>`)
    expect(xml).toContain(`<loc>${SITE_URL}/imovel/KL-101</loc>`)
    expect(xml).toContain('<lastmod>2026-12-05</lastmod>')
    expect(xml).not.toContain('KL-HIDDEN')

    const failRes = await handleSitemapXml(createMockDb([], { fail: true }), SITE_URL)
    expect(failRes.status).toBe(503)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run workers/kelwim-imoveis-worker/src/seo.test.ts`
Expected: FAIL with module `./seo` not found.

- [ ] **Step 3: Implement `workers/kelwim-imoveis-worker/src/seo.ts`**

```ts
import type { D1DatabaseLike, PropertyRow } from './properties'

export interface SeoMeta {
  title: string
  description: string
  canonical: string
  robots: string
  ogType: 'website' | 'article'
  ogImage: string
  jsonLd?: Record<string, unknown>
  status: number
  cacheControl: string
}

const BRAND_NAME = 'Kelwim Longo Imóveis'
const DEFAULT_TITLE = 'Kelwim Longo Imóveis — Encontre seu imóvel'
const DEFAULT_DESCRIPTION =
  'Kelwim Longo Corretor de Imóveis (CRECI 63221) — Casas, apartamentos e terrenos para comprar ou alugar em Santa Catarina com atendimento direto e sem complicação.'
const PUBLIC_HTML_CACHE = 'public, max-age=0, s-maxage=300, stale-while-revalidate=600'
const PRIVATE_HTML_CACHE = 'private, no-store'
const GA_ID_REGEX = /^G-[A-Z0-9]+$/i

export function normalizeSiteUrl(siteUrl: string | undefined, fallbackOrigin: string): string {
  const raw = (siteUrl ?? '').trim() || fallbackOrigin.trim()
  return raw.replace(/\/+$/, '')
}

export function isValidGaId(gaId: string | undefined): gaId is string {
  return typeof gaId === 'string' && GA_ID_REGEX.test(gaId.trim())
}

export function isSpaHtmlRoute(pathname: string): boolean {
  return (
    pathname === '/' ||
    /^\/imoveis\/?$/i.test(pathname) ||
    /^\/imovel\/[^/]+\/?$/i.test(pathname) ||
    /^\/favoritos\/?$/i.test(pathname) ||
    /^\/admin(\/|$)/i.test(pathname)
  )
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeHtmlText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

function formatPriceBrl(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}

function parseFirstImage(rawImages: string, fallbackImage: string): string {
  try {
    const parsed = JSON.parse(rawImages)
    if (Array.isArray(parsed)) {
      const first = parsed.find((item): item is string => typeof item === 'string' && item.trim().length > 0)
      if (first) return first.trim()
    }
  } catch {
    // Ignore malformed JSON and use fallback image
  }
  return fallbackImage
}

function buildListingsSeo(url: URL, siteUrl: string, defaultImage: string): SeoMeta {
  const purpose = url.searchParams.get('purpose')?.trim() || ''
  const type = url.searchParams.get('type')?.trim() || ''
  const city = url.searchParams.get('city')?.trim() || ''
  const neighborhood = url.searchParams.get('neighborhood')?.trim() || ''

  const canonicalParams = new URLSearchParams()
  if (purpose) canonicalParams.set('purpose', purpose)
  if (type) canonicalParams.set('type', type)
  if (city) canonicalParams.set('city', city)
  if (neighborhood) canonicalParams.set('neighborhood', neighborhood)
  const canonicalQuery = canonicalParams.toString()
  const canonical = `${siteUrl}/imoveis${canonicalQuery ? `?${canonicalQuery}` : ''}`

  const parts: string[] = []
  parts.push(type || 'Imóveis')
  if (purpose === 'Venda') parts.push('à venda')
  else if (purpose === 'Aluguel') parts.push('para alugar')
  if (neighborhood && city) parts.push(`em ${neighborhood}, ${city}`)
  else if (city) parts.push(`em ${city}`)
  else if (neighborhood) parts.push(`em ${neighborhood}`)

  const heading = parts.length === 1 ? 'Imóveis à venda e para alugar' : parts.join(' ')
  const title = `${heading} | ${BRAND_NAME}`
  const description = `Explore ${heading.toLowerCase()} com a ${BRAND_NAME} (CRECI 63221). Atendimento direto e transparente em Santa Catarina.`

  return {
    title,
    description,
    canonical,
    robots: 'index, follow',
    ogType: 'website',
    ogImage: defaultImage,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: heading,
      description,
      url: canonical,
    },
    status: 200,
    cacheControl: PUBLIC_HTML_CACHE,
  }
}

function buildPropertySeo(row: PropertyRow, siteUrl: string, defaultImage: string): SeoMeta {
  const displayTitle = (row.headline && row.headline.trim()) || row.title
  const canonical = `${siteUrl}/imovel/${encodeURIComponent(row.code)}`
  const ogImage = parseFirstImage(row.images, defaultImage)
  const purposeLabel = row.purpose === 'Aluguel' ? 'aluguel' : 'venda'
  const priceLabel = `${formatPriceBrl(row.price)}${row.purpose === 'Aluguel' ? '/mês' : ''}`
  const roomsText =
    row.suites && row.suites > 0
      ? `${row.suites} ${row.suites === 1 ? 'suíte' : 'suítes'}`
      : row.bedrooms > 0
        ? `${row.bedrooms} ${row.bedrooms === 1 ? 'quarto' : 'quartos'}`
        : ''
  const summaryParts = [
    `${row.type} para ${purposeLabel} em ${row.neighborhood}, ${row.city} - ${row.state}.`,
    `${priceLabel}, ${row.area_m2} m²${roomsText ? `, ${roomsText}` : ''}.`,
    `Código ${row.code}.`,
  ]
  const description = summaryParts.join(' ')

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: displayTitle,
    description: row.description?.trim() || description,
    url: canonical,
    image: ogImage,
    datePosted: row.created_at,
    offers: {
      '@type': 'Offer',
      price: row.price,
      priceCurrency: 'BRL',
      availability: 'https://schema.org/InStock',
      url: canonical,
    },
    address: {
      '@type': 'PostalAddress',
      addressLocality: row.city,
      addressRegion: row.state,
      streetAddress: row.neighborhood,
      addressCountry: 'BR',
    },
    floorSize: {
      '@type': 'QuantitativeValue',
      value: row.area_m2,
      unitCode: 'MTK',
    },
  }

  if (row.bedrooms > 0) {
    jsonLd.numberOfRooms = row.bedrooms
  }
  if (typeof row.latitude === 'number' && typeof row.longitude === 'number') {
    jsonLd.geo = {
      '@type': 'GeoCoordinates',
      latitude: row.latitude,
      longitude: row.longitude,
    }
  }

  return {
    title: `${displayTitle} — ${row.neighborhood}, ${row.city} | ${BRAND_NAME}`,
    description,
    canonical,
    robots: 'index, follow',
    ogType: 'article',
    ogImage,
    jsonLd,
    status: 200,
    cacheControl: PUBLIC_HTML_CACHE,
  }
}

export async function resolveRouteSeo(
  url: URL,
  siteUrl: string,
  db: D1DatabaseLike,
): Promise<SeoMeta> {
  const defaultImage = `${siteUrl}/logo-kelwim.png`
  const { pathname } = url

  if (pathname === '/') {
    return {
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      canonical: `${siteUrl}/`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: defaultImage,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'RealEstateAgent',
        name: BRAND_NAME,
        description: DEFAULT_DESCRIPTION,
        url: `${siteUrl}/`,
        logo: defaultImage,
        areaServed: 'Santa Catarina, BR',
      },
      status: 200,
      cacheControl: PUBLIC_HTML_CACHE,
    }
  }

  if (/^\/imoveis\/?$/i.test(pathname)) {
    return buildListingsSeo(url, siteUrl, defaultImage)
  }

  const propertyMatch = /^\/imovel\/([^/]+)\/?$/i.exec(pathname)
  if (propertyMatch) {
    const code = decodeURIComponent(propertyMatch[1])
    try {
      const row = await db
        .prepare('SELECT * FROM properties WHERE code = ? AND is_hidden = 0 LIMIT 1')
        .bind(code)
        .first<PropertyRow>()
      if (!row) {
        return {
          title: `Imóvel não encontrado | ${BRAND_NAME}`,
          description: `Este imóvel não está mais disponível no catálogo da ${BRAND_NAME}.`,
          canonical: `${siteUrl}/imovel/${encodeURIComponent(code)}`,
          robots: 'noindex, nofollow',
          ogType: 'website',
          ogImage: defaultImage,
          status: 404,
          cacheControl: PRIVATE_HTML_CACHE,
        }
      }
      return buildPropertySeo(row, siteUrl, defaultImage)
    } catch {
      return {
        title: DEFAULT_TITLE,
        description: DEFAULT_DESCRIPTION,
        canonical: `${siteUrl}/imovel/${encodeURIComponent(code)}`,
        robots: 'index, follow',
        ogType: 'website',
        ogImage: defaultImage,
        status: 200,
        cacheControl: PRIVATE_HTML_CACHE,
      }
    }
  }

  if (/^\/favoritos\/?$/i.test(pathname)) {
    return {
      title: `Meus Favoritos | ${BRAND_NAME}`,
      description: 'Imóveis salvos nos seus favoritos.',
      canonical: `${siteUrl}/favoritos`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: defaultImage,
      status: 200,
      cacheControl: PRIVATE_HTML_CACHE,
    }
  }

  if (/^\/admin(\/|$)/i.test(pathname)) {
    return {
      title: `Painel Administrativo | ${BRAND_NAME}`,
      description: 'Área restrita.',
      canonical: `${siteUrl}/admin`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: defaultImage,
      status: 200,
      cacheControl: PRIVATE_HTML_CACHE,
    }
  }

  return {
    title: `Página não encontrada | ${BRAND_NAME}`,
    description: 'Página não encontrada.',
    canonical: `${siteUrl}${pathname}`,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: defaultImage,
    status: 404,
    cacheControl: PRIVATE_HTML_CACHE,
  }
}

function buildHeadInjection(meta: SeoMeta, gaMeasurementId?: string): string {
  const tags = [
    `<link rel="canonical" href="${escapeHtmlAttr(meta.canonical)}" />`,
    `<meta name="robots" content="${escapeHtmlAttr(meta.robots)}" />`,
    `<meta property="og:type" content="${escapeHtmlAttr(meta.ogType)}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(BRAND_NAME)}" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(meta.canonical)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(meta.ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(meta.ogImage)}" />`,
  ]

  if (meta.jsonLd) {
    tags.push(`<script type="application/ld+json">${serializeJsonLd(meta.jsonLd)}</script>`)
  }

  if (isValidGaId(gaMeasurementId)) {
    const cleanId = gaMeasurementId.trim()
    tags.push(
      `<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtmlAttr(cleanId)}"></script>`,
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${escapeHtmlAttr(cleanId)}',{send_page_view:false});</script>`,
    )
  }

  return `\n    ${tags.join('\n    ')}\n  `
}

interface HtmlRewriterElementLike {
  setAttribute(name: string, value: string): void
  setInnerContent(content: string): void
  append(content: string, options?: { html?: boolean }): void
}

interface HtmlRewriterLike {
  on(
    selector: string,
    handlers: { element(element: HtmlRewriterElementLike): void },
  ): HtmlRewriterLike
  transform(response: Response): Response
}

type HtmlRewriterConstructor = new () => HtmlRewriterLike

export function applySeoToHtml(
  htmlResponse: Response,
  meta: SeoMeta,
  gaMeasurementId?: string,
): Response {
  const headers = new Headers(htmlResponse.headers)
  headers.set('Content-Type', 'text/html; charset=utf-8')
  headers.set('Cache-Control', meta.cacheControl)
  headers.delete('Content-Length')
  headers.delete('ETag')

  const headInjection = buildHeadInjection(meta, gaMeasurementId)
  const RewriterCtor = (globalThis as { HTMLRewriter?: HtmlRewriterConstructor }).HTMLRewriter

  if (typeof RewriterCtor === 'function') {
    const baseResponse = new Response(htmlResponse.body, { status: meta.status, headers })
    return new RewriterCtor()
      .on('title', {
        element(el) {
          el.setInnerContent(meta.title)
        },
      })
      .on('meta[name="description"]', {
        element(el) {
          el.setAttribute('content', meta.description)
        },
      })
      .on('head', {
        element(el) {
          el.append(headInjection, { html: true })
        },
      })
      .transform(baseResponse)
  }

  // Fallback for Node test environments without Cloudflare HTMLRewriter global
  const transformedStream = htmlResponse.text().then((html) => {
    let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlText(meta.title)}</title>`)
    out = out.replace(
      /<meta\s+[^>]*name=["']description["'][^>]*>/i,
      `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    )
    out = out.replace(/<\/head>/i, `${headInjection}</head>`)
    return out
  })

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const text = await transformedStream
      controller.enqueue(new TextEncoder().encode(text))
      controller.close()
    },
  })

  return new Response(body, { status: meta.status, headers })
}

export function handleRobotsTxt(siteUrl: string): Response {
  const content = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /favoritos',
    'Disallow: /auth/',
    'Disallow: /images',
    'Disallow: /properties',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n')

  return new Response(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  })
}

export async function handleSitemapXml(db: D1DatabaseLike, siteUrl: string): Promise<Response> {
  let rows: Array<{ code: string; updated_at: string }>
  try {
    const result = await db
      .prepare('SELECT code, updated_at FROM properties WHERE is_hidden = 0 ORDER BY updated_at DESC')
      .all<{ code: string; updated_at: string }>()
    rows = result.results ?? []
  } catch {
    return new Response('Service Unavailable', { status: 503 })
  }

  const staticEntries = [
    { loc: `${siteUrl}/`, priority: '1.0' },
    { loc: `${siteUrl}/imoveis`, priority: '0.9' },
    { loc: `${siteUrl}/imoveis?purpose=Venda`, priority: '0.9' },
    { loc: `${siteUrl}/imoveis?purpose=Aluguel`, priority: '0.9' },
  ]

  const urlNodes = [
    ...staticEntries.map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <priority>${entry.priority}</priority>\n  </url>`,
    ),
    ...rows.map((row) => {
      const loc = `${siteUrl}/imovel/${encodeURIComponent(row.code)}`
      const lastmod = typeof row.updated_at === 'string' ? row.updated_at.slice(0, 10) : ''
      const lastmodTag = /^\d{4}-\d{2}-\d{2}$/.test(lastmod)
        ? `\n    <lastmod>${lastmod}</lastmod>`
        : ''
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmodTag}\n    <priority>0.8</priority>\n  </url>`
    }),
  ]

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes.join('\n')}\n</urlset>\n`

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=3600',
    },
  })
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run workers/kelwim-imoveis-worker/src/seo.test.ts`
Expected: PASS (all tests in `seo.test.ts` green).

- [ ] **Step 5: Commit**

```bash
git add workers/kelwim-imoveis-worker/src/seo.ts workers/kelwim-imoveis-worker/src/seo.test.ts
git commit -m "feat(worker): add D1-backed Edge SEO, sitemap, robots and GA4 injection module"
```

---

### Task 2: Worker Static Assets & SEO Route Integration

**Files:**
- Modify: `workers/kelwim-imoveis-worker/wrangler.toml`
- Modify: `workers/kelwim-imoveis-worker/src/index.ts:22-35,285-319`
- Modify: `workers/kelwim-imoveis-worker/src/index.test.ts`
- Delete: `public/_redirects`

**Interfaces:**
- Consumes: `applySeoToHtml`, `handleRobotsTxt`, `handleSitemapXml`, `isSpaHtmlRoute`, `normalizeSiteUrl`, `resolveRouteSeo` from `./seo`.
- Produces: Unified Worker `fetch()` handler serving API + `/robots.txt` + `/sitemap.xml` + SPA HTML with Edge SEO via `env.ASSETS`.

- [ ] **Step 1: Add failing Worker integration tests in `workers/kelwim-imoveis-worker/src/index.test.ts`**

Extend `createMockD1`'s `first()` handler to also match `WHERE CODE = ?` (with `AND IS_HIDDEN = 0`), add a `createMockAssets` helper returning sample `/index.html`, and append a `describe('Edge SEO & Static Assets routes', ...)` block to `workers/kelwim-imoveis-worker/src/index.test.ts`:

```ts
describe('Edge SEO & Static Assets routes', () => {
  const SAMPLE_INDEX_HTML = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="description" content="Base" />
    <title>Base</title>
  </head>
  <body><div id="root"></div></body>
</html>`

  const mockAssets = {
    async fetch() {
      return new Response(SAMPLE_INDEX_HTML, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    },
  }

  it('serves /robots.txt and /sitemap.xml using SITE_URL and D1', async () => {
    const db = createMockD1([makeRow({ code: 'KL-500', is_hidden: 0 })])
    const env: WorkerEnv = {
      ...createEnv(db),
      ASSETS: mockAssets,
      SITE_URL: 'https://kelwimlongoimoveis.com.br',
    }

    const robotsRes = await worker.fetch(new Request('https://kelwimlongoimoveis.com.br/robots.txt'), env)
    expect(robotsRes.status).toBe(200)
    expect(await robotsRes.text()).toContain('Sitemap: https://kelwimlongoimoveis.com.br/sitemap.xml')

    const sitemapRes = await worker.fetch(new Request('https://kelwimlongoimoveis.com.br/sitemap.xml'), env)
    expect(sitemapRes.status).toBe(200)
    expect(await sitemapRes.text()).toContain('https://kelwimlongoimoveis.com.br/imovel/KL-500')
  })

  it('serves rewritten HTML for /imovel/:code (200 found, 404 missing) and injects GA4 when configured', async () => {
    const db = createMockD1([makeRow({ code: 'KL-500', title: 'Cobertura Duplex', is_hidden: 0 })])
    const env: WorkerEnv = {
      ...createEnv(db),
      ASSETS: mockAssets,
      SITE_URL: 'https://kelwimlongoimoveis.com.br',
      GA_MEASUREMENT_ID: 'G-TEST1234',
    }

    const foundRes = await worker.fetch(
      new Request('https://kelwimlongoimoveis.com.br/imovel/KL-500', {
        headers: { Accept: 'text/html' },
      }),
      env,
    )
    expect(foundRes.status).toBe(200)
    const foundHtml = await foundRes.text()
    expect(foundHtml).toContain('Cobertura Duplex')
    expect(foundHtml).toContain('G-TEST1234')

    const notFoundRes = await worker.fetch(
      new Request('https://kelwimlongoimoveis.com.br/imovel/INEXISTENTE', {
        headers: { Accept: 'text/html' },
      }),
      env,
    )
    expect(notFoundRes.status).toBe(404)
    expect(await notFoundRes.text()).toContain('noindex, nofollow')
  })

  it('returns HTML 404 for unknown HTML paths and JSON 404 for unknown API requests', async () => {
    const db = createMockD1([])
    const env: WorkerEnv = {
      ...createEnv(db),
      ASSETS: mockAssets,
      SITE_URL: 'https://kelwimlongoimoveis.com.br',
    }

    const html404 = await worker.fetch(
      new Request('https://kelwimlongoimoveis.com.br/pagina-que-nao-existe', {
        headers: { Accept: 'text/html' },
      }),
      env,
    )
    expect(html404.status).toBe(404)
    expect(html404.headers.get('Content-Type')).toContain('text/html')

    const api404 = await worker.fetch(
      new Request('https://kelwimlongoimoveis.com.br/api-nao-existe', {
        headers: { Accept: 'application/json' },
      }),
      env,
    )
    expect(api404.status).toBe(404)
    expect(api404.headers.get('Content-Type')).toContain('application/json')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run workers/kelwim-imoveis-worker/src/index.test.ts`
Expected: FAIL (returns JSON 404 for `/robots.txt`, `/sitemap.xml`, `/imovel/KL-500`).

- [ ] **Step 3: Update `wrangler.toml`, `workers/kelwim-imoveis-worker/src/index.ts`, and delete `public/_redirects`**

In `workers/kelwim-imoveis-worker/wrangler.toml`:
```toml
name = "kelwim-imoveis-worker"
main = "src/index.ts"
compatibility_date = "2026-11-01"

[assets]
directory = "../../dist"
binding = "ASSETS"
html_handling = "none"
not_found_handling = "none"
run_worker_first = [
  "/",
  "/imoveis",
  "/imovel/*",
  "/favoritos",
  "/admin",
  "/admin/*",
  "/sitemap.xml",
  "/robots.txt",
  "/properties",
  "/properties/*",
  "/images",
  "/auth/*"
]

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "kelwim-imoveis-media"

[[d1_databases]]
binding = "DB"
database_name = "kelwim-imoveis-db"
database_id = "c5a258d1-1438-414f-9ea1-4aaad6100070"
migrations_dir = "migrations"

[vars]
PUBLIC_BASE_URL = "https://pub-4d817e1df8a94f4caa20deb01855daae.r2.dev"
ALLOWED_ORIGINS = "http://localhost:5173"
SITE_URL = "https://kelwimlongoimoveis.com.br"
GA_MEASUREMENT_ID = ""
```

In `workers/kelwim-imoveis-worker/src/index.ts`:
- Import SEO helpers from `./seo`.
- Add `ASSETS?: { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> }`, `SITE_URL?: string`, `GA_MEASUREMENT_ID?: string` to `WorkerEnv`.
- Before the final JSON 404 return, handle `GET`/`HEAD`:
  - `/robots.txt` → `handleRobotsTxt(siteUrl)`
  - `/sitemap.xml` → `handleSitemapXml(env.DB, siteUrl)`
  - If `env.ASSETS` is present and (`isSpaHtmlRoute(url.pathname)` or `Accept` header includes `text/html`):
    - Fetch `new Request(new URL('/index.html', url.origin))` from `env.ASSETS`.
    - Resolve SEO metadata via `resolveRouteSeo(url, siteUrl, env.DB)`.
    - Return `applySeoToHtml(assetResponse, meta, env.GA_MEASUREMENT_ID)`.
- Delete `public/_redirects`.

- [ ] **Step 4: Run Worker tests to verify they pass**

Run: `npx vitest run workers/kelwim-imoveis-worker/src/index.test.ts workers/kelwim-imoveis-worker/src/seo.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add workers/kelwim-imoveis-worker/wrangler.toml workers/kelwim-imoveis-worker/src/index.ts workers/kelwim-imoveis-worker/src/index.test.ts
git rm public/_redirects
git commit -m "feat(worker): serve Static Assets and Edge SEO routes from unified Worker"
```

---

### Task 3: Same-Origin API Support (`api.ts`) & GA4 Helper (`analytics.ts`)

**Files:**
- Modify: `src/lib/api.ts`
- Modify: `src/utils/adminAuth.test.ts`
- Create: `src/lib/analytics.ts`
- Create: `src/lib/analytics.test.ts`

**Interfaces:**
- Produces in `src/lib/api.ts`:
  - `export function getApiBaseUrl(): string` (returns `""` for `VITE_API_URL="/"` so `${getApiBaseUrl()}/properties` becomes `/properties`)
  - `export function isApiConfigured(): boolean` (returns `true` for `VITE_API_URL="/"` or non-empty URL; `false` when unset/empty)
- Produces in `src/lib/analytics.ts`:
  - `export function trackPageView(path: string, title: string): void`
  - `export function trackPropertyView(property: Property): void`
  - `export function trackWhatsAppClick(source: string, property?: Property): void`

- [ ] **Step 1: Write failing tests in `src/lib/analytics.test.ts` and `src/utils/adminAuth.test.ts`**

Create `src/lib/analytics.test.ts`:
```ts
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Property } from '../types/property'
import { trackPageView, trackPropertyView, trackWhatsAppClick } from './analytics'

const SAMPLE_PROPERTY: Property = {
  id: 'prop-1',
  code: 'KL-101',
  title: 'Casa Moderna',
  headline: 'Casa Moderna com Piscina',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Centro',
  city: 'Itapema',
  state: 'SC',
  areaM2: 220,
  bedrooms: 3,
  bathrooms: 3,
  parkingSpaces: 2,
  price: 1500000,
  images: [],
}

describe('analytics', () => {
  afterEach(() => {
    delete (window as { gtag?: unknown }).gtag
  })

  it('is a safe no-op when window.gtag is undefined', () => {
    expect(() => trackPageView('/', 'Home')).not.toThrow()
    expect(() => trackPropertyView(SAMPLE_PROPERTY)).not.toThrow()
    expect(() => trackWhatsAppClick('header')).not.toThrow()
  })

  it('sends page_view for public routes and skips /admin', () => {
    const gtag = vi.fn()
    ;(window as { gtag?: unknown }).gtag = gtag

    trackPageView('/imoveis?purpose=Venda', 'Imóveis à venda | Kelwim Longo Imóveis')
    expect(gtag).toHaveBeenCalledWith('event', 'page_view', {
      page_path: '/imoveis?purpose=Venda',
      page_title: 'Imóveis à venda | Kelwim Longo Imóveis',
    })

    gtag.mockClear()
    trackPageView('/admin', 'Painel Administrativo')
    expect(gtag).not.toHaveBeenCalled()
  })

  it('sends view_item and generate_lead events with property metadata', () => {
    const gtag = vi.fn()
    ;(window as { gtag?: unknown }).gtag = gtag

    trackPropertyView(SAMPLE_PROPERTY)
    expect(gtag).toHaveBeenCalledWith('event', 'view_item', {
      currency: 'BRL',
      value: 1500000,
      items: [
        {
          item_id: 'KL-101',
          item_name: 'Casa Moderna com Piscina',
          item_category: 'Casa',
          item_variant: 'Venda',
          price: 1500000,
        },
      ],
    })

    trackWhatsAppClick('property_details', SAMPLE_PROPERTY)
    expect(gtag).toHaveBeenCalledWith('event', 'generate_lead', {
      method: 'whatsapp',
      lead_source: 'property_details',
      item_id: 'KL-101',
      value: 1500000,
      currency: 'BRL',
    })
  })
})
```

Add same-origin test to `src/utils/adminAuth.test.ts`:
```ts
  it('supports same-origin API when VITE_API_URL is "/"', () => {
    vi.stubEnv('VITE_API_URL', '/')
    expect(isApiConfigured()).toBe(true)
    expect(getApiBaseUrl()).toBe('')
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/analytics.test.ts src/utils/adminAuth.test.ts`
Expected: FAIL (`./analytics` not found; `isApiConfigured()` returns `false` for `'/'`).

- [ ] **Step 3: Implement `src/lib/api.ts` update and `src/lib/analytics.ts`**

Update `src/lib/api.ts`:
```ts
function getRawApiUrl(): string {
  const apiUrl = (import.meta.env.VITE_API_URL ?? '').trim()
  const legacyWorkerUrl = (import.meta.env.VITE_UPLOAD_WORKER_URL ?? '').trim()
  return apiUrl || legacyWorkerUrl
}

export function getApiBaseUrl(): string {
  return getRawApiUrl().replace(/\/+$/, '')
}

export function isApiConfigured(): boolean {
  return getRawApiUrl().length > 0
}
```

Create `src/lib/analytics.ts`:
```ts
import type { Property } from '../types/property'

type GtagFn = (command: 'event', eventName: string, params?: Record<string, unknown>) => void

function getGtag(): GtagFn | null {
  if (typeof window === 'undefined') return null
  const fn = (window as { gtag?: unknown }).gtag
  return typeof fn === 'function' ? (fn as GtagFn) : null
}

export function trackPageView(path: string, title: string): void {
  if (/^\/admin(\/|$)/i.test(path)) return
  const gtag = getGtag()
  if (!gtag) return
  gtag('event', 'page_view', {
    page_path: path,
    page_title: title,
  })
}

export function trackPropertyView(property: Property): void {
  const gtag = getGtag()
  if (!gtag) return
  gtag('event', 'view_item', {
    currency: 'BRL',
    value: property.price,
    items: [
      {
        item_id: property.code,
        item_name: property.headline ?? property.title,
        item_category: property.type,
        item_variant: property.purpose,
        price: property.price,
      },
    ],
  })
}

export function trackWhatsAppClick(source: string, property?: Property): void {
  const gtag = getGtag()
  if (!gtag) return
  gtag('event', 'generate_lead', {
    method: 'whatsapp',
    lead_source: source,
    ...(property
      ? {
          item_id: property.code,
          value: property.price,
          currency: 'BRL',
        }
      : {}),
  })
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/analytics.test.ts src/utils/adminAuth.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/api.ts src/lib/analytics.ts src/lib/analytics.test.ts src/utils/adminAuth.test.ts
git commit -m "feat(frontend): add same-origin API support and GA4 analytics helper"
```

---

### Task 4: SPA `document.title` Sync, Analytics Events & Crawlable Navigation Links

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/Header.tsx`
- Modify: `src/components/Footer.tsx`
- Modify: `src/components/PropertyDetails.tsx`
- Modify: `src/components/SellRentCta.tsx`
- Test: `src/components/Header.test.tsx` (or create focused navigation link test)

**Interfaces:**
- Consumes: `trackPageView`, `trackPropertyView`, `trackWhatsAppClick` from `./lib/analytics`.
- Produces: Synchronized `document.title`, GA4 `page_view` / `view_item` / `generate_lead` tracking, and crawlable `<a href="/imoveis?purpose=Venda">` / `<a href="/imoveis?purpose=Aluguel">` in `Header` and `Footer`.

- [ ] **Step 1: Write failing test for crawlable `Header` and `Footer` links**

Create `src/components/NavigationSeoLinks.test.tsx`:
```tsx
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Footer } from './Footer'
import { Header } from './Header'

describe('Crawlable navigation links', () => {
  it('renders Comprar and Alugar as real <a href> links in Header and supports SPA click', () => {
    const onFilterPurpose = vi.fn()
    render(<Header onFilterPurpose={onFilterPurpose} />)

    const buyLink = screen.getAllByRole('link', { name: 'Comprar' })[0]
    const rentLink = screen.getAllByRole('link', { name: 'Alugar' })[0]

    expect(buyLink).toHaveAttribute('href', '/imoveis?purpose=Venda')
    expect(rentLink).toHaveAttribute('href', '/imoveis?purpose=Aluguel')

    fireEvent.click(buyLink)
    expect(onFilterPurpose).toHaveBeenCalledWith('Venda')
  })

  it('renders Comprar and Alugar as real <a href> links in Footer', () => {
    const onFilterPurpose = vi.fn()
    render(<Footer onFilterPurpose={onFilterPurpose} />)

    const buyLink = screen.getByRole('link', { name: 'Comprar' })
    const rentLink = screen.getByRole('link', { name: 'Alugar' })

    expect(buyLink).toHaveAttribute('href', '/imoveis?purpose=Venda')
    expect(rentLink).toHaveAttribute('href', '/imoveis?purpose=Aluguel')

    fireEvent.click(rentLink)
    expect(onFilterPurpose).toHaveBeenCalledWith('Aluguel')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/NavigationSeoLinks.test.tsx`
Expected: FAIL ("Unable to find an accessible element with the role 'link' and name 'Comprar'").

- [ ] **Step 3: Implement `Header.tsx`, `Footer.tsx`, `PropertyDetails.tsx`, `SellRentCta.tsx`, and `App.tsx` updates**

1. **`src/components/Header.tsx`**:
   - Update `handlePurposeClick(e: MouseEvent<HTMLAnchorElement>, purpose: PropertyPurpose)` to call `e.preventDefault()` only on unmodified primary click (`e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey`), then `setMobileOpen(false)` and `onFilterPurpose?.(purpose)`.
   - Replace both desktop and mobile `<button>` elements for `Comprar` / `Alugar` with `<a href="/imoveis?purpose=Venda">` and `<a href="/imoveis?purpose=Aluguel">` keeping the exact same `className`.
   - Add `onClick={() => trackWhatsAppClick('header')}` on the WhatsApp `<a>` links.

2. **`src/components/Footer.tsx`**:
   - Replace `<button>` elements for `Comprar` / `Alugar` with `<a href="/imoveis?purpose=Venda">` and `<a href="/imoveis?purpose=Aluguel">` using the same unmodified primary click guard and `className`.
   - Add `onClick={() => trackWhatsAppClick('footer')}` on the WhatsApp `<a>` link.

3. **`src/components/PropertyDetails.tsx`** & **`src/components/SellRentCta.tsx`**:
   - Add `onClick={() => trackWhatsAppClick('property_details', property)}` on the WhatsApp `<a>` links in `PropertyDetails.tsx`.
   - Add `onClick={() => trackWhatsAppClick('sell_rent_cta')}` on the WhatsApp `<a>` link in `SellRentCta.tsx`.

4. **`src/App.tsx`**:
   - Add `getDocumentTitle(route, selectedProperty)` matching the Worker title conventions.
   - Add a `useEffect` that updates `document.title` and calls `trackPageView(path, title)` when `route` or `selectedProperty` changes (guarding against duplicate calls for the same `path + title`).
   - Add a `useEffect` that calls `trackPropertyView(selectedProperty)` once per `selectedProperty.code` when `route.view === 'property'`.

- [ ] **Step 4: Run full test suite, lint, and build**

Run:
- `npx vitest run`
- `npm run lint`
- `npm run build`
Expected: All unit/integration tests PASS, 0 lint errors, clean TypeScript + Vite build in `dist/`.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/components/Header.tsx src/components/Footer.tsx src/components/PropertyDetails.tsx src/components/SellRentCta.tsx src/components/NavigationSeoLinks.test.tsx
git commit -m "feat(seo): sync document.title, wire GA4 events and use crawlable nav links"
```
