# Kelwim Longo Imóveis — Home Redesign Design Spec

## Goal
Implement the redesigned Home Page based on `mocks/home-redesign.html` and user-approved adjustments, preserving existing `/imovel/:code` routing, property details view, photo carousel, and search filtering logic.

## Visual System & Typography
- **Fonts (`index.html`, `src/index.css`):**
  - Display: `Playfair Display` (weights 500, 600, 700), exposed via `.font-display`.
  - Body/UI: `Inter` (weights 400, 500, 600, 700).
- **Color Palette:**
  - Page background: `#F7FAF9`
  - Elevated surface: `#FFFFFF`
  - Soft surface / chips / code badge: `#EFF5F4`
  - Primary brand / CTA: `#0F766E` (hover `#0C5F5B`)
  - Primary dark text & Footer surface: `#134E4A`
  - Deep surface (Hero overlay & CTA section): `#0F2B28`
  - Subtle highlight (hero accent): `#5EEAD4`
  - Rent badge accent: `#B45309`

## Architecture & Component Boundaries
Modular React components under `src/components/`:

1. **`Header` (`src/components/Header.tsx`)**
   - Sticky translucent bar (`bg-white/90 backdrop-blur`, `border-b border-[#134E4A]/10`).
   - Brand lockup (`Kelwim` in `Playfair Display` `#0F766E` + `Imóveis` uppercase `#134E4A/70`) linking to `/` (`onNavigateHome`).
   - Navigation links (`Comprar`, `Alugar`, `Como funciona`, `Anunciar`) + mobile menu drawer toggle for small screens.
   - `Comprar` / `Alugar` trigger purpose filter (`Venda` / `Aluguel`) and scroll to `#imoveis-destaque`.
   - Primary CTA pill `Fale com a gente` linking to `BROKER_WHATSAPP_URL`.

2. **`HeroSearch` (`src/components/HeroSearch.tsx`)**
   - Full-width hero with `HERO_IMAGE_URL`, `#0F2B28` gradient overlay, badge `CRECI ativo · Atendimento humano`, `Playfair Display` H1 `O imóvel ideal, sem complicação.`, and subtitle.
   - **Search shell (adapted from attached mockup to `#0F766E` / `#EFF5F4` palette, without "Buscar por código"):**
     - Purpose tabs (`Comprar` / `Alugar`): clicking a tab switches active tab (`Venda` / `Aluguel`) and submits/applies filter; initial home load keeps `criteria` empty (`{}`) so all properties appear until user filters, while defaulting the visual tab highlight cleanly (or toggling active tab between `Comprar` and `Alugar`, plus allowing `Comprar` / `Alugar` selection to filter when clicked or submitted).
     - Three inline fields:
       1. `Localização`: text input (`placeholder="Cidade ou bairro"`, `aria-label="Cidade ou bairro"`).
       2. `Tipo de imóvel`: `<select>` (`Todos os tipos`, `Casa`, `Apartamento`, `Cobertura`, `Terreno`).
       3. `Faixa de preço`: `<select>` with `Qualquer valor` and context-appropriate price ceilings (`Até R$ 5.000` for Aluguel; `Até R$ 500.000`, `Até R$ 1.000.000`, `Até R$ 2.000.000` for Venda; or all options when no purpose is forced).
     - Submit button: `Buscar imóveis` (`#0F766E`).
     - Bottom meta row: `Mais buscados:` chips (`Centro`, `Barra Sul`, `Pioneiros`, `Praia Brava`). Clicking a chip sets `locationQuery` and triggers `onSearch`. No `Buscar por código` button.
   - `compact` mode preserved when viewing `/imovel/:code`.

3. **`TrustStats` (`src/components/TrustStats.tsx`)**
   - White strip with subtle bottom border (`border-b border-[#134E4A]/10`) and 4 trust items:
     - `100%` — `Anúncios verificados`
     - `120+` — `Imóveis disponíveis`
     - `24h` — `Resposta do corretor`
     - `4,9/5` — `Avaliação dos clientes`

4. **`PropertyCard` (`src/components/PropertyCard.tsx`)**
   - Vertical card inside a 3-column grid (`grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3`), styled with `#0F766E` / `#134E4A` palette.
   - Top image (`h-56`) with:
     - Purpose pill badge top-left (`VENDA` / `ALUGUEL` uppercase).
     - Favorite toggle button top-right (`Heart` icon, local state, `e.stopPropagation()`).
     - Preserved prev/next carousel arrows (`<` / `>`) and bottom pagination dots (`e.stopPropagation()`).
   - Card body (exact order per user-provided card reference):
     - **Price row:** Formatted BRL price on the left (`R$ 920.000` or `R$ 4.200 / mês`) and purpose label on the right (`VENDA` / `ALUGUEL` uppercase).
     - **Title:** Property title (`property.headline ?? property.title`, semibold `#134E4A`).
     - **Location + `ver mais` row:** Location (`{neighborhood} · {city} · {state}`) with `MapPin` icon on the left, and action label/button `ver mais` (`text-[#0F766E]`) aligned on the right above the divider.
     - **Specs footer row (separated by `border-t border-[#134E4A]/10`):** `Maximize2` + `{area} m²`, `BedDouble` + `{bedrooms} quarto(s)`, `Bath` + `{bathrooms} banheiro(s)`, `Car` + `{parkingSpaces} vaga(s)` (lowercase labels, omitting zero counts except area).

5. **`HowItWorks` (`src/components/HowItWorks.tsx`)**
   - `id="como-funciona"`, white background with top/bottom borders (`border-y border-[#134E4A]/10`).
   - Eyebrow `Como funciona`, heading `Simples do primeiro contato à chave`.
   - 3-column step grid:
     1. `1. Busque e compare` (`Search` icon)
     2. `2. Visite sem compromisso` (`CalendarCheck` icon)
     3. `3. Feche com segurança` (`KeyRound` icon)

6. **`SellRentCta` (`src/components/SellRentCta.tsx`)**
   - `id="anuncie"`, dark teal background (`bg-[#0F2B28]`).
   - Heading `Tem um imóvel para vender ou alugar?`, supporting copy `Anuncie com a Kelwim: avaliação gratuita, fotos profissionais e divulgação completa. Você só paga quando fechar.`
   - **Single CTA button:** `Entrar em contato` linking to `BROKER_WHATSAPP_URL` (`target="_blank" rel="noreferrer"`).

7. **`Footer` (`src/components/Footer.tsx`)**
   - `bg-[#134E4A] text-white/80`, 3 columns:
     - Brand summary (`Kelwim Imóveis`, `Balneário Camboriú - SC`, `CRECI`).
     - Navigation (`Comprar`, `Alugar`, `Como funciona`, `Anunciar`).
     - Real contact info (`(47) 99123-4561`, WhatsApp link, `@kelwim_longo` Instagram link).

8. **`PropertyDetails` (`src/components/PropertyDetails.tsx`) & `App` (`src/App.tsx`)**
   - Align `PropertyDetails` accent colors (`#0F766E` / `#134E4A`) and display heading font with the new theme while keeping all existing specs, gallery mosaic, lightbox modal, and WhatsApp CTA intact.
   - Update `App.tsx` to render `TrustStats`, `PropertyCard` grid (`#imoveis-destaque`), `HowItWorks`, and `SellRentCta` on the home view, while keeping `/imovel/:code` details view and empty-filter state (`Limpar filtros` / `Ver todos`).

## Verification & Testing Strategy
- Update existing Vitest + Testing Library unit tests (`App.test.tsx`, `PropertyCard.test.tsx`) and add tests for the updated `HeroSearch` (tabs, price/type/location filters, popular chips, absence of "Buscar por código"), `HowItWorks`, and `SellRentCta` (single `Entrar em contato` link).
- Verify `npx vitest run`, `npm run lint`, and `npm run build` all pass cleanly.
