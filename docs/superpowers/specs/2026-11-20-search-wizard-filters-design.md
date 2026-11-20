# Design: Wizard de Busca e Filtros Avançados

**Data:** 2026-11-20
**Status:** Aprovado para revisão do plano

## 1. Objetivo e Fonte de Dados

Substituir a barra horizontal única em `HeroSearch` por um fluxo guiado em formato **wizard** de 3 etapas, complementado por um painel expansível de **Mais filtros** inspirado nos principais portais imobiliários brasileiros (ZAP Imóveis, VivaReal, QuintoAndar e Imovelweb).

**Regra fundamental de dados:** Todos os contadores nos cards e todas as opções dinâmicas de filtro (cidades, bairros e estados de mobília) são derivados **exclusivamente** dos imóveis ativos (`!isHidden`) carregados do banco Supabase (ou fallback local em testes/ambiente sem Supabase) via `App.tsx`, refletindo imediatamente o que for cadastrado ou editado pelo painel `/admin`.

---

## 2. Fluxo do Wizard (`HeroSearch`)

### 2.1 Etapa 1 — Escolha de Finalidade (2 cards)
- Exibe 2 cards principais lado a lado (empilhados em telas pequenas):
  - **Comprar** (`purpose = 'Venda'`)
  - **Alugar** (`purpose = 'Aluguel'`)
- Cada card segue a estética da referência visual (fundo branco, cantos arredondados, ícone circular suave em tom quente da paleta `#FAF7F1` / `#7C4A06`, título e contagem real de imóveis ativos no catálogo, ex.: `12 imóveis`).
- Clicar em um dos cards define `purpose` e avança automaticamente para a **Etapa 2**.

### 2.2 Etapa 2 — Escolha de Tipo de Imóvel (3 cards + "Ver todos")
- Cabeçalho discreto com indicador de etapa e breadcrumb/botão `Voltar` para alterar a finalidade escolhida.
- Exibe 3 cards clicáveis no mesmo estilo visual:
  - **Casas** (`type = 'Casa'`)
  - **Apartamentos** (`type = 'Apartamento'`)
  - **Terrenos** (`type = 'Terreno'`)
- Cada card mostra a contagem real de imóveis ativos compatíveis com a `purpose` selecionada na Etapa 1.
- Abaixo dos cards, alinhado à direita, um botão menor **`Ver todos`**:
  - Ao clicar, mantém a `purpose` selecionada na Etapa 1, limpa o filtro de `type`, dispara `onSearch` imediatamente e rola a página até a vitrine (`#imoveis-destaque`).
- Ao clicar em **Casas**, **Apartamentos** ou **Terrenos**, define `type` e avança para a **Etapa 3**.

### 2.3 Etapa 3 — Localização, Faixa de Preço e Ações
- Topo do card com pílulas de resumo clicáveis das etapas anteriores (ex.: `Comprar`, `Casa`) permitindo voltar diretamente para editar a finalidade ou o tipo, além de um botão `Reiniciar` / `Voltar`.
- Campos visíveis principais (layout em grid responsivo):
  1. **Cidade** (`city`): seletor (`<select>`) populado exclusivamente com as cidades únicas presentes nos imóveis ativos do banco (com opção padrão `"Todas as cidades"`), priorizando as cidades compatíveis com finalidade/tipo selecionados (ou todas do catálogo caso o recorte esteja vazio).
  2. **Bairro (opcional)** (`neighborhood`): seletor (`<select>`) opcional populado exclusivamente com os bairros únicos existentes no banco para a `city` selecionada (ou todos os bairros ativos quando nenhuma cidade estiver selecionada), com opção padrão `"Todos os bairros (opcional)"`. Ao trocar de cidade, um bairro incompatível é limpo automaticamente.
  3. **Faixa de preço** (`minPrice` e `maxPrice`): controle combinado de **Mínimo** e **Máximo** com inputs numéricos formatados/claros e atalhos rápidos contextuais à finalidade (`Venda` vs `Aluguel`).
- Ações à direita:
  - Botão **`Mais filtros`**: alterna a abertura de um painel expansível **logo abaixo da barra de busca dentro do próprio Hero**, exibindo um badge com a quantidade de filtros avançados ativos.
  - Botão primário **`Buscar imóveis`**: submete todos os critérios selecionados via `onSearch` e rola até `#imoveis-destaque`.

### 2.4 Modo `compact` e Navegação Externa
- **Modo `compact` (página de detalhes `/imovel/:code`):** pula as etapas de cards (1 e 2) e renderiza diretamente a **Etapa 3** (com seletor de `purpose` e `type` acessível nas pílulas/painel) para preservar a altura enxuta do topo da página de detalhes.
- **Cliques externos (`Header`, `Footer`, `Limpar filtros`):**
  - Quando `selectedPurpose` mudar externamente (ex.: clique em `Comprar`/`Alugar` no menu), `HeroSearch` sincroniza a finalidade sem quebrar a interação do usuário.
  - Quando `criteria` for limpo em `App.tsx` (ex.: botão `Limpar filtros` ou `Ver todos` da vitrine), o estado de busca volta ao padrão.

---

## 3. Painel Expansível "Mais Filtros"

Inspirado nos filtros avançados de ZAP Imóveis, VivaReal, QuintoAndar e Imovelweb, utilizando exclusivamente atributos existentes em `Property` (`public.properties`):

1. **Tipo de imóvel (`type`):** seletor em chips (`Todos`, `Casa`, `Apartamento`, `Cobertura`, `Terreno`) — permite trocar de tipo rapidamente e torna `Cobertura` acessível na busca.
2. **Quartos (`minBedrooms`):** chips `Qualquer`, `1+`, `2+`, `3+`, `4+`.
3. **Suítes (`minSuites`):** chips `Qualquer`, `1+`, `2+`, `3+`.
4. **Vagas de garagem (`minParkingSpaces`):** chips `Qualquer`, `1+`, `2+`, `3+`.
5. **Banheiros (`minBathrooms`):** chips `Qualquer`, `1+`, `2+`, `3+`.
6. **Área em m² (`minAreaM2`, `maxAreaM2`):** inputs numéricos para intervalo mínimo e máximo comparados contra `property.areaM2`.
7. **Mobília (`furnishedStatus`):** chips dinâmicos derivados dos valores distintos de `furnishedStatus` existentes nos imóveis cadastrados no banco (ex.: `Mobiliado`, `Mobília parcial`, `Sem mobília`), além de `Qualquer`.
8. **Código do imóvel (`code`):** campo de texto direto (ex.: `KL-101`).
9. **Rodapé do painel:**
   - Preview em tempo real da quantidade de imóveis encontrados para os filtros atuais (ex.: `14 imóveis encontrados`).
   - Botão `Limpar mais filtros` para zerar apenas os filtros extras.
   - Botão `Aplicar filtros` para disparar a busca imediatamente com todos os critérios selecionados e fechar o painel (o botão principal `Buscar imóveis` da barra também envia todos os filtros do painel).

---

## 4. Modelo de Dados e Funções Puras

### 4.1 `SearchCriteria` (`src/types/property.ts`)
Expandir `SearchCriteria` mantendo compatibilidade com campos existentes:

```ts
export interface SearchCriteria {
  purpose?: PropertyPurpose | ''
  type?: PropertyType | ''
  city?: string
  neighborhood?: string
  locationQuery?: string
  minBedrooms?: number
  minSuites?: number
  minBathrooms?: number
  minParkingSpaces?: number
  minAreaM2?: number
  maxAreaM2?: number
  minPrice?: number
  maxPrice?: number
  furnishedStatus?: string
  code?: string
}
```

### 4.2 `filterProperties.ts` (`src/utils/filterProperties.ts`)
- **`filterProperties(properties, criteria)`**:
  - Se `code` preenchido (não vazio após `trim()`), retorna correspondência exata (case-insensitive) de `property.code`, mantendo comportamento atual.
  - Aplica filtros cumulativos (AND):
    - `purpose` (igualdade exata)
    - `type` (igualdade exata)
    - `city` (igualdade case-insensitive após `trim()`)
    - `neighborhood` (igualdade case-insensitive após `trim()`)
    - `locationQuery` (mantido para retrocompatibilidade: substring case-insensitive em `neighborhood city state`)
    - `minPrice` (`property.price >= minPrice`) e `maxPrice` (`property.price <= maxPrice`)
    - `minBedrooms` (`property.bedrooms >= minBedrooms`)
    - `minSuites` (`(property.suites ?? 0) >= minSuites`)
    - `minBathrooms` (`property.bathrooms >= minBathrooms`)
    - `minParkingSpaces` (`property.parkingSpaces >= minParkingSpaces`)
    - `minAreaM2` (`property.areaM2 >= minAreaM2`) e `maxAreaM2` (`property.areaM2 <= maxAreaM2`)
    - `furnishedStatus` (igualdade case-insensitive em `property.furnishedStatus`)
- **Helpers de extração de metadados do catálogo:**
  - `getCatalogSearchOptions(properties, purpose?, type?, city?)`: retorna de forma determinística e ordenada (`pt-BR`):
    - `purposeCounts`: contagem por `'Venda'` e `'Aluguel'`
    - `typeCounts`: contagem por `'Casa'`, `'Apartamento'`, `'Cobertura'`, `'Terreno'` (filtrada por `purpose` quando definida)
    - `cities`: lista única e ordenada de cidades cadastradas nos imóveis
    - `neighborhoods`: lista única e ordenada de bairros filtrados pela `city` selecionada (ou de todo o recorte quando sem cidade)
    - `furnishedStatuses`: lista única e ordenada de `furnishedStatus` não vazios cadastrados

---

## 5. Estrutura de Componentes e Integração

- **`src/components/HeroSearch.tsx`**: componente principal do Hero que gerencia o passo atual do wizard (`1 | 2 | 3`), estado local de rascunho dos filtros, abertura do painel `Mais filtros` e emissão de `onSearch`.
- **`src/components/search/SearchWizardCards.tsx`**: renderiza os cards da Etapa 1 (Comprar / Alugar) e da Etapa 2 (Casa / Apartamento / Terreno + botão menor `Ver todos` à direita).
- **`src/components/search/SearchFilterBar.tsx`**: renderiza a Etapa 3 (pílulas de finalidade/tipo, Cidade, Bairro opcional, Faixa de preço mín/máx com atalhos, botão `Mais filtros` com contador e botão `Buscar imóveis`).
- **`src/components/search/SearchAdvancedPanel.tsx`**: renderiza o painel expansível abaixo da barra de busca dentro do Hero com os filtros inspirados nos portais e preview de resultados.
- **`src/App.tsx`**:
  - Passa `properties={visibleProperties}` e um sinal/chave ou critério sincronizado para `HeroSearch`.
  - Atualiza `hasActiveFilters` para incluir todos os novos campos de `SearchCriteria` (como `city`, `neighborhood`, `minPrice`, `minBedrooms`, `minSuites`, `minBathrooms`, `minParkingSpaces`, `minAreaM2`, `maxAreaM2`, `furnishedStatus`, `code`).

---

## 6. Estratégia de Testes

- **Unitários (`src/utils/filterProperties.test.ts`):**
  - Filtragem por cada novo critério (`city`, `neighborhood`, `minPrice`, `maxPrice`, `minSuites`, `minBathrooms`, `minParkingSpaces`, `minAreaM2`, `maxAreaM2`, `furnishedStatus`, `code`).
  - Extração de cidades, bairros dependentes da cidade, contagens por finalidade/tipo e valores de `furnishedStatus` exclusivamente a partir da lista de imóveis fornecida.
- **Componentes e Integração (`src/components/HeroSearch.test.tsx` e `src/App.test.tsx`):**
  - Fluxo completo do wizard: Etapa 1 (`Comprar`/`Alugar` com contagens reais) → Etapa 2 (`Casas`/`Apartamentos`/`Terrenos` com contagens reais e botão `Ver todos` que aplica apenas finalidade) → Etapa 3 (`Cidade`, `Bairro` dependente, `Faixa de preço`, envio da busca).
  - Abertura e aplicação de filtros do painel expansível `Mais filtros` (vagas, quartos, suítes, banheiros, área, mobília, cobertura, código).
  - Modo `compact` iniciando direto na Etapa 3.
  - Sincronização com `Header`/`Footer` e limpeza de filtros em `App.tsx`.
