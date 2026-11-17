# Kelwim Longo Imóveis Home Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Kelwim Longo Imóveis Home Page in React + Vite + TypeScript + Tailwind CSS matching the PDF layout, with mocked properties, working search/filters, and image carousels.

**Architecture:** Static React SPA built with Vite for zero-config Cloudflare Pages deployment (`dist/`). Pure filtering logic is isolated in `src/utils/filterProperties.ts`, mock data in `src/data/properties.ts`, and UI split into focused components (`Header`, `HeroSearch`, `PropertyCard`, `Footer`) composed in `src/App.tsx`.

**Tech Stack:** React 19, Vite, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, Vitest, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.

**Spec:** `docs/superpowers/specs/2026-11-16-kelwim-imoveis-home-design.md`

## Global Constraints
- Pure static SPA build (`npm run build` -> `dist/`), no backend or Node server runtime required.
- All copy in Portuguese (pt-BR) matching the PDF (`Encontre seu imóvel`, `Anuncie seu imóvel`, `Últimas novidades`, `47 99123-4561`, `Kelwim Longo`, `CRECI`, `@kelwim_longo`).
- Mocked data only in `src/data/properties.ts`.

---

### Task 1: Project Scaffold, Tailwind CSS, and Vitest Setup

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `src/index.css`, `src/main.tsx`, `src/test/setup.ts`

- [ ] **Step 1: Scaffold Vite React TypeScript app and install dependencies**
Run:
```powershell
npm create vite@latest . -- --template react-ts --no-interactive
npm install lucide-react
npm install -D tailwindcss @tailwindcss/vite vitest @testing-library/react @testing-library/jest-dom jsdom
```
- [ ] **Step 2: Configure `vite.config.ts` with Tailwind v4 plugin and Vitest `jsdom` environment**
- [ ] **Step 3: Configure `src/index.css` with `@import "tailwindcss";` and clean base styles**
- [ ] **Step 4: Create `src/test/setup.ts` importing `@testing-library/jest-dom`**
- [ ] **Step 5: Verify `npm run build` succeeds**

---

### Task 2: Property Types, Mock Data, and Filtering Logic (TDD)

**Files:**
- Create: `src/types/property.ts`
- Create: `src/data/properties.ts`
- Create: `src/utils/filterProperties.ts`
- Test: `src/utils/filterProperties.test.ts`

**Interfaces:**
- Produces: `Property`, `PropertyPurpose`, `PropertyType`, `SearchCriteria` in `src/types/property.ts`
- Produces: `MOCK_PROPERTIES: Property[]` in `src/data/properties.ts`
- Produces: `filterProperties(properties: Property[], criteria: SearchCriteria): Property[]` in `src/utils/filterProperties.ts`

- [ ] **Step 1: Write failing tests in `src/utils/filterProperties.test.ts`** covering:
  - returns all properties when criteria is empty
  - filters by purpose (`Venda` / `Aluguel`)
  - filters by property type (`Casa`, `Apartamento`)
  - filters by city or neighborhood case-insensitively
  - filters by `minBedrooms` and `maxPrice`
  - filters by `code` (exact/case-insensitive trimmed match, ignoring other filters when code is provided)
- [ ] **Step 2: Run `npx vitest run src/utils/filterProperties.test.ts` and verify it fails**
- [ ] **Step 3: Implement `src/types/property.ts`, `src/data/properties.ts` (10 realistic mocked properties in Balneário Camboriú / Itajaí / Florianópolis with multiple Unsplash/real estate photos each), and `src/utils/filterProperties.ts`**
- [ ] **Step 4: Run `npx vitest run src/utils/filterProperties.test.ts` and verify all tests pass**
- [ ] **Step 5: Commit**

---

### Task 3: Header and Footer Components

**Files:**
- Create: `src/components/Header.tsx`
- Create: `src/components/Footer.tsx`

- [ ] **Step 1: Implement `src/components/Header.tsx`** matching PDF top bar:
  - Left: `LOGO` badge/wordmark
  - Center: `Encontre seu imóvel` and `Anuncie seu imóvel` links
  - Right: `CONTATO:` + WhatsApp icon + `47 99123-4561`, `Kelwim Longo`, `CRECI`
- [ ] **Step 2: Implement `src/components/Footer.tsx`** matching PDF black footer:
  - Left: `LOGO` + address text
  - Right: `CONTATO:` + WhatsApp icon + `47 99123-4561` / `Kelwim Longo` / `CRECI` + Facebook & Instagram icons + `@kelwim_longo`

---

### Task 4: HeroSearch Component & PropertyCard with Carousel (TDD)

**Files:**
- Create: `src/components/HeroSearch.tsx`
- Create: `src/components/PropertyCard.tsx`
- Test: `src/components/PropertyCard.test.tsx`

- [ ] **Step 1: Write failing test in `src/components/PropertyCard.test.tsx`** verifying:
  - renders title, location, specs (`150,00m² - 2 Quartos - 1 Banheiro - 1 Vaga`), modality, and formatted BRL price
  - clicking next (`>`) and previous (`<`) carousel buttons cycles through `images[]`
- [ ] **Step 2: Run `npx vitest run src/components/PropertyCard.test.tsx` and verify it fails**
- [ ] **Step 3: Implement `src/components/PropertyCard.tsx`** with horizontal layout (`sm:flex-row`), left image carousel (`<`, `>`, indicator dots), right details
- [ ] **Step 4: Implement `src/components/HeroSearch.tsx`** with full-width hero image, overlay, headline, rounded white search bar (`Comprar ou alugar`, `Tipo imóvel`, `Digite a cidade ou bairro`, `Mais filtros` expandable row, `Encontrar imóvel` blue button), and `Busca por código` toggle/input below
- [ ] **Step 5: Run `npx vitest run src/components/PropertyCard.test.tsx` and verify it passes**

---

### Task 5: Compose Home Page in `App.tsx` and Verify End-to-End

**Files:**
- Modify: `src/App.tsx`
- Modify: `index.html` (title: `Kelwim Longo Imóveis`)
- Test: `src/App.test.tsx`

- [ ] **Step 1: Write `src/App.test.tsx`** testing:
  - renders Header, HeroSearch, "Últimas novidades" heading, mocked property cards, and Footer
  - filtering by city/code updates the displayed cards and shows empty state + "Limpar filtros" when no match
- [ ] **Step 2: Implement `src/App.tsx`** connecting `Header`, `HeroSearch`, `Últimas novidades` 2-column grid of `PropertyCard`, empty state, and `Footer`
- [ ] **Step 3: Run full test suite (`npx vitest run`) and production build (`npm run build`)**
- [ ] **Step 4: Commit all changes**
