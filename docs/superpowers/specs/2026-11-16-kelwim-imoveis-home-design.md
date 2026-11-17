# Kelwim Longo Imóveis — Home Page Design Spec

## Goal
Build the Home Page for real estate broker **Kelwim Longo** based on the approved PDF layout, using mock property data and a static React + Vite + TypeScript + Tailwind CSS architecture ready for Cloudflare Pages deployment.

## Tech Stack & Global Constraints
- **Framework:** React + Vite + TypeScript
- **Styling:** Tailwind CSS + `lucide-react` icons
- **Testing:** Vitest + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`
- **Hosting Target:** Cloudflare Pages (pure static SPA build via `npm run build` -> `dist/`)
- **Data:** Mocked in `src/data/properties.ts` (no backend/API calls in this phase)
- **Language:** Portuguese (pt-BR)

## Layout & Sections (from PDF)

### 1. Header (`src/components/Header.tsx`)
- Full-width white bar with subtle bottom border/shadow.
- **Left:** `LOGO` mark (`Kelwim Longo` / `LOGO`).
- **Center:** Navigation links:
  - `Encontre seu imóvel` (scrolls to `#ultimas-novidades` / search)
  - `Anuncie seu imóvel` (opens WhatsApp contact link with pre-filled message)
- **Right:** `CONTATO:` label, WhatsApp icon, and stacked text:
  - `47 99123-4561`
  - `Kelwim Longo`
  - `CRECI`

### 2. Hero & Search Bar (`src/components/HeroSearch.tsx`)
- Full-width hero banner with real estate interior background photo and dark readability overlay.
- Centered headline/tagline area (`Encontre o imóvel ideal` / `Kelwim Longo Imóveis`).
- Rounded white search bar containing:
  - Select: `Comprar ou alugar` (`""` | `"Venda"` | `"Aluguel"`)
  - Select: `Tipo imóvel` (`""` | `"Casa"` | `"Apartamento"` | `"Terreno"` | `"Cobertura"`)
  - Text input with search icon: `Digite a cidade ou bairro`
  - Button: `Mais filtros` (toggles expandable row with `Mín. Quartos` and `Preço máximo`)
  - Primary blue CTA button (`#0A66C2`): `Encontrar imóvel` (applies filters)
- Below the search bar (centered over hero bottom): `Busca por código` button/toggle that reveals a compact code input (e.g. `KL-101`) to filter directly by property code.

### 3. Property Listing Grid (`src/components/PropertyCard.tsx` + `src/App.tsx`)
- Centered section heading: `Últimas novidades`.
- Responsive grid: 1 column on mobile, 2 columns on desktop (`lg:grid-cols-2`).
- Each `PropertyCard` is horizontal on `sm+` (`flex-col sm:flex-row`) with rounded corners, subtle border, and shadow:
  - **Left (Image Carousel):** Fixed aspect/width image container with `<` and `>` navigation buttons and bottom pagination dots cycling through the property's `images[]`.
  - **Right (Details):**
    - Title (e.g., `Casa para venda`)
    - Location (`Bairro - Cidade - UF`)
    - Specs line (`150,00m² - 2 Quartos - 1 Banheiro - 1 Vaga`)
    - Modality (`Venda` or `Aluguel`)
    - Price formatted in BRL (`R$ 350.000`)
- Empty state message + `Limpar filtros` button when no properties match the active filters.

### 4. Footer (`src/components/Footer.tsx`)
- Solid black background (`bg-black text-white`).
- **Left:** `LOGO` + address placeholder (`Balneário Camboriú - SC`).
- **Right:** `CONTATO:` + WhatsApp icon + `47 99123-4561` / `Kelwim Longo` / `CRECI`, plus Facebook icon, Instagram icon, and `@kelwim_longo`.

## Filtering Logic (`src/utils/filterProperties.ts`)
Pure function `filterProperties(properties: Property[], criteria: SearchCriteria): Property[]`:
- If `code` is non-empty, matches `property.code` case-insensitively (trimmed).
- Otherwise filters by:
  - `purpose` (`Venda` / `Aluguel`) if set
  - `type` (`Casa`, `Apartamento`, etc.) if set
  - `locationQuery` matching `neighborhood`, `city`, or `state` case-insensitively
  - `minBedrooms` if set
  - `maxPrice` if set
