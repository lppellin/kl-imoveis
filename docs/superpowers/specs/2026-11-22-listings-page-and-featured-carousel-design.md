# Design: Página Dedicada de Listagem/Busca e Carrossel de Destaques

**Data:** 2026-11-22
**Status:** Aprovado para revisão do plano

## 1. Objetivo

Separar o catálogo completo e os resultados de busca em uma página dedicada (`/imoveis`) com filtros sincronizados na URL, enquanto a seção **Imóveis em destaque** na Home passa a exibir **no máximo 6 imóveis** em **1 linha horizontal** com paginação lateral estilo streaming e botão **Ver mais** levando à listagem geral.

---

## 2. Roteamento `/imoveis`, Filtros na URL e Fluxo de Busca

### 2.1 Serialização e Parsing de Filtros (`src/utils/searchQueryParams.ts`)
- Criar módulo puro para converter `SearchCriteria` de/para query string (`URLSearchParams`):
  - `parseSearchCriteria(search: string): SearchCriteria`
  - `serializeSearchCriteria(criteria: SearchCriteria): string` (retorna string iniciando com `?` quando houver parâmetros, ou `''` quando vazia)
- Mapeamento de parâmetros legíveis em português:
  - `finalidade` (`purpose`: `'Venda' | 'Aluguel'`)
  - `tipo` (`type`: `'Casa' | 'Apartamento' | 'Cobertura' | 'Terreno'`)
  - `cidade` (`city`)
  - `bairro` (`neighborhood`)
  - `busca` (`locationQuery`)
  - `precoMin` (`minPrice`), `precoMax` (`maxPrice`)
  - `quartos` (`minBedrooms`), `suites` (`minSuites`), `banheiros` (`minBathrooms`), `vagas` (`minParkingSpaces`)
  - `areaMin` (`minAreaM2`), `areaMax` (`maxAreaM2`)
  - `mobilia` (`furnishedStatus`)
  - `codigo` (`code`)
- Campos vazios, inválidos ou `<= 0` para numéricos são ignorados no parsing e omitidos na serialização, mantendo `/imoveis` limpo quando não há filtros.

### 2.2 Nova Rota e Navegação (`src/App.tsx`)
- Estender `AppRoute` com `{ view: 'listings'; criteria: SearchCriteria }`.
- `parseRoute(pathname, search)` passa a reconhecer:
  - `/admin(/*)` → `{ view: 'admin' }`
  - `/favoritos` → `{ view: 'favorites' }`
  - `/imovel/:code` → `{ view: 'property', code }`
  - `/imoveis` → `{ view: 'listings', criteria: parseSearchCriteria(search) }`
  - Qualquer outro path → `{ view: 'home' }`
- **Pontos de entrada para `/imoveis`:**
  - **HeroSearch** ("Buscar imóveis", "Aplicar filtros" no painel avançado, ou "Ver todos..." na etapa 2): chama `navigateToListings(nextCriteria)` (`pushState` para `/imoveis` + query string serializada) e rola ao topo.
  - **Header e Footer ("Comprar" / "Alugar"):** navegam para `/imoveis?finalidade=Venda` ou `/imoveis?finalidade=Aluguel`, substituindo os filtros anteriores incompatíveis (como faixa de preço e código).
  - **Botão "Ver mais" na seção de destaques da Home:** navega para `/imoveis` (lista geral sem filtros).
  - **"Ver todos" e "Explorar imóveis" em `/favoritos`:** navegam para `/imoveis`.
- Histórico do browser (`popstate`) re-lê `window.location.pathname` e `window.location.search`, restaurando rota e filtros.
- Links âncora `#como-funciona` e `#anuncie` no `Header` e `Footer`: quando o usuário não estiver na Home, navegar primeiro para `/` e rolar suavemente até a seção correspondente.

### 2.3 Página `/imoveis` e Sincronização com `HeroSearch`
- No topo de `/imoveis`, renderizar `<HeroSearch>` com `compact={true}` e `activeCriteria={route.criteria}`.
- Ajustar `HeroSearch.tsx` para sincronizar `draft` sempre que `activeCriteria` mudar via navegação externa (ex.: clique em "Comprar"/"Alugar" no Header estando em `/imoveis`, botão "Limpar filtros" ou navegação via `popstate`), garantindo também que `selectedPurpose` e todos os campos da barra compacta reflitam a URL atual.
- Abaixo do `HeroSearch`, renderizar a seção de listagem:
  - Cabeçalho com eyebrow (`Catálogo` ou `Resultados da busca`), título contextual (`Imóveis à venda`, `Imóveis para alugar`, `Resultados da busca` ou `Todos os imóveis`), contador (`N imóvel(is)`) e botão **`Limpar filtros`** quando `hasAnySearchCriteria(route.criteria)` for verdadeiro (navegando para `/imoveis`).
  - Grade responsiva (`1` coluna mobile, `2` tablet, `3` desktop) via `renderCatalogGrid`, reutilizando `PropertyCard` e mantendo o mesmo tratamento de carregamento, erro e estado vazio.

---

## 3. Home — "Imóveis em destaque" (Carrossel Estilo Streaming)

### 3.1 Fonte e Limite de Dados
- Na Home (`/`), a seção `#imoveis-destaque` **não** aplica `criteria` de busca; exibe sempre os **6 primeiros imóveis visíveis** (`visibleProperties.slice(0, 6)`).
- `HeroSearch` na Home inicia sempre no wizard (passo 1) quando não está em `compact`.

### 3.2 Componente `src/components/FeaturedPropertiesCarousel.tsx`
- **Cabeçalho da seção:**
  - Esquerda: eyebrow `Últimas novidades` e heading `Imóveis em destaque`.
  - Direita: botão **`Ver mais`** (com ícone `ArrowRight`), navegando para `/imoveis` sem filtros.
- **Trilha horizontal de 1 linha:**
  - Container flex horizontal (`flex gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory`) com barra de rolagem oculta via classe utilitária CSS em `src/index.css` (`.scrollbar-none`).
  - Cada item usa `shrink-0 snap-start` com largura responsiva para exibir uma linha única:
    - Mobile (`< sm`): `w-[85%]` (1 card principal visível com prévia do próximo card indicando rolagem lateral).
    - Tablet (`sm` `>= 640px`): `sm:w-[calc((100%-1.5rem)/2)]` (2 cards por linha).
    - Desktop (`lg` `>= 1024px`): `lg:w-[calc((100%-3rem)/3)]` (3 cards por linha).
- **Paginação lateral:**
  - Botões circulares sobrepostos nas bordas esquerda e direita da trilha (`Imóveis anteriores` e `Próximos imóveis`) usando `ChevronLeft` / `ChevronRight`, com alto contraste (`bg-white/95`, borda `#1F1810]/15`, sombra) e estado `disabled` quando no início/fim da rolagem.
  - Clique nos botões executa `trackRef.current.scrollBy({ left: ±trackRef.current.clientWidth, behavior: 'smooth' })`.
  - Sincronização de `canScrollPrev` / `canScrollNext` via evento `scroll` (e `ResizeObserver` quando disponível no ambiente).
- **Estados:** preserva o mesmo feedback visual para `isLoading`, `loadError` e lista vazia (`0` imóveis visíveis).

---

## 4. Estratégia de Testes

- **`src/utils/searchQueryParams.test.ts`:** serialização e parsing de todos os campos de `SearchCriteria`, omissão de vazios/inválidos e round-trip.
- **`src/components/FeaturedPropertiesCarousel.test.tsx`:** renderização limitada a no máximo 6 imóveis, acionamento do botão `Ver mais`, botões de paginação lateral (`Imóveis anteriores` / `Próximos imóveis`) chamando `scrollBy`, além de estados `isLoading`, `loadError` e vazio.
- **`src/components/HeaderFooter.test.tsx`:** cobertura dos links âncora quando acionados fora da Home (se aplicável via prop `onNavigateSection`).
- **`src/App.test.tsx`:**
  - Home exibe no máximo 6 imóveis em destaque com botão `Ver mais`, e clicar em `Ver mais` navega para `/imoveis`.
  - Fluxo do wizard de busca na Home navega para `/imoveis?...` exibindo os imóveis filtrados.
  - Cliques em `Comprar` / `Alugar` no `Header` e `Footer` navegam para `/imoveis?finalidade=Venda` e `/imoveis?finalidade=Aluguel`.
  - Barra de busca compacta em `/imoveis` atualiza filtros e URL; `Limpar filtros` limpa a URL para `/imoveis`.
  - Carregamento direto de `/imoveis?finalidade=Aluguel&cidade=Itapema` já abre filtrado.
