# Home Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the redesigned Home Page based on `mocks/home-redesign.html` and the user-approved adjustments (attached search bar without code search, "Como funciona" section, single "Entrar em contato" button in the seller CTA section, and the user-specified PropertyCard preview layout).

**Architecture:** Modular React + TypeScript + Tailwind v4 components under `src/components/`, keeping existing `/imovel/:code` routing, `filterProperties`, `PropertyDetails`, and real contact data (`(47) 99123-4561`, `@kelwim_longo`, `Balneário Camboriú - SC`).

**Tech Stack:** React 19, Vite, TypeScript, Tailwind CSS v4, `lucide-react`, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-20-home-redesign-design.md`

## Global Constraints
- Fonts: `Playfair Display` (`.font-display`) and `Inter`.
- Palette: `#F7FAF9` page background, `#FFFFFF` elevated surfaces, `#EFF5F4` soft surfaces/chips, `#0F766E` / `#0C5F5B` primary teal, `#134E4A` primary dark text & footer, `#0F2B28` deep hero/CTA surface, `#5EEAD4` hero accent, `#B45309` rent accent.
- No "Buscar por código" button/input in `HeroSearch`.
- `SellRentCta` has only 1 CTA button: `Entrar em contato`.
- `PropertyCard` body order: Price + Purpose row -> Title -> Location + `ver mais` -> Divider -> Specs (`Maximize2` + m², `BedDouble` + quarto(s), `Bath` + banheiro(s), `Car` + vaga(s)).

---

### Task 1: Fonts, Theme Tokens, and `formatArea`

**Files:**
- Modify: `index.html`
- Modify: `src/index.css`
- Modify: `src/utils/formatters.ts`
- Test: `src/utils/formatters.test.ts`

- [ ] **Step 1: Write failing test for `formatArea`**
Test `formatArea(180)` returns `'180 m²'` and `formatArea(112.5)` returns `'112,50 m²'`.
- [ ] **Step 2: Run test to verify failure**
Run: `npx vitest run src/utils/formatters.test.ts`
- [ ] **Step 3: Update `index.html`, `src/index.css`, and `src/utils/formatters.ts`**
Load Google Fonts (`Playfair Display` + `Inter`), define `.font-display` and base `#F7FAF9` / `#0F2B28` styles in `src/index.css`, and update `formatArea`.
- [ ] **Step 4: Run test to verify pass**
Run: `npx vitest run src/utils/formatters.test.ts`

---

### Task 2: `Header` and `Footer` Redesign

**Files:**
- Modify: `src/components/Header.tsx`
- Modify: `src/components/Footer.tsx`
- Create: `src/components/HeaderFooter.test.tsx`

- [ ] **Step 1: Write failing tests for `Header` and `Footer`**
Verify `Kelwim` / `Imóveis` brand link, nav links (`Comprar`, `Alugar`, `Como funciona`, `Anunciar`), `Fale com a gente` WhatsApp CTA, mobile menu toggle, and Footer real contact info (`(47) 99123-4561`, `@kelwim_longo`, `Balneário Camboriú - SC`).
- [ ] **Step 2: Run test to verify failure**
Run: `npx vitest run src/components/HeaderFooter.test.tsx`
- [ ] **Step 3: Implement `Header.tsx` and `Footer.tsx`**
Apply `mocks/home-redesign.html` layout & palette with `onFilterPurpose` callback in `Header` and `Footer` so clicking `Comprar` / `Alugar` filters and scrolls cleanly.
- [ ] **Step 4: Run test to verify pass**
Run: `npx vitest run src/components/HeaderFooter.test.tsx`

---

### Task 3: `HeroSearch` Component (Attached Search Design Without Code Search)

**Files:**
- Modify: `src/components/HeroSearch.tsx`
- Create: `src/components/HeroSearch.test.tsx`

- [ ] **Step 1: Write failing tests for `HeroSearch`**
Verify:
  - Renders `CRECI ativo · Atendimento humano`, heading `O imóvel ideal, sem complicação.`, `Comprar` / `Alugar` tabs, `Localização`, `Tipo de imóvel`, `Faixa de preço`, `Buscar imóveis` button, and `Mais buscados:` chips (`Centro`, `Barra Sul`, `Pioneiros`, `Praia Brava`).
  - Does NOT render `Buscar por código` or `Busca por código`.
  - Submitting with location/type/price/tab invokes `onSearch` with expected `SearchCriteria`.
  - Clicking a popular chip invokes `onSearch` with `locationQuery`.
- [ ] **Step 2: Run test to verify failure**
Run: `npx vitest run src/components/HeroSearch.test.tsx`
- [ ] **Step 3: Implement `HeroSearch.tsx`**
Build the search shell matching Screenshot 3 adapted to `#0F766E` / `#EFF5F4` / `#134E4A`, keeping `compact` mode support.
- [ ] **Step 4: Run test to verify pass**
Run: `npx vitest run src/components/HeroSearch.test.tsx`

---

### Task 4: `PropertyCard` and `PropertyDetails` Redesign

**Files:**
- Modify: `src/components/PropertyCard.tsx`
- Modify: `src/components/PropertyDetails.tsx`
- Modify: `src/components/PropertyCard.test.tsx`
- Verify: `src/components/PropertyDetails.test.tsx`

- [ ] **Step 1: Update `PropertyCard.test.tsx` for the new card layout**
Verify price + purpose (`VENDA` / `ALUGUEL`), title, location with `·`, `ver mais`, specs (`150 m²`, `2 quartos`, `1 banheiro`, `1 vaga`), favorite heart toggle without triggering `onSelect`, and preserved photo carousel cycling.
- [ ] **Step 2: Run test to verify failure**
Run: `npx vitest run src/components/PropertyCard.test.tsx`
- [ ] **Step 3: Implement `PropertyCard.tsx` and align `PropertyDetails.tsx` palette**
Implement the exact card layout from the user's screenshot, and update `PropertyDetails.tsx` accent colors from `#0A66C2` to `#0F766E` / `#134E4A` + `.font-display` title.
- [ ] **Step 4: Run tests to verify pass**
Run: `npx vitest run src/components/PropertyCard.test.tsx src/components/PropertyDetails.test.tsx`

---

### Task 5: New Home Sections (`TrustStats`, `HowItWorks`, `SellRentCta`)

**Files:**
- Create: `src/components/TrustStats.tsx`
- Create: `src/components/HowItWorks.tsx`
- Create: `src/components/SellRentCta.tsx`
- Create: `src/components/HomeSections.test.tsx`

- [ ] **Step 1: Write failing tests for `TrustStats`, `HowItWorks`, and `SellRentCta`**
Verify:
  - `TrustStats` renders the 4 metrics (`100%`, `120+`, `24h`, `4,9/5`).
  - `HowItWorks` renders `Como funciona`, `Simples do primeiro contato à chave`, and the 3 steps.
  - `SellRentCta` renders `Tem um imóvel para vender ou alugar?` and **only 1** CTA link `Entrar em contato` pointing to WhatsApp (and does NOT render `Anunciar meu imóvel` or `Falar com um corretor`).
- [ ] **Step 2: Run test to verify failure**
Run: `npx vitest run src/components/HomeSections.test.tsx`
- [ ] **Step 3: Implement `TrustStats.tsx`, `HowItWorks.tsx`, and `SellRentCta.tsx`**
- [ ] **Step 4: Run test to verify pass**
Run: `npx vitest run src/components/HomeSections.test.tsx`

---

### Task 6: `App.tsx` Integration & Full Verification

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`

- [ ] **Step 1: Update `App.test.tsx` for the redesigned home & navigation flow**
Verify Header, HeroSearch, TrustStats, `Imóveis em destaque` heading, PropertyCard click navigation to `/imovel/KL-101`, returning home via `Kelwim Imóveis` brand link, filtering + clearing filters, HowItWorks, SellRentCta, and Footer.
- [ ] **Step 2: Run `App.test.tsx` to verify failure**
Run: `npx vitest run src/App.test.tsx`
- [ ] **Step 3: Update `App.tsx`**
Wire `Header`, `HeroSearch`, `TrustStats`, 3-column `#imoveis-destaque` grid, `HowItWorks`, `SellRentCta`, and `Footer`.
- [ ] **Step 4: Run full verification suite**
Run:
- `npx vitest run`
- `npm run lint`
- `npm run build`
