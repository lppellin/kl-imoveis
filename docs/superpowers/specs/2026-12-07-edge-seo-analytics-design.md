# Edge SEO, Static Assets & GA4 Analytics — Design Spec

**Date:** 2026-12-07
**Domain:** `https://kelwimlongoimoveis.com.br`
**Scope:** Unify frontend hosting and API in `kelwim-imoveis-worker` using Cloudflare Workers Static Assets, add D1-backed Edge SEO (`HTMLRewriter`, Open Graph, JSON-LD, dynamic `/sitemap.xml`, `/robots.txt`, real `404`), add GA4 tracking for SPA routes and key events, and make navigation/property links crawlable (`<a href>`).

---

## 1. Goals & Non-Goals

### Goals
- Serve the Vite SPA (`dist/`) and existing D1/R2 API from a single Cloudflare Worker (`kelwim-imoveis-worker`) within the Cloudflare Workers Free tier.
- Deliver route-specific `<title>`, `<meta name="description">`, `<link rel="canonical">`, `robots`, Open Graph, Twitter Card, and JSON-LD in the initial HTML response for `/`, `/imoveis`, `/imovel/:code`, `/favoritos`, and `/admin`.
- Return rich WhatsApp/social previews (property cover photo, title, price, location) on `/imovel/:code`.
- Return a real HTTP `404` status (with `noindex, nofollow`) for missing or hidden property codes and unknown HTML routes.
- Serve a dynamic `/sitemap.xml` from D1 (`is_hidden = 0`) and `/robots.txt`.
- Inject Google Analytics 4 (`gtag.js`) conditionally when `GA_MEASUREMENT_ID` is set, and track SPA `page_view`, `view_item`, and WhatsApp `generate_lead` events.
- Ensure property cards and primary navigation expose real `<a href>` links while preserving client-side SPA navigation.

### Non-Goals
- Full React SSR (Next.js / React Router v7 framework mode).
- Server-side rendering of the React component tree (`<body>` remains client-rendered).
- Cookie consent banner or third-party tag manager (GTM).
- Visual or layout redesign of existing UI components.

---

## 2. Worker Architecture & Routing

### 2.1 `workers/kelwim-imoveis-worker/wrangler.toml`
Add Static Assets and SEO/Analytics variables:

```toml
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

[vars]
PUBLIC_BASE_URL = "https://pub-4d817e1df8a94f4caa20deb01855daae.r2.dev"
ALLOWED_ORIGINS = "http://localhost:5173"
SITE_URL = "https://kelwimlongoimoveis.com.br"
GA_MEASUREMENT_ID = ""
```

- Static files under `dist/` (`/assets/*.js`, `/assets/*.css`, `/favicon.svg`, `/logo-kelwim.png`, etc.) are served directly from Cloudflare's edge without invoking the Worker or consuming the 100k/day Worker request quota.
- Remove `public/_redirects` (Cloudflare Pages-only artifact).

### 2.2 `WorkerEnv` Extension (`src/index.ts`)
Extend `WorkerEnv` with:
- `ASSETS?: { fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> }`
- `SITE_URL?: string`
- `GA_MEASUREMENT_ID?: string`

`ASSETS` is optional on the TypeScript interface so existing API-only unit tests continue passing without modification unless testing HTML routes.

### 2.3 Request Resolution Order (`src/index.ts`)
1. **CORS preflight (`OPTIONS`)** — unchanged.
2. **Existing API routes** — `/auth/login`, `/images`, `/properties`, `/properties/:id`, `/admin/properties` (unchanged behavior and CORS headers for local dev).
3. **SEO utility routes (`GET` / `HEAD`)**:
   - `/robots.txt` → `handleRobotsTxt(siteUrl)`
   - `/sitemap.xml` → `handleSitemapXml(env.DB, siteUrl)`
4. **SPA HTML routes (`GET` / `HEAD`)**:
   - Match `/`, `/imoveis`, `/imovel/:code`, `/favoritos`, `/admin`, `/admin/*`.
   - Fetch `/index.html` from `env.ASSETS`.
   - Resolve route SEO metadata (querying D1 for `/imovel/:code`).
   - Transform HTML with `HTMLRewriter` (or pure HTML transform helper in Node test environments where `HTMLRewriter` is unavailable) and return with appropriate HTTP status and `Cache-Control`.
5. **Fallback**:
   - If `GET` / `HEAD` with `Accept` containing `text/html` and `env.ASSETS` is present: return transformed `/index.html` with status `404` and `noindex, nofollow`.
   - Otherwise: return JSON `{ error: 'Rota não encontrada.' }` with status `404` (unchanged).

### 2.4 Same-Origin API in Frontend (`src/lib/api.ts`)
- Support `VITE_API_URL="/"` (normalized to `""` while still marking `isApiConfigured() === true`) so production builds served from `kelwimlongoimoveis.com.br` call `/properties`, `/images`, and `/auth/login` same-origin with zero CORS overhead.
- Keep `VITE_API_URL=""` (unset) behaving as fallback/mock mode so existing Vitest suites and offline dev continue working identically.
- Keep `VITE_API_URL="http://127.0.0.1:8787"` working for local Wrangler dev.

---

## 3. Edge SEO Module (`workers/kelwim-imoveis-worker/src/seo.ts`)

### 3.1 Metadata Resolution by Route
`SITE_URL` is normalized by stripping trailing slashes; if empty, falls back to `url.origin`. Default OG image is `${siteUrl}/logo-kelwim.png`.

| Route | `<title>` | `<meta name="description">` | `canonical` | `robots` | `og:image` | JSON-LD | HTTP Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/` | `Kelwim Longo Imóveis — Encontre seu imóvel` | Brand description (CRECI 63221, Santa Catarina) | `${siteUrl}/` | `index, follow` | `${siteUrl}/logo-kelwim.png` | `RealEstateAgent` | `200` |
| `/imoveis` | Dynamic from filters (e.g. `Apartamentos à venda em Balneário Camboriú \| Kelwim Longo Imóveis`; default `Imóveis à venda e para alugar \| Kelwim Longo Imóveis`) | Summary of active filters or catalog | `${siteUrl}/imoveis` + canonical query subset (`purpose`, `type`, `city`, `neighborhood` only; omits `sort` and empty params) | `index, follow` | `${siteUrl}/logo-kelwim.png` | `CollectionPage` | `200` |
| `/imovel/:code` (visible in D1: `is_hidden = 0`) | `${headline \|\| title} — ${neighborhood}, ${city} \| Kelwim Longo Imóveis` | `${type} para ${purpose} em ${neighborhood}, ${city}. ${priceFormatted}, ${area} m², ${bedrooms/suites}. Código ${code}.` (or truncated `description`) | `${siteUrl}/imovel/${encodeURIComponent(code)}` | `index, follow` | First image URL from `images` JSON array (fallback `${siteUrl}/logo-kelwim.png`) | `RealEstateListing` with `Offer` (`price`, `priceCurrency: "BRL"`), `address`, `floorSize`, `numberOfRooms`, and `geo` (when `latitude`/`longitude` exist) | `200` |
| `/imovel/:code` (not found or `is_hidden = 1`) | `Imóvel não encontrado \| Kelwim Longo Imóveis` | `Este imóvel não está mais disponível no catálogo da Kelwim Longo Imóveis.` | `${siteUrl}/imovel/${encodeURIComponent(code)}` | `noindex, nofollow` | `${siteUrl}/logo-kelwim.png` | None | `404` |
| `/favoritos` | `Meus Favoritos \| Kelwim Longo Imóveis` | `Imóveis salvos nos seus favoritos.` | `${siteUrl}/favoritos` | `noindex, nofollow` | `${siteUrl}/logo-kelwim.png` | None | `200` |
| `/admin` (and `/admin/*`) | `Painel Administrativo \| Kelwim Longo Imóveis` | `Área restrita.` | `${siteUrl}/admin` | `noindex, nofollow` | `${siteUrl}/logo-kelwim.png` | None | `200` |
| Unknown HTML route | `Página não encontrada \| Kelwim Longo Imóveis` | `Página não encontrada.` | `${siteUrl}${pathname}` | `noindex, nofollow` | `${siteUrl}/logo-kelwim.png` | None | `404` |

### 3.2 HTML Transformation (`HTMLRewriter`)
- Replace `<title>` text content with the resolved route title.
- Replace `<meta name="description">` `content` attribute with the resolved description.
- Append before `</head>`:
  - `<link rel="canonical" href="...">`
  - `<meta name="robots" content="...">`
  - Open Graph tags: `og:type` (`website` or `article`), `og:site_name`, `og:locale` (`pt_BR`), `og:title`, `og:description`, `og:url`, `og:image`.
  - Twitter Card tags: `twitter:card` (`summary_large_image`), `twitter:title`, `twitter:description`, `twitter:image`.
  - `<script type="application/ld+json">...</script>` (when JSON-LD is present).
  - Conditional GA4 snippet (only when `GA_MEASUREMENT_ID` matches `/^G-[A-Z0-9]+$/i`):
    ```html
    <script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>
    <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-XXXX',{send_page_view:false});</script>
    ```
- `send_page_view: false` prevents double-counting because the SPA sends `page_view` explicitly on initial mount and on every route transition.

### 3.3 `/robots.txt` & `/sitemap.xml`
- **`GET /robots.txt`** (`text/plain; charset=utf-8`, `Cache-Control: public, max-age=86400`):
  ```txt
  User-agent: *
  Allow: /
  Disallow: /admin
  Disallow: /favoritos
  Disallow: /auth/
  Disallow: /images
  Disallow: /properties

  Sitemap: https://kelwimlongoimoveis.com.br/sitemap.xml
  ```
- **`GET /sitemap.xml`** (`application/xml; charset=utf-8`, `Cache-Control: public, max-age=300, s-maxage=3600`):
  - Queries `SELECT code, updated_at FROM properties WHERE is_hidden = 0 ORDER BY updated_at DESC`.
  - Static URLs: `/` (`priority 1.0`), `/imoveis` (`0.9`), `/imoveis?purpose=Venda` (`0.9`), `/imoveis?purpose=Aluguel` (`0.9`).
  - Dynamic URLs: `${siteUrl}/imovel/${encodeURIComponent(code)}` (`priority 0.8`, `<lastmod>` from `updated_at` ISO date).

### 3.4 Caching, Escaping & Error Handling
- **Escaping:**
  - HTML attributes escaped (`&`, `"`, `<`, `>`).
  - XML values escaped (`&`, `<`, `>`, `"`, `'`).
  - JSON-LD serialized with `<` escaped as `\u003c` to prevent `</script>` injection.
- **HTML Cache-Control:**
  - Public indexable routes (`200`): `public, max-age=0, s-maxage=300, stale-while-revalidate=600`.
  - `404`, `/admin`, `/favoritos`: `private, no-store`.
- **D1 Failure Degradation:**
  - On `/imovel/:code`, if D1 throws an error, log/catch and serve the base `/index.html` (`200`, `private, no-store`) with default site metadata so the SPA still loads and displays its normal error state instead of a hard Worker `500`.
  - On `/sitemap.xml`, if D1 throws, return `503 Service Unavailable`.

---

## 4. Frontend Changes

### 4.1 GA4 Helper (`src/lib/analytics.ts`)
Lightweight wrapper around `window.gtag` (zero external packages, safe no-op when `gtag` is absent):
- `trackPageView(path: string, title: string)`: skips `/admin` paths; calls `gtag('event', 'page_view', { page_path: path, page_title: title })`.
- `trackPropertyView(property: Property)`: calls `gtag('event', 'view_item', { currency: 'BRL', value: property.price, items: [{ item_id: property.code, item_name: property.headline ?? property.title, item_category: property.type, item_variant: property.purpose, price: property.price }] })`.
- `trackWhatsAppClick(source: string, property?: Property)`: calls `gtag('event', 'generate_lead', { method: 'whatsapp', lead_source: source, ...(property ? { item_id: property.code, value: property.price, currency: 'BRL' } : {}) })`.

### 4.2 `document.title` & Analytics Wiring (`src/App.tsx` + WhatsApp CTAs)
- Add a helper `getDocumentTitle(route, selectedProperty)` mirroring the Worker title conventions.
- Single `useEffect` in `App.tsx` updates `document.title` and calls `trackPageView(currentPath, title)` whenever the active route (or resolved `selectedProperty`) changes.
- Fire `trackPropertyView(selectedProperty)` once per property code view.
- Fire `trackWhatsAppClick(...)` on WhatsApp links in `PropertyDetails.tsx` and `SellRentCta.tsx` / `Header.tsx` / `Footer.tsx` where applicable.

### 4.3 Crawlable `<a href>` Links
- **`PropertyCard.tsx`**: render the card title as `<a href="/imovel/${encodeURIComponent(property.code)}">` with click handler that calls `e.preventDefault()` + `onSelect(property)` only on unmodified primary clicks (`!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0`). Keep the existing `<article onClick>` behavior for clicking the rest of the card, ignoring clicks that already originated from the anchor or inner buttons. Visual appearance remains identical.
- **`Header.tsx` / `Footer.tsx`**: verify primary navigation items (`/`, `/imoveis`, `/imoveis?purpose=Venda`, `/imoveis?purpose=Aluguel`) use `<a href="...">` with the same SPA click interception so crawlers discover the main listing URLs.

---

## 5. Testing & Verification

### Worker Tests (`workers/kelwim-imoveis-worker/src/seo.test.ts` + `index.test.ts`)
- Metadata & JSON-LD generation for `/`, `/imoveis` (with/without filters, omitting `sort` from canonical), `/imovel/:code` (visible vs hidden vs missing), `/favoritos`, `/admin`, and unknown HTML routes.
- Escaping of quotes, `&`, `<`, `>`, and `</script>` in titles, descriptions, JSON-LD, and XML.
- `/robots.txt` content and `Cache-Control`.
- `/sitemap.xml` includes only `is_hidden = 0` properties, valid XML, `<lastmod>`, and `503` on D1 failure.
- Conditional GA4 snippet injection (valid `G-XXXX` included; empty or invalid value omitted).
- Graceful degradation when D1 fails on `/imovel/:code`.

### Frontend Tests
- `src/lib/analytics.test.ts`: verifies `page_view`, `view_item`, `generate_lead` calls, `/admin` exclusion, and no-op safety when `window.gtag` is undefined.
- `src/lib/api.test.ts` (or existing `adminAuth.test.ts`): verifies `VITE_API_URL="/"` resolves to same-origin `""` with `isApiConfigured() === true`, while `""` stays unconfigured.
- `PropertyCard` test: verifies `<a href="/imovel/...">` exists, normal click invokes `onSelect` with `preventDefault`, and Ctrl/Cmd+click does not prevent default browser navigation.

### Verification Commands
- `npm test -- --run` (root frontend suite)
- `npm run lint` & `npm run build` (root frontend)
- `npm test` inside `workers/kelwim-imoveis-worker`
