# Kelwim Longo Imóveis — Painel Admin CRUD Design Spec

## Goal
Criar um painel administrativo separado (`/admin`), protegido por usuário e senha (`admin`/`admin` por padrão em dev), para gerenciar o CRUD completo de imóveis persistido no **PostgreSQL via Supabase** (`@supabase/supabase-js`), mantendo o cadastro de imagens simples por URLs (pronto para receber links do Cloudflare R2 futuramente).

## Tech Stack & Global Constraints
- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS v4 + `lucide-react`
- **Database / API:** Supabase (`@supabase/supabase-js`) conectado ao PostgreSQL gerenciado pelo Supabase
- **Auth (Dev):** Validação client-side (`VITE_ADMIN_USER` / `VITE_ADMIN_PASS`, padrão `admin` / `admin`) com sessão em `sessionStorage`
- **Images:** Lista ordenada de URLs (`text[]` no PostgreSQL), sem upload/Storage nesta fase
- **Testing:** Vitest + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`
- **Language:** Português (`pt-BR`)

---

## 1. Roteamento e Isolamento (`/admin`)

### `src/App.tsx`
O roteador baseado em `window.location.pathname` passa a reconhecer três rotas:
- `/` — Catálogo público (`Header`, `HeroSearch`, grid `Últimas novidades`, `Footer`)
- `/imovel/:code` — Detalhes do imóvel (`Header`, `HeroSearch` compacto, `PropertyDetails`, `Footer`)
- `/admin` (e `/admin/*`) — Painel administrativo isolado

Regras de isolamento:
- Quando a rota ativa for `admin`, **não** renderizar `Header`, `HeroSearch` nem `Footer` do site público.
- Nenhum link, botão ou item de menu no site público deve apontar para `/admin`. O acesso ocorre diretamente pela URL (`/admin`).
- O painel admin oferece um botão `Ver site` que navega para `/` via SPA (`pushState`), atualizando a listagem pública em memória para refletir alterações feitas no admin sem exigir reload completo.

---

## 2. Autenticação (`src/utils/adminAuth.ts` + `src/components/admin/AdminLogin.tsx`)

- **Credenciais dev:** `import.meta.env.VITE_ADMIN_USER || 'admin'` e `import.meta.env.VITE_ADMIN_PASS || 'admin'`.
- **Persistência da sessão:** Chave `kelwim_admin_authenticated` (`'true'`) em `sessionStorage`.
- **Fluxo de login:**
  1. Ao acessar `/admin`, `AdminPage` verifica `isAdminAuthenticated()`.
  2. Se não autenticado, exibe `AdminLogin` (formulário centralizado com campos `Usuário` e `Senha`, botão `Entrar` e link discreto `Voltar para o site`).
  3. Credenciais inválidas exibem mensagem inline `"Usuário ou senha inválidos."` sem limpar o campo de usuário.
  4. Credenciais válidas gravam a sessão em `sessionStorage` e exibem `AdminDashboard`.
  5. Botão `Sair` no cabeçalho do painel limpa a sessão e retorna para `AdminLogin`.

> **Nota de segurança para produção:** A validação de usuário/senha no cliente com escrita liberada via chave `anon` é exclusiva para a fase de desenvolvimento. Antes do deploy em produção com dados reais do cliente, o login deve migrar para `supabase.auth.signInWithPassword` e as policies de escrita (`INSERT`, `UPDATE`, `DELETE`) no Supabase devem ser restritas a `TO authenticated`.

---

## 3. Banco PostgreSQL (Supabase) e Camada de Dados

### 3.1 Schema SQL (`supabase/schema.sql`)
Script idempotente para execução no SQL Editor do projeto Supabase (fácil de reaplicar na conta do cliente no deploy):

- **Tabela `public.properties`:**
  - `id uuid primary key default gen_random_uuid()`
  - `code text not null unique`
  - `title text not null`
  - `headline text`
  - `type text not null check (type in ('Casa', 'Apartamento', 'Cobertura', 'Terreno'))`
  - `purpose text not null check (purpose in ('Venda', 'Aluguel'))`
  - `neighborhood text not null`
  - `city text not null`
  - `state text not null`
  - `area_m2 numeric not null`
  - `built_area_m2 numeric`
  - `land_area_m2 numeric`
  - `suites integer`
  - `bedrooms integer not null default 0`
  - `bathrooms integer not null default 0`
  - `parking_spaces integer not null default 0`
  - `furnished_status text`
  - `iptu numeric`
  - `price numeric not null`
  - `images text[] not null default '{}'`
  - `description text`
  - `created_at timestamptz not null default now()`
  - `updated_at timestamptz not null default now()`
- **Trigger `set_updated_at`:** Atualiza `updated_at = now()` em todo `UPDATE`.
- **Seed inicial:** `INSERT INTO public.properties (...) VALUES (...) ON CONFLICT (code) DO NOTHING;` com os imóveis atuais de `MOCK_PROPERTIES`.
- **RLS (Row Level Security):**
  - `ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;`
  - Leitura pública (`SELECT` para `anon, authenticated` com `USING (true)`).
  - Políticas de escrita dev (`INSERT`, `UPDATE`, `DELETE` para `anon, authenticated` com `USING (true) WITH CHECK (true)`), acompanhadas de comentário explicando como alterar para `TO authenticated` antes de ir para produção.

### 3.2 Variáveis de Ambiente (`.env.example`)
```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_ADMIN_USER=admin
VITE_ADMIN_PASS=admin
```
Para trocar da conta dev para a conta do cliente no deploy, basta rodar `supabase/schema.sql` no novo projeto Supabase e atualizar `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

### 3.3 Cliente e Repositório (`src/lib/supabase.ts` + `src/services/propertyRepository.ts`)
- **`src/lib/supabase.ts`:**
  - `isSupabaseConfigured()`: retorna `true` somente se `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estiverem preenchidas.
  - `getSupabaseClient()`: cria e retorna o client singleton quando configurado, ou `null` caso contrário.
- **`src/services/propertyRepository.ts`:**
  - Tipo `PropertyInput = Omit<Property, 'id'>`.
  - Mapeadores puros `mapRowToProperty(row)` e `mapPropertyToRow(input)` convertendo `snake_case` ↔ `camelCase`, `numeric` → `number` e `null` → `undefined` nos campos opcionais.
  - Operações assíncronas:
    - `listProperties(): Promise<Property[]>` (ordena por `created_at desc`)
    - `createProperty(input: PropertyInput): Promise<Property>`
    - `updateProperty(id: string, input: PropertyInput): Promise<Property>`
    - `deleteProperty(id: string): Promise<void>`
  - **Tratamento de erro de código duplicado:** erro Postgres `23505` (unique violation em `code`) gera mensagem amigável `"Já existe um imóvel cadastrado com este código."`.
  - **Fallback sem `.env`:** Quando `isSupabaseConfigured()` for `false` (ex.: testes Vitest ou preview local antes de configurar o `.env`), as operações usam um store em memória inicializado com `MOCK_PROPERTIES` (com validação de código duplicado também no fallback).
  - No carregamento inicial do site público (`App.tsx`), quando `isSupabaseConfigured()` for `false`, o estado inicia sincronamente com `MOCK_PROPERTIES`; quando `true`, busca via `listProperties()` exibindo estado de carregamento e mensagem de erro amigável caso a requisição falhe.

---

## 4. Interface do Painel CRUD (`src/components/admin/`)

### 4.1 `AdminDashboard.tsx`
- **Barra superior:** Título `Painel Admin`, subtítulo `Gerenciamento de imóveis`, indicador discreto de conexão (`Supabase conectado` em verde ou `Modo local (sem .env)` em âmbar), botões `Ver site` e `Sair`.
- **Barra de ferramentas:**
  - Campo de busca rápida (`Buscar por código, título, bairro ou cidade...`) filtrando a lista em tempo real.
  - Contador de imóveis visíveis/totais.
  - Botão primário `+ Novo imóvel` (`#0A66C2`).
- **Listagem de imóveis:**
  - Exibe cada imóvel com miniatura da primeira imagem (ou placeholder neutro se `images` estiver vazio), `code` em destaque, `title`, `type` + `purpose`, localização (`neighborhood - city/state`), preço formatado com `formatPrice`, e ações `Editar` e `Excluir`.
  - Estado vazio com mensagem clara quando não houver imóveis cadastrados ou para o termo buscado.
- **Exclusão segura:**
  - Clicar em `Excluir` abre confirmação explícita (`Confirmar exclusão do imóvel <code >?` com botões `Cancelar` e `Excluir definitivamente`) antes de chamar `deleteProperty`.
- **Feedback:** Mensagens de sucesso/erro no topo do painel após criar, editar ou excluir.

### 4.2 `PropertyFormModal.tsx`
Modal (ou drawer responsivo com rolagem interna) usado tanto para criação quanto para edição de um imóvel:
- **Grupo 1 — Identificação & Negócio:**
  - Código* (`code`, ex.: `KL-108`)
  - Título* (`title`, ex.: `Casa para venda`)
  - Chamada / Headline (`headline`, opcional)
  - Tipo* (`Casa` | `Apartamento` | `Cobertura` | `Terreno`)
  - Finalidade* (`Venda` | `Aluguel`)
  - Preço (R$)* (`price`)
  - IPTU (R$) (`iptu`, opcional)
  - Mobília (`furnishedStatus`, opcional, ex.: `Mobiliado`, `Semimobiliado`)
- **Grupo 2 — Localização:**
  - Bairro* (`neighborhood`)
  - Cidade* (`city`)
  - UF* (`state`, 2 letras uppercase)
- **Grupo 3 — Medidas & Cômodos:**
  - Área principal (m²)* (`areaM2`)
  - Área construída (m²) (`builtAreaM2`, opcional)
  - Área do terreno (m²) (`landAreaM2`, opcional)
  - Quartos* (`bedrooms`, ≥ 0)
  - Suítes (`suites`, opcional, ≥ 0)
  - Banheiros* (`bathrooms`, ≥ 0)
  - Vagas de garagem* (`parkingSpaces`, ≥ 0)
- **Grupo 4 — Descrição:**
  - `description` (textarea multilinha)
- **Grupo 5 — Fotos (URLs):**
  - Campo de texto para inserir/colar uma URL (`https://...`, ex.: futuro link do Cloudflare R2) + botão `Adicionar`.
  - Lista de fotos adicionadas com miniatura de preview (com fallback visual se a imagem falhar ao carregar), botões para reordenar (`Subir` / `Descer`) e `Remover`.
- **Validações e submissão:**
  - Campos obrigatórios marcados e validados antes do envio; `price > 0`, `areaM2 > 0`, contagens `>= 0`.
  - Botão de submit bloqueado (`Salvando...`) durante a requisição para evitar envios duplicados.

---

## 5. Estratégia de Testes
1. **`src/utils/adminAuth.test.ts`:** Login válido/inválido (`admin`/`admin`), persistência em `sessionStorage` e logout.
2. **`src/services/propertyRepository.test.ts`:** Mapeamento `row <-> Property`, fallback CRUD (listar, criar, atualizar, excluir, código duplicado) e chamadas ao cliente Supabase mockado (incluindo mapeamento do erro `23505`).
3. **`src/components/admin/AdminPage.test.tsx`:** Fluxo completo da UI do admin — bloqueio por login, autenticação com `admin/admin`, criação de imóvel com URL de imagem, edição, busca na listagem, confirmação de exclusão e logout.
4. **`src/App.test.tsx`:** Garantir que `/` e `/imovel/:code` continuam funcionando e que `/admin` renderiza a tela de login isolada sem `Header`/`Footer` públicos.
