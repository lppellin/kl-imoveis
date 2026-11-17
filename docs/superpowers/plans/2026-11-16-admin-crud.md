# Painel Admin CRUD de Imóveis Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar o painel administrativo isolado (`/admin`) autenticado por usuário/senha (`admin`/`admin` em dev) com CRUD completo de imóveis persistido no PostgreSQL via Supabase (`@supabase/supabase-js`) e fallback local em memória quando o `.env` não estiver configurado.

**Architecture:** A aplicação mantém uma SPA única (React + Vite) com roteamento via `window.location.pathname`. A rota `/admin` renderiza uma casca totalmente isolada (`AdminPage`) sem cabeçalho, busca ou rodapé públicos. A persistência fica encapsulada em `src/services/propertyRepository.ts` usando `@supabase/supabase-js` quando `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estão definidas, e um store em memória inicializado com `MOCK_PROPERTIES` como fallback automático em testes/dev sem `.env`.

**Tech Stack:** React 19, Vite, TypeScript, Tailwind CSS v4, `lucide-react`, `@supabase/supabase-js`, Vitest, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `oxlint`.

**Spec:** `docs/superpowers/specs/2026-11-16-admin-crud-design.md`

## Global Constraints
- Tudo em Português (`pt-BR`).
- `/admin` deve ser totalmente isolado (sem `Header`, `HeroSearch` ou `Footer` públicos) e sem links públicos apontando para `/admin`.
- Credenciais dev padrão: `admin` / `admin` (configuráveis via `VITE_ADMIN_USER` / `VITE_ADMIN_PASS`), sessão em `sessionStorage` (`kelwim_admin_authenticated`).
- Imagens gerenciadas como lista de URLs (`string[]` / `text[]`), sem upload/Storage nesta fase (pronto para receber URLs do Cloudflare R2 futuramente).
- Manter os testes existentes em `src/App.test.tsx` funcionando sincronamente quando Supabase não estiver configurado.
- Oxlint ativo (`npm run lint`); não exportar funções não-componentes de arquivos `.tsx` se gerar warnings de `react/only-export-components`.

---

## File Structure
- Modify: `package.json`, `.gitignore`
- Create: `.env.example`
- Create: `supabase/schema.sql`
- Create: `src/lib/supabase.ts`
- Create: `src/services/propertyRepository.ts`, `src/services/propertyRepository.test.ts`
- Create: `src/utils/adminAuth.ts`, `src/utils/adminAuth.test.ts`
- Create: `src/components/admin/AdminLogin.tsx`
- Create: `src/components/admin/PropertyFormModal.tsx`, `src/components/admin/PropertyFormModal.test.tsx`
- Create: `src/components/admin/AdminDashboard.tsx`
- Create: `src/components/admin/AdminPage.tsx`, `src/components/admin/AdminPage.test.tsx`
- Modify: `src/App.tsx`, `src/App.test.tsx`

---

### Task 1: Dependência Supabase, Configuração `.env` e Schema SQL PostgreSQL

**Files:**
- Modify: `package.json`
- Modify: `.gitignore`
- Create: `.env.example`
- Create: `supabase/schema.sql`

- [ ] **Step 1: Instalar `@supabase/supabase-js`**

Run:
```powershell
npm install @supabase/supabase-js
```
Expected: `@supabase/supabase-js` adicionado em `package.json` e `package-lock.json` sem erros.

- [ ] **Step 2: Proteger `.env` no `.gitignore` e criar `.env.example`**

Adicionar `.env` e `.env.*` (exceto `!.env.example`) ao `.gitignore`. Criar `.env.example`:
```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_ADMIN_USER=admin
VITE_ADMIN_PASS=admin
```

- [ ] **Step 3: Criar `supabase/schema.sql`**

Criar script SQL idempotente para o SQL Editor do Supabase contendo:
- `create extension if not exists pgcrypto;`
- `create table if not exists public.properties (...)` com colunas `id uuid primary key default gen_random_uuid()`, `code text not null unique`, `title text not null`, `headline text`, `type text not null check (type in ('Casa', 'Apartamento', 'Cobertura', 'Terreno'))`, `purpose text not null check (purpose in ('Venda', 'Aluguel'))`, `neighborhood text not null`, `city text not null`, `state text not null`, `area_m2 numeric not null`, `built_area_m2 numeric`, `land_area_m2 numeric`, `suites integer`, `bedrooms integer not null default 0`, `bathrooms integer not null default 0`, `parking_spaces integer not null default 0`, `furnished_status text`, `iptu numeric`, `price numeric not null`, `images text[] not null default '{}'`, `description text`, `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`.
- Função `public.set_properties_updated_at()` e trigger `trg_properties_updated_at`.
- `alter table public.properties enable row level security;`
- Policies dev (`properties_select_public`, `properties_insert_dev`, `properties_update_dev`, `properties_delete_dev`) com comentário claro explicando como alterar as policies de escrita para `TO authenticated` antes de ir para produção.
- Seed `insert into public.properties (...) values (...) on conflict (code) do nothing;` com os 10 imóveis (`KL-101` a `KL-110`) de `src/data/properties.ts`.

- [ ] **Step 4: Commit**

```powershell
git add package.json package-lock.json .gitignore .env.example supabase/schema.sql
git commit -m "chore: add supabase client dependency and PostgreSQL schema"
```

---

### Task 2: Cliente Supabase e Repositório de Imóveis (TDD)

**Files:**
- Create: `src/lib/supabase.ts`
- Create: `src/services/propertyRepository.ts`
- Test: `src/services/propertyRepository.test.ts`

**Interfaces:**
- Consumes: `Property`, `PropertyPurpose`, `PropertyType` (`src/types/property.ts`), `MOCK_PROPERTIES` (`src/data/properties.ts`)
- Produces:
  - `isSupabaseConfigured(): boolean` e `getSupabaseClient(): SupabaseClient | null` em `src/lib/supabase.ts`
  - `PropertyInput = Omit<Property, 'id'>`
  - `PropertyRow` interface em `src/services/propertyRepository.ts`
  - `mapRowToProperty(row: PropertyRow): Property`
  - `mapPropertyToRow(input: PropertyInput): Omit<PropertyRow, 'id' | 'created_at' | 'updated_at'>`
  - `listProperties(client?: SupabaseLike | null): Promise<Property[]>`
  - `createProperty(input: PropertyInput, client?: SupabaseLike | null): Promise<Property>`
  - `updateProperty(id: string, input: PropertyInput, client?: SupabaseLike | null): Promise<Property>`
  - `deleteProperty(id: string, client?: SupabaseLike | null): Promise<void>`
  - `resetFallbackProperties(): void`

- [ ] **Step 1: Escrever testes que falham em `src/services/propertyRepository.test.ts`**

```typescript
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Property } from '../types/property'
import {
  createProperty,
  deleteProperty,
  listProperties,
  mapPropertyToRow,
  mapRowToProperty,
  resetFallbackProperties,
  updateProperty,
  type PropertyInput,
} from './propertyRepository'

const SAMPLE_INPUT: PropertyInput = {
  code: 'KL-999',
  title: 'Casa Teste',
  headline: 'Casa Teste em BC',
  type: 'Casa',
  purpose: 'Venda',
  neighborhood: 'Centro',
  city: 'Balneário Camboriú',
  state: 'SC',
  areaM2: 180,
  builtAreaM2: 150,
  landAreaM2: 300,
  suites: 1,
  bedrooms: 3,
  bathrooms: 2,
  parkingSpaces: 2,
  furnishedStatus: 'Mobiliado',
  iptu: 120,
  price: 950000,
  images: ['https://example.com/1.jpg'],
  description: 'Descrição teste',
}

describe('propertyRepository', () => {
  beforeEach(() => {
    resetFallbackProperties()
  })

  it('maps database row snake_case to Property camelCase and back', () => {
    const row = {
      id: 'uuid-1',
      code: 'KL-999',
      title: 'Casa Teste',
      headline: null,
      type: 'Casa' as const,
      purpose: 'Venda' as const,
      neighborhood: 'Centro',
      city: 'Balneário Camboriú',
      state: 'SC',
      area_m2: '180.5' as unknown as number,
      built_area_m2: null,
      land_area_m2: 300,
      suites: null,
      bedrooms: 3,
      bathrooms: 2,
      parking_spaces: 2,
      furnished_status: null,
      iptu: null,
      price: '950000' as unknown as number,
      images: ['https://example.com/1.jpg'],
      description: null,
    }

    const mapped = mapRowToProperty(row)
    expect(mapped).toEqual<Property>({
      id: 'uuid-1',
      code: 'KL-999',
      title: 'Casa Teste',
      headline: undefined,
      type: 'Casa',
      purpose: 'Venda',
      neighborhood: 'Centro',
      city: 'Balneário Camboriú',
      state: 'SC',
      areaM2: 180.5,
      builtAreaM2: undefined,
      landAreaM2: 300,
      suites: undefined,
      bedrooms: 3,
      bathrooms: 2,
      parkingSpaces: 2,
      furnishedStatus: undefined,
      iptu: undefined,
      price: 950000,
      images: ['https://example.com/1.jpg'],
      description: undefined,
    })

    const backToRow = mapPropertyToRow(SAMPLE_INPUT)
    expect(backToRow).toMatchObject({
      code: 'KL-999',
      area_m2: 180,
      built_area_m2: 150,
      parking_spaces: 2,
      furnished_status: 'Mobiliado',
    })
  })

  it('supports full CRUD in memory fallback when Supabase client is null', async () => {
    const initial = await listProperties(null)
    expect(initial.length).toBeGreaterThan(0)

    const created = await createProperty(SAMPLE_INPUT, null)
    expect(created.id).toBeTruthy()
    expect(created.code).toBe('KL-999')

    const afterCreate = await listProperties(null)
    expect(afterCreate[0].code).toBe('KL-999')

    const updated = await updateProperty(
      created.id,
      { ...SAMPLE_INPUT, title: 'Casa Editada', price: 990000 },
      null,
    )
    expect(updated.title).toBe('Casa Editada')
    expect(updated.price).toBe(990000)

    await deleteProperty(created.id, null)
    const afterDelete = await listProperties(null)
    expect(afterDelete.find((p) => p.id === created.id)).toBeUndefined()
  })

  it('rejects duplicate property code in fallback mode', async () => {
    await expect(
      createProperty({ ...SAMPLE_INPUT, code: 'kl-101' }, null),
    ).rejects.toThrow('Já existe um imóvel cadastrado com este código.')
  })

  it('maps Postgres 23505 unique error from Supabase client into friendly message', async () => {
    const fakeClient = {
      from: vi.fn().mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: '23505', message: 'duplicate key value' },
            }),
          }),
        }),
      }),
    }

    await expect(
      createProperty(SAMPLE_INPUT, fakeClient as never),
    ).rejects.toThrow('Já existe um imóvel cadastrado com este código.')
  })
})
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run src/services/propertyRepository.test.ts`
Expected: FAIL (módulo `./propertyRepository` não encontrado).

- [ ] **Step 3: Implementar `src/lib/supabase.ts` e `src/services/propertyRepository.ts`**

`src/lib/supabase.ts`:
- Lê `import.meta.env.VITE_SUPABASE_URL` e `import.meta.env.VITE_SUPABASE_ANON_KEY`.
- Exporta `isSupabaseConfigured()` e `getSupabaseClient()` com singleton em memória.

`src/services/propertyRepository.ts`:
- Define `PropertyRow` e `SupabaseLike` (interface mínima para `from('properties')` facilitando testes sem mock global).
- Implementa `mapRowToProperty`, `mapPropertyToRow`, `listProperties`, `createProperty`, `updateProperty`, `deleteProperty`, `resetFallbackProperties`.
- Converte strings numéricas vindas de `numeric` no Postgres com `Number(...)`.
- Traduz erro `code === '23505'` para `"Já existe um imóvel cadastrado com este código."`.

- [ ] **Step 4: Rodar testes e verificar que passam**

Run: `npx vitest run src/services/propertyRepository.test.ts`
Expected: PASS (todos os testes verdes).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/supabase.ts src/services/propertyRepository.ts src/services/propertyRepository.test.ts
git commit -m "feat: add Supabase client and property repository with fallback"
```

---

### Task 3: Autenticação Admin e Tela de Login (TDD)

**Files:**
- Create: `src/utils/adminAuth.ts`
- Test: `src/utils/adminAuth.test.ts`
- Create: `src/components/admin/AdminLogin.tsx`

**Interfaces:**
- Produces em `src/utils/adminAuth.ts`:
  - `ADMIN_SESSION_KEY = 'kelwim_admin_authenticated'`
  - `validateAdminCredentials(username: string, password: string): boolean`
  - `isAdminAuthenticated(): boolean`
  - `loginAdmin(username: string, password: string): boolean`
  - `logoutAdmin(): void`
- Produces em `src/components/admin/AdminLogin.tsx`:
  - `AdminLogin({ onSuccess, onNavigateHome }: { onSuccess: () => void; onNavigateHome: () => void })`

- [ ] **Step 1: Escrever testes que falham em `src/utils/adminAuth.test.ts`**

```typescript
import { beforeEach, describe, expect, it } from 'vitest'
import {
  ADMIN_SESSION_KEY,
  isAdminAuthenticated,
  loginAdmin,
  logoutAdmin,
  validateAdminCredentials,
} from './adminAuth'

describe('adminAuth', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })

  it('validates default admin/admin credentials', () => {
    expect(validateAdminCredentials('admin', 'admin')).toBe(true)
    expect(validateAdminCredentials(' admin ', 'admin')).toBe(true)
    expect(validateAdminCredentials('admin', 'wrong')).toBe(false)
    expect(validateAdminCredentials('user', 'admin')).toBe(false)
  })

  it('persists session in sessionStorage on login and clears on logout', () => {
    expect(isAdminAuthenticated()).toBe(false)
    expect(loginAdmin('admin', 'wrong')).toBe(false)
    expect(isAdminAuthenticated()).toBe(false)

    expect(loginAdmin('admin', 'admin')).toBe(true)
    expect(window.sessionStorage.getItem(ADMIN_SESSION_KEY)).toBe('true')
    expect(isAdminAuthenticated()).toBe(true)

    logoutAdmin()
    expect(isAdminAuthenticated()).toBe(false)
  })
})
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run src/utils/adminAuth.test.ts`
Expected: FAIL (módulo `./adminAuth` não encontrado).

- [ ] **Step 3: Implementar `src/utils/adminAuth.ts` e `src/components/admin/AdminLogin.tsx`**

- `adminAuth.ts`: usa `import.meta.env.VITE_ADMIN_USER || 'admin'` e `import.meta.env.VITE_ADMIN_PASS || 'admin'`, leitura/escrita em `window.sessionStorage`.
- `AdminLogin.tsx`: formulário limpo centralizado (`Painel Administrativo`, `Kelwim Longo Imóveis`), inputs `Usuário` (`autoComplete="username"`) e `Senha` (`type="password"`, `autoComplete="current-password"`), mensagem inline `"Usuário ou senha inválidos."`, botão `Entrar`, link `Voltar para o site`.

- [ ] **Step 4: Rodar testes e verificar que passam**

Run: `npx vitest run src/utils/adminAuth.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/utils/adminAuth.ts src/utils/adminAuth.test.ts src/components/admin/AdminLogin.tsx
git commit -m "feat: add admin authentication helper and login form"
```

---

### Task 4: Modal de Formulário do Imóvel com Gerenciador de URLs de Fotos (TDD)

**Files:**
- Create: `src/components/admin/PropertyFormModal.tsx`
- Test: `src/components/admin/PropertyFormModal.test.tsx`

**Interfaces:**
- Consumes: `Property`, `PropertyPurpose`, `PropertyType` (`src/types/property.ts`), `PropertyInput` (`src/services/propertyRepository.ts`)
- Produces:
  - `PropertyFormModal({ property, onClose, onSubmit }: { property: Property | null; onClose: () => void; onSubmit: (input: PropertyInput) => Promise<void> })`

- [ ] **Step 1: Escrever testes que falham em `src/components/admin/PropertyFormModal.test.tsx`**

Testar:
1. Renderiza título `Novo imóvel` quando `property === null` e valida campos obrigatórios (`Código`, `Título`, `Bairro`, `Cidade`, `Área`, `Preço`) exibindo mensagem de erro sem chamar `onSubmit`.
2. Permite adicionar URL de foto na lista, reordenar/remover e enviar os dados completos chamando `onSubmit` com o `PropertyInput` correto (incluindo `images: [...]` na ordem definida).
3. Renderiza título `Editar imóvel KL-101` com campos preenchidos quando recebe `property` existente.
4. Exibe mensagem de erro vinda de rejeição de `onSubmit` (ex.: código duplicado).

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run src/components/admin/PropertyFormModal.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implementar `src/components/admin/PropertyFormModal.tsx`**

- Modal com backdrop escuro, cabeçalho fixo, corpo rolável e rodapé com botões `Cancelar` e `Salvar imóvel` / `Salvando...`.
- Campos organizados conforme os 5 grupos da spec:
  - Identificação & Negócio (`code`, `title`, `headline`, `type`, `purpose`, `price`, `iptu`, `furnishedStatus`)
  - Localização (`neighborhood`, `city`, `state`)
  - Medidas & Cômodos (`areaM2`, `builtAreaM2`, `landAreaM2`, `bedrooms`, `suites`, `bathrooms`, `parkingSpaces`)
  - Descrição (`description`)
  - Fotos por URL (input URL + botão `Adicionar foto`, lista com miniatura, URL, botões `Subir`, `Descer` e `Remover`)
- Validação síncrona antes de chamar `onSubmit` e captura de erro da Promise para exibir alerta inline.

- [ ] **Step 4: Rodar testes e verificar que passam**

Run: `npx vitest run src/components/admin/PropertyFormModal.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/admin/PropertyFormModal.tsx src/components/admin/PropertyFormModal.test.tsx
git commit -m "feat: add property create/edit modal with URL image manager"
```

---

### Task 5: Painel Admin (`AdminDashboard` + `AdminPage`) (TDD)

**Files:**
- Create: `src/components/admin/AdminDashboard.tsx`
- Create: `src/components/admin/AdminPage.tsx`
- Test: `src/components/admin/AdminPage.test.tsx`

**Interfaces:**
- Consumes: `isAdminAuthenticated`, `logoutAdmin` (`src/utils/adminAuth.ts`), `listProperties`, `createProperty`, `updateProperty`, `deleteProperty` (`src/services/propertyRepository.ts`), `isSupabaseConfigured` (`src/lib/supabase.ts`), `formatPrice` (`src/utils/formatters.ts`), `AdminLogin`, `PropertyFormModal`.
- Produces:
  - `AdminPage({ onNavigateHome, onPropertiesUpdated }: { onNavigateHome: () => void; onPropertiesUpdated?: (properties: Property[]) => void })`

- [ ] **Step 1: Escrever testes de integração do fluxo admin em `src/components/admin/AdminPage.test.tsx`**

Testar (usando `resetFallbackProperties()` e `sessionStorage.clear()` no `beforeEach`):
1. Exibe tela de login por padrão; rejeita credenciais inválidas com `"Usuário ou senha inválidos."` e libera o painel com `admin` / `admin`.
2. Após login, lista imóveis (`KL-101`, etc.), indica `Modo local (sem .env)`, e filtra pela barra de busca (`Itapema` mostra `KL-107` e oculta `KL-101`).
3. Permite criar um novo imóvel (`KL-900`) pelo modal `+ Novo imóvel` e atualiza a listagem + dispara `onPropertiesUpdated`.
4. Permite editar um imóvel existente e ver o título/preço atualizado na listagem.
5. Ao clicar em `Excluir`, exige confirmação antes de remover; ao confirmar, remove o imóvel da lista.
6. Botão `Sair` encerra a sessão e volta para `AdminLogin`; botão `Ver site` chama `onNavigateHome`.

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run src/components/admin/AdminPage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implementar `src/components/admin/AdminDashboard.tsx` e `src/components/admin/AdminPage.tsx`**

- `AdminPage.tsx`: controla estado `authenticated` via `isAdminAuthenticated()`, renderiza `AdminLogin` ou `AdminDashboard`.
- `AdminDashboard.tsx`:
  - Carrega imóveis via `listProperties()` ao montar (com loading e erro).
  - Cabeçalho com `Painel Admin`, badge `Supabase conectado` / `Modo local (sem .env)`, `Ver site` e `Sair`.
  - Toolbar com input de busca (`Buscar por código, título, bairro ou cidade...`), contador (`X imóveis`) e `+ Novo imóvel`.
  - Tabela/lista responsiva com miniatura (fallback visual se sem imagem), código, título, tipo/finalidade, bairro/cidade/UF, `formatPrice(p.price)`, botões `Editar` e `Excluir`.
  - Diálogo/barra de confirmação para exclusão (`Confirmar exclusão do imóvel ...?` + `Cancelar` / `Excluir definitivamente`).
  - Banner de feedback para sucesso/erro de operações.
  - Sempre que a lista mudar (`create`, `update`, `delete`), notifica `onPropertiesUpdated?.(nextList)`.

- [ ] **Step 4: Rodar testes e verificar que passam**

Run: `npx vitest run src/components/admin/AdminPage.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/components/admin/AdminDashboard.tsx src/components/admin/AdminPage.tsx src/components/admin/AdminPage.test.tsx
git commit -m "feat: add isolated admin dashboard with full property CRUD"
```

---

### Task 6: Integração de Rota `/admin` e Fonte de Dados em `src/App.tsx` (TDD)

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`

**Interfaces:**
- Consumes: `AdminPage` (`src/components/admin/AdminPage.tsx`), `listProperties` (`src/services/propertyRepository.ts`), `isSupabaseConfigured` (`src/lib/supabase.ts`), `MOCK_PROPERTIES` (`src/data/properties.ts`).

- [ ] **Step 1: Atualizar `src/App.test.tsx` adicionando testes da rota `/admin`**

Manter os 3 testes existentes intactos e adicionar:
- Renderizar `/admin` (`window.history.pushState({}, '', '/admin')`) exibe a tela de login (`Entrar`), e **não** renderiza `Encontre seu imóvel` nem `@kelwim_longo` (header/footer públicos isolados).
- Após fazer login como `admin`/`admin`, criar imóvel no `/admin` e clicar em `Ver site`, a home `/` passa a exibir o imóvel recém-criado.

- [ ] **Step 2: Rodar `npx vitest run src/App.test.tsx` e confirmar falha dos novos casos**

Run: `npx vitest run src/App.test.tsx`
Expected: FAIL nos novos testes de `/admin` (enquanto os antigos ainda passam).

- [ ] **Step 3: Atualizar `src/App.tsx`**

- Substituir `getPropertyCodeFromPath` por `parseRoute(pathname: string)`:
  - `/admin` ou `/admin/...` -> `{ view: 'admin' }`
  - `/imovel/:code` -> `{ view: 'property', code }`
  - restante -> `{ view: 'home' }`
- Gerenciar estado `properties`:
  - Inicializa com `isSupabaseConfigured() ? [] : MOCK_PROPERTIES`.
  - Se `isSupabaseConfigured()` (ou em `useEffect` quando configurado), carrega `listProperties()` com estado `isLoading` e `loadError` exibidos na área pública caso aplicável.
- Quando `route.view === 'admin'`, retornar `<AdminPage onNavigateHome={navigateToHome} onPropertiesUpdated={setProperties} />` diretamente, sem `Header`, `HeroSearch` ou `Footer`.
- Quando `route.view === 'home'` ou `'property'`, usar `properties` no lugar do `MOCK_PROPERTIES` estático.

- [ ] **Step 4: Rodar testes e verificar que passam**

Run: `npx vitest run src/App.test.tsx`
Expected: PASS (todos os testes de `App.test.tsx` verdes).

- [ ] **Step 5: Commit**

```powershell
git add src/App.tsx src/App.test.tsx
git commit -m "feat: wire /admin isolated route and dynamic property catalog"
```

---

### Task 7: Verificação Final Completa (Testes, Lint, Build)

**Files:**
- Verify only (no code edits expected unless lint/build finds an issue)

- [ ] **Step 1: Rodar toda a suíte de testes**

Run: `npx vitest run`
Expected: Todos os arquivos de teste passando com 0 falhas.

- [ ] **Step 2: Rodar o linter**

Run: `npm run lint`
Expected: 0 erros e 0 warnings.

- [ ] **Step 3: Rodar typecheck e build de produção**

Run: `npm run build`
Expected: `tsc -b && vite build` finaliza com exit code 0 gerando `dist/`.
