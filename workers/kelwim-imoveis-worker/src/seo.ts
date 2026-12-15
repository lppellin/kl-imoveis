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

function readParamList(params: URLSearchParams, key: string): string[] {
  return params
    .getAll(key)
    .map((value) => value.trim())
    .filter(Boolean)
}

function buildListingsSeo(url: URL, siteUrl: string, defaultImage: string): SeoMeta {
  const finalidade = url.searchParams.get('finalidade')?.trim() || ''
  const tipos = readParamList(url.searchParams, 'tipo')
  const cidades = readParamList(url.searchParams, 'cidade')
  const bairros = readParamList(url.searchParams, 'bairro')

  const canonicalParams = new URLSearchParams()
  if (finalidade) canonicalParams.set('finalidade', finalidade)
  for (const tipo of tipos) canonicalParams.append('tipo', tipo)
  for (const cidade of cidades) canonicalParams.append('cidade', cidade)
  for (const bairro of bairros) canonicalParams.append('bairro', bairro)
  const canonicalQuery = canonicalParams.toString()
  const canonical = `${siteUrl}/imoveis${canonicalQuery ? `?${canonicalQuery}` : ''}`

  const parts: string[] = [tipos.length > 0 ? tipos.join(', ') : 'Imóveis']
  if (finalidade === 'Venda') parts.push('à venda')
  else if (finalidade === 'Aluguel') parts.push('para alugar')

  const bairroLabel = bairros.join(', ')
  const cidadeLabel = cidades.join(', ')
  if (bairroLabel && cidadeLabel) parts.push(`em ${bairroLabel}, ${cidadeLabel}`)
  else if (cidadeLabel) parts.push(`em ${cidadeLabel}`)
  else if (bairroLabel) parts.push(`em ${bairroLabel}`)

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

function safeDecodeUriComponent(value: string): string | null {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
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
    const code = safeDecodeUriComponent(propertyMatch[1])
    if (!code) {
      return {
        title: `Imóvel não encontrado | ${BRAND_NAME}`,
        description: `Este imóvel não está mais disponível no catálogo da ${BRAND_NAME}.`,
        canonical: `${siteUrl}${pathname}`,
        robots: 'noindex, nofollow',
        ogType: 'website',
        ogImage: defaultImage,
        status: 404,
        cacheControl: PRIVATE_HTML_CACHE,
      }
    }
    try {
      const row = await db
        .prepare('SELECT * FROM properties WHERE code = ? COLLATE NOCASE AND is_hidden = 0 LIMIT 1')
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
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('X-Frame-Options', 'DENY')
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  if (meta.canonical.startsWith('https://')) {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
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
    let out = html.replace(
      /<title>[\s\S]*?<\/title>/i,
      () => `<title>${escapeHtmlText(meta.title)}</title>`,
    )
    out = out.replace(
      /<meta\s+[^>]*name=["']description["'][^>]*>/i,
      () => `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`,
    )
    out = out.replace(/<\/head>/i, () => `${headInjection}</head>`)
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
    'Disallow: /videos',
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
    { loc: `${siteUrl}/imoveis?finalidade=Venda`, priority: '0.9' },
    { loc: `${siteUrl}/imoveis?finalidade=Aluguel`, priority: '0.9' },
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
