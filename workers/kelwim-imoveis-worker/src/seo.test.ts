// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { D1DatabaseLike, PropertyRow } from './properties'
import {
  applySeoToHtml,
  handleRobotsTxt,
  handleSitemapXml,
  isSpaHtmlRoute,
  isValidGaId,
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

function createMockDb(
  rows: PropertyRow[],
  options?: { fail?: boolean; onQuery?: (sql: string) => void },
): D1DatabaseLike {
  return {
    prepare(sql: string) {
      options?.onQuery?.(sql)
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
            const caseInsensitive = upper.includes('COLLATE NOCASE')
            const found = rows.find((r) => {
              const matchesCode = caseInsensitive
                ? r.code.toLowerCase() === code.toLowerCase()
                : r.code === code
              return matchesCode && r.is_hidden === 0
            })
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
  it('normalizes SITE_URL, validates GA4 IDs, and identifies SPA HTML routes', () => {
    expect(normalizeSiteUrl('https://kelwimlongoimoveis.com.br///', 'http://localhost:8787')).toBe(
      SITE_URL,
    )
    expect(normalizeSiteUrl('', 'http://localhost:8787/')).toBe('http://localhost:8787')
    expect(normalizeSiteUrl(undefined, 'http://localhost:8787')).toBe('http://localhost:8787')

    expect(isValidGaId('G-ABC123XYZ')).toBe(true)
    expect(isValidGaId('  G-9XYZ  ')).toBe(true)
    expect(isValidGaId('')).toBe(false)
    expect(isValidGaId('UA-12345-1')).toBe(false)
    expect(isValidGaId('G-123<script>')).toBe(false)
    expect(isValidGaId(undefined)).toBe(false)

    expect(isSpaHtmlRoute('/')).toBe(true)
    expect(isSpaHtmlRoute('/imoveis')).toBe(true)
    expect(isSpaHtmlRoute('/imoveis/')).toBe(true)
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
    expect(meta.ogType).toBe('website')
    expect(meta.ogImage).toBe(`${SITE_URL}/logo-kelwim.png`)
    expect(meta.jsonLd?.['@type']).toBe('RealEstateAgent')
  })

  it('resolves /imoveis metadata from Portuguese filters and omits ordenar from canonical', async () => {
    const db = createMockDb([])
    const meta = await resolveRouteSeo(
      new URL(
        `${SITE_URL}/imoveis?finalidade=Venda&tipo=Apartamento&cidade=Itapema&bairro=Meia%20Praia&ordenar=menor-preco`,
      ),
      SITE_URL,
      db,
    )
    expect(meta.status).toBe(200)
    expect(meta.robots).toBe('index, follow')
    expect(meta.title).toContain('Apartamento')
    expect(meta.title).toContain('à venda')
    expect(meta.title).toContain('Meia Praia, Itapema')
    expect(meta.canonical).toBe(
      `${SITE_URL}/imoveis?finalidade=Venda&tipo=Apartamento&cidade=Itapema&bairro=Meia+Praia`,
    )
    expect(meta.canonical).not.toContain('ordenar')
    expect(meta.jsonLd?.['@type']).toBe('CollectionPage')

    const unfiltered = await resolveRouteSeo(new URL(`${SITE_URL}/imoveis`), SITE_URL, db)
    expect(unfiltered.canonical).toBe(`${SITE_URL}/imoveis`)
    expect(unfiltered.title).toContain('Imóveis à venda e para alugar')
  })

  it('resolves /imovel/:code from D1 with cover image and RealEstateListing JSON-LD', async () => {
    const db = createMockDb([makeRow()])
    const meta = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/KL-101`), SITE_URL, db)
    expect(meta.status).toBe(200)
    expect(meta.ogType).toBe('article')
    expect(meta.robots).toBe('index, follow')
    expect(meta.title).toBe(
      'Apartamento 3 Suítes Frente Mar — Centro, Balneário Camboriú | Kelwim Longo Imóveis',
    )
    expect(meta.ogImage).toBe('https://pub.r2.dev/properties/foto1.webp')
    expect(meta.canonical).toBe(`${SITE_URL}/imovel/KL-101`)
    expect(meta.jsonLd).toMatchObject({
      '@type': 'RealEstateListing',
      offers: {
        '@type': 'Offer',
        price: 2450000,
        priceCurrency: 'BRL',
      },
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Balneário Camboriú',
        addressRegion: 'SC',
        streetAddress: 'Centro',
        addressCountry: 'BR',
      },
      floorSize: {
        '@type': 'QuantitativeValue',
        value: 145,
        unitCode: 'MTK',
      },
      numberOfRooms: 3,
      geo: {
        '@type': 'GeoCoordinates',
        latitude: -26.9906,
        longitude: -48.6348,
      },
    })
  })

  it('falls back to row.title and default ogImage when headline/images are missing and omits geo when null', async () => {
    const db = createMockDb([
      makeRow({
        code: 'KL-102',
        headline: null,
        images: 'not-json',
        latitude: null,
        longitude: null,
        bedrooms: 0,
      }),
    ])
    const meta = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/KL-102`), SITE_URL, db)
    expect(meta.status).toBe(200)
    expect(meta.title).toBe('Apartamento Frente Mar — Centro, Balneário Camboriú | Kelwim Longo Imóveis')
    expect(meta.ogImage).toBe(`${SITE_URL}/logo-kelwim.png`)
    expect(meta.jsonLd?.geo).toBeUndefined()
    expect(meta.jsonLd?.numberOfRooms).toBeUndefined()
  })

  it('returns 404 + noindex when property is missing, hidden, or route is unknown', async () => {
    const db = createMockDb([makeRow({ code: 'KL-HIDDEN', is_hidden: 1 })])
    const missing = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/NAO-EXISTE`), SITE_URL, db)
    expect(missing.status).toBe(404)
    expect(missing.robots).toBe('noindex, nofollow')
    expect(missing.cacheControl).toBe('private, no-store')
    expect(missing.jsonLd).toBeUndefined()

    const hidden = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/KL-HIDDEN`), SITE_URL, db)
    expect(hidden.status).toBe(404)
    expect(hidden.robots).toBe('noindex, nofollow')
    expect(hidden.cacheControl).toBe('private, no-store')
    expect(hidden.jsonLd).toBeUndefined()

    const unknown = await resolveRouteSeo(new URL(`${SITE_URL}/desconhecida`), SITE_URL, db)
    expect(unknown.status).toBe(404)
    expect(unknown.robots).toBe('noindex, nofollow')
    expect(unknown.cacheControl).toBe('private, no-store')

    const malformed = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/%E0%A4%A`), SITE_URL, db)
    expect(malformed.status).toBe(404)
    expect(malformed.robots).toBe('noindex, nofollow')
    expect(malformed.cacheControl).toBe('private, no-store')
  })

  it('marks /favoritos and /admin/* as noindex, nofollow with private no-store cache', async () => {
    const db = createMockDb([])
    for (const path of ['/favoritos', '/admin', '/admin/novo']) {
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
      new Response(SAMPLE_HTML, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': '999',
          ETag: '"abc"',
        },
      }),
      meta,
      'G-ABC123XYZ',
    )
    const htmlWithGa = await withGa.text()
    expect(withGa.status).toBe(200)
    expect(withGa.headers.get('Content-Length')).toBeNull()
    expect(withGa.headers.get('ETag')).toBeNull()
    expect(withGa.headers.get('Cache-Control')).toBe(meta.cacheControl)
    expect(htmlWithGa).toContain(
      '<link rel="canonical" href="https://kelwimlongoimoveis.com.br/imovel/KL-101" />',
    )
    expect(htmlWithGa).toContain('<meta name="robots" content="index, follow" />')
    expect(htmlWithGa).toContain('og:image')
    expect(htmlWithGa).toContain('twitter:card')
    expect(htmlWithGa).toContain('application/ld+json')
    expect(htmlWithGa).toContain('&quot;Top&quot; &lt;/script&gt;')
    expect(htmlWithGa).not.toContain('</script><script>alert(1)')
    expect(htmlWithGa).toContain('https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ')
    expect(htmlWithGa).toContain('send_page_view:false')

    const withoutGa = applySeoToHtml(
      new Response(SAMPLE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      meta,
      '',
    )
    expect(await withoutGa.text()).not.toContain('googletagmanager.com')

    const invalidGa = applySeoToHtml(
      new Response(SAMPLE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      meta,
      'UA-INVALID',
    )
    expect(await invalidGa.text()).not.toContain('googletagmanager.com')
  })

  it('uses globalThis.HTMLRewriter when available', async () => {
    const calls: string[] = []
    class FakeHTMLRewriter {
      on(selector: string, handlers: { element: (el: unknown) => void }) {
        calls.push(selector)
        handlers.element({
          setInnerContent: () => {},
          setAttribute: () => {},
          append: () => {},
        })
        return this
      }
      transform(response: Response) {
        return new Response('rewritten', { status: response.status, headers: response.headers })
      }
    }

    const globalAny = globalThis as { HTMLRewriter?: unknown }
    const original = globalAny.HTMLRewriter
    globalAny.HTMLRewriter = FakeHTMLRewriter
    try {
      const db = createMockDb([])
      const meta = await resolveRouteSeo(new URL(`${SITE_URL}/`), SITE_URL, db)
      const res = applySeoToHtml(new Response(SAMPLE_HTML), meta)
      expect(await res.text()).toBe('rewritten')
      expect(calls).toEqual(['title', 'meta[name="description"]', 'head'])
    } finally {
      globalAny.HTMLRewriter = original
    }
  })

  it('serves robots.txt with Sitemap and Disallow rules', async () => {
    const res = handleRobotsTxt(SITE_URL)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8')
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400')
    const text = await res.text()
    expect(text).toContain('Allow: /')
    expect(text).toContain('Disallow: /admin')
    expect(text).toContain('Disallow: /favoritos')
    expect(text).toContain('Disallow: /auth/')
    expect(text).toContain('Disallow: /images')
    expect(text).toContain('Disallow: /videos')
    expect(text).toContain('Disallow: /properties')
    expect(text).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
  })

  it('generates sitemap.xml with Portuguese finalidade URLs, visible properties, XML escaping, and 503 on D1 failure', async () => {
    const queries: string[] = []
    const db = createMockDb(
      [
        makeRow({ code: 'KL-101', is_hidden: 0, updated_at: '2026-12-05T15:30:00.000Z' }),
        makeRow({ id: 'prop-2', code: 'KL-HIDDEN', is_hidden: 1 }),
        makeRow({ id: 'prop-3', code: 'KL&103', is_hidden: 0, updated_at: '2026-12-06T12:00:00.000Z' }),
      ],
      { onQuery: (sql) => queries.push(sql) },
    )
    const res = await handleSitemapXml(db, SITE_URL)
    expect(res.status).toBe(200)
    expect(res.headers.get('Content-Type')).toBe('application/xml; charset=utf-8')
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300, s-maxage=3600')
    expect(queries[0]).toBe(
      'SELECT code, updated_at FROM properties WHERE is_hidden = 0 ORDER BY updated_at DESC',
    )

    const xml = await res.text()
    expect(xml).toContain(`<loc>${SITE_URL}/</loc>`)
    expect(xml).toContain(`<loc>${SITE_URL}/imoveis</loc>`)
    expect(xml).toContain(`<loc>${SITE_URL}/imoveis?finalidade=Venda</loc>`)
    expect(xml).toContain(`<loc>${SITE_URL}/imoveis?finalidade=Aluguel</loc>`)
    expect(xml).toContain(`<loc>${SITE_URL}/imovel/KL-101</loc>`)
    expect(xml).toContain(`<loc>${SITE_URL}/imovel/KL%26103</loc>`)
    expect(xml).toContain('<lastmod>2026-12-05</lastmod>')
    expect(xml).not.toContain('KL-HIDDEN')

    const failRes = await handleSitemapXml(createMockDb([], { fail: true }), SITE_URL)
    expect(failRes.status).toBe(503)
  })

  it('matches property codes case-insensitively and adds security headers to HTML responses', async () => {
    const db = createMockDb([makeRow({ code: 'KL-101' })])
    const meta = await resolveRouteSeo(new URL(`${SITE_URL}/imovel/kl-101`), SITE_URL, db)
    expect(meta.status).toBe(200)
    expect(meta.canonical).toBe(`${SITE_URL}/imovel/KL-101`)

    const res = applySeoToHtml(new Response(SAMPLE_HTML), meta)
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('X-Frame-Options')).toBe('DENY')
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(res.headers.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=()')
    expect(res.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains',
    )
  })
})
