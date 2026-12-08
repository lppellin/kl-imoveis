# Migração para SQLite / Cloudflare D1 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrar a persistência de imóveis do Supabase PostgreSQL para SQLite no Cloudflare D1 (SQL puro + migrations Wrangler), expondo o CRUD autenticado no Cloudflare Worker existente (`workers/r2-upload/`) e removendo completamente o Supabase do frontend.

**Architecture:** O Cloudflare Worker `workers/r2-upload` passa a concentrar Auth (`POST /auth/login`), R2 (`POST/DELETE /images`) e CRUD de imóveis no D1 (`/properties`, `/admin/properties`, `/properties/:id`). O endpoint público `GET /properties` retorna apenas imóveis visíveis (`is_hidden = 0`) com cache na borda (Cache API) invalidado em qualquer mutação; rotas administrativas exigem token `Bearer` HMAC-SHA256. O frontend troca `@supabase/supabase-js` por `fetch` em `src/services/propertyRepository.ts`, mantendo fallback em `localStorage` quando nenhuma URL de API estiver configurada.

**Tech Stack:** Cloudflare D1 (SQLite), Cloudflare Workers (Wrangler v4), React 19, TypeScript, Vite 8, Vitest.

**Spec:** [2026-12-07-cloudflare-d1-migration-design.md](../specs/2026-12-07-cloudflare-d1-migration-design.md)

## Global Constraints

- Zero ORM e zero dependências de runtime novas no Worker (`workers/r2-upload/package.json`).
- Autenticação admin mantida via token HMAC-SHA256 (`Authorization: Bearer`), compatível com Cloudflare Pages + Worker em domínios distintos.
- Compatibilidade retroativa de ambiente: `VITE_API_URL` tem prioridade, com fallback automático para `VITE_UPLOAD_WORKER_URL`.
- Nenhuma query SQL usa operador `LIKE`.
- Modo fallback local (`localStorage`) preservado quando nenhuma URL de API estiver configurada.
- Todos os testes (frontend + worker), `npm run lint` e `npm run build` devem passar sem erros.

---

## Mapa de Arquivos

- **Criar:**
  - `workers/r2-upload/migrations/0001_create_properties.sql` — schema SQLite da tabela `properties` + índices.
  - `workers/r2-upload/migrations/0002_seed_properties.sql` — seed idempotente dos 10 imóveis iniciais (`KL-101` a `KL-110`).
  - `workers/r2-upload/src/properties.ts` — tipagem `D1DatabaseLike`, validação de payload, mapeamento SQLite ↔ `Property`, handlers CRUD e invalidação de cache.
  - `src/lib/api.ts` — leitura da URL base da API (`VITE_API_URL` com fallback para `VITE_UPLOAD_WORKER_URL`) e `isApiConfigured()`.
- **Modificar:**
  - `workers/r2-upload/wrangler.toml` — adicionar binding `[[d1_databases]]` (`DB`) e `migrations_dir`.
  - `workers/r2-upload/src/index.ts` — adicionar `DB: D1DatabaseLike` em `WorkerEnv`, ampliar CORS para `GET, POST, PUT, DELETE, OPTIONS` e rotear `/properties`, `/admin/properties`, `/properties/:id`.
  - `workers/r2-upload/src/index.test.ts` — adicionar testes do CRUD no D1, auth `401`, duplicidade `409`, `404`, validação `400`, filtro `is_hidden` e headers de cache/CORS.
  - `workers/r2-upload/README.md` — documentar criação do D1, aplicação das migrations (local e remoto) e `VITE_API_URL`.
  - `src/utils/adminAuth.ts` — delegar `getUploadWorkerUrl()` para `getApiBaseUrl()` de `src/lib/api.ts`.
  - `src/services/propertyRepository.ts` — trocar Supabase por chamadas `fetch` na API do Worker + `listAdminProperties()` + tratamento de `401`/`409`.
  - `src/services/propertyRepository.test.ts` — atualizar testes para o repositório HTTP + fallback local.
  - `src/App.tsx` — trocar `isSupabaseConfigured()` por `isApiConfigured()`.
  - `src/components/admin/AdminDashboard.tsx` — usar `isApiConfigured()`, `listAdminProperties()`, tratar `AdminSessionExpiredError` e atualizar badge/banner.
  - `src/test/setup.ts` — trocar stubs de `VITE_SUPABASE_*` por `VITE_API_URL` e `VITE_UPLOAD_WORKER_URL`.
  - `.env.example` — remover `VITE_SUPABASE_*`, documentar `VITE_API_URL`.
  - `package.json` / `package-lock.json` — remover `@supabase/supabase-js`.
- **Remover:**
  - `src/lib/supabase.ts`
  - `supabase/schema.sql`

---

### Task 1: Criar migrations SQLite do Cloudflare D1 e configurar binding no `wrangler.toml`

**Files:**
- Create: `workers/r2-upload/migrations/0001_create_properties.sql`
- Create: `workers/r2-upload/migrations/0002_seed_properties.sql`
- Modify: `workers/r2-upload/wrangler.toml`

**Interfaces:**
- Produces: Schema SQLite da tabela `properties` com índices `idx_properties_hidden_created` e `idx_properties_filters`, seed idempotente por `code`, e binding `DB` no `wrangler.toml`.

- [ ] **Step 1: Criar `workers/r2-upload/migrations/0001_create_properties.sql`**

```sql
-- Kelwim Longo Imóveis — Schema SQLite (Cloudflare D1)
-- Aplicado via: npx wrangler d1 migrations apply kelwim-imoveis-db --local (ou --remote)

CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  headline TEXT,
  type TEXT NOT NULL CHECK (type IN ('Casa', 'Apartamento', 'Cobertura', 'Terreno')),
  purpose TEXT NOT NULL CHECK (purpose IN ('Venda', 'Aluguel')),
  neighborhood TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  area_m2 REAL NOT NULL CHECK (area_m2 > 0),
  built_area_m2 REAL,
  land_area_m2 REAL,
  suites INTEGER CHECK (suites IS NULL OR suites >= 0),
  bedrooms INTEGER NOT NULL DEFAULT 0 CHECK (bedrooms >= 0),
  bathrooms INTEGER NOT NULL DEFAULT 0 CHECK (bathrooms >= 0),
  parking_spaces INTEGER NOT NULL DEFAULT 0 CHECK (parking_spaces >= 0),
  furnished_status TEXT,
  iptu REAL,
  price REAL NOT NULL CHECK (price > 0),
  images TEXT NOT NULL DEFAULT '[]',
  description TEXT,
  latitude REAL,
  longitude REAL,
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_properties_hidden_created
  ON properties (is_hidden, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_properties_filters
  ON properties (is_hidden, purpose, type, city, neighborhood, price);
```

- [ ] **Step 2: Criar `workers/r2-upload/migrations/0002_seed_properties.sql`**

```sql
-- Seed inicial (idempotente por code)
INSERT OR IGNORE INTO properties (
  id, code, title, headline, type, purpose, neighborhood, city, state,
  area_m2, built_area_m2, land_area_m2, suites, bedrooms, bathrooms,
  parking_spaces, furnished_status, iptu, price, images, description,
  latitude, longitude, is_hidden
)
VALUES
  (
    '00000000-0000-4000-8000-000000000101',
    'KL-101',
    'Casa para venda',
    'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
    'Casa',
    'Venda',
    'Cruzeiro',
    'Rio dos Cedros',
    'SC',
    250, 250, 450, 1, 2, 2, 2,
    'Mobília parcial', 100, 400000, '[]',
    'Excelente casa disponível para venda com acabamento de alto padrão.' || char(10) || char(10) ||
    'Se você busca uma casa espaçosa e confortável para viver com a sua família em uma das regiões que mais valorizam na cidade, esse imóvel é perfeito para você.' || char(10) || char(10) ||
    'Você estará a poucos minutos de escolas, supermercados, farmácias, hospital e toda infraestrutura que o bairro pode te oferecer.' || char(10) || char(10) ||
    'Casa:' || char(10) ||
    '* 03 dormitórios sendo 01 suíte com Closet;' || char(10) ||
    '* 02 vagas de garagem coberta;' || char(10) ||
    '* Cozinha com móveis sob medida;' || char(10) ||
    '* Sala de estar;' || char(10) ||
    '* Banheiro social;' || char(10) ||
    '* Ampla área de festas;' || char(10) ||
    '* Ampla varanda com banheiro externo;' || char(10) || char(10) ||
    'Imóvel com documentação OK, apto para financiamento bancário, trazendo agilidade e segurança na sua negociação!' || char(10) || char(10) ||
    'Gostou e quer saber mais? Entre em contato.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'KL-102',
    'Apartamento moderno',
    'Apartamento com 3 quartos em Balneário Camboriú, no Centro',
    'Apartamento',
    'Venda',
    'Centro',
    'Balneário Camboriú',
    'SC',
    112, 112, NULL, 1, 3, 2, 2,
    'Mobiliado', 180, 890000, '[]',
    'Apartamento moderno no coração de Balneário Camboriú, a poucas quadras do mar, com sacada integrada e churrasqueira a carvão.' || char(10) || char(10) ||
    '* 03 dormitórios sendo 01 suíte;' || char(10) ||
    '* 02 vagas de garagem;' || char(10) ||
    '* Área de lazer completa no condomínio;' || char(10) || char(10) ||
    'Agende sua visita!',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    'KL-103',
    'Casa em condomínio',
    'Casa em condomínio na Praia Brava, Itajaí',
    'Casa',
    'Venda',
    'Praia Brava',
    'Itajaí',
    'SC',
    210, 210, 360, 1, 3, 3, 2,
    'Sem mobília', 220, 1250000, '[]',
    'Casa em condomínio fechado na Praia Brava com amplo terreno e área gourmet.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000104',
    'KL-104',
    'Apartamento para alugar',
    'Apartamento para locação no bairro Pioneiros',
    'Apartamento',
    'Aluguel',
    'Pioneiros',
    'Balneário Camboriú',
    'SC',
    85, 85, NULL, 1, 2, 2, 1,
    'Mobiliado', 95, 4200, '[]',
    'Apartamento pronto para morar no bairro Pioneiros, próximo à Praia Central e ao comércio local.' || char(10) || char(10) ||
    '* Totalmente mobiliado e equipado;' || char(10) ||
    '* 01 vaga de garagem privativa;' || char(10) ||
    '* Condomínio com salão de festas e academia.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000105',
    'KL-105',
    'Cobertura duplex',
    'Cobertura duplex na Barra Sul, Balneário Camboriú',
    'Cobertura',
    'Venda',
    'Barra Sul',
    'Balneário Camboriú',
    'SC',
    260, 260, NULL, 2, 4, 4, 3,
    'Mobília parcial', 420, 2450000, '[]',
    'Cobertura duplex exclusiva na Barra Sul com terraço privativo e vista panorâmica.' || char(10) || char(10) ||
    '* 04 dormitórios sendo 02 suítes;' || char(10) ||
    '* 03 vagas de garagem;' || char(10) ||
    '* Espaço gourmet privativo com piscina.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000106',
    'KL-106',
    'Casa térrea ampla',
    'Casa térrea ampla no bairro Fazenda, Itajaí',
    'Casa',
    'Venda',
    'Fazenda',
    'Itajaí',
    'SC',
    165, 165, 320, 1, 3, 2, 2,
    'Mobília parcial', 130, 680000, '[]',
    'Casa térrea ampla no bairro Fazenda, próxima ao comércio e vias de acesso.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000107',
    'KL-107',
    'Apartamento mobiliado',
    'Apartamento mobiliado em Meia Praia, Itapema',
    'Apartamento',
    'Aluguel',
    'Meia Praia',
    'Itapema',
    'SC',
    98, 98, NULL, 1, 2, 2, 1,
    'Mobiliado', 110, 3800, '[]',
    'Apartamento amplo e mobiliado para locação anual em Meia Praia.' || char(10) || char(10) ||
    '* Excelente localização;' || char(10) ||
    '* Sacada com churrasqueira;' || char(10) ||
    '* 01 vaga de garagem.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000108',
    'KL-108',
    'Casa para venda',
    'Casa com 3 quartos no bairro Ariribá, Balneário Camboriú',
    'Casa',
    'Venda',
    'Ariribá',
    'Balneário Camboriú',
    'SC',
    180, 180, 340, 1, 3, 2, 2,
    'Mobília parcial', 150, 920000, '[]',
    'Casa espaçosa no bairro Ariribá com excelente padrão construtivo.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000109',
    'KL-109',
    'Terreno residencial',
    'Terreno residencial plano na Vila Real, Balneário Camboriú',
    'Terreno',
    'Venda',
    'Vila Real',
    'Balneário Camboriú',
    'SC',
    360, NULL, 360, NULL, 0, 0, 0,
    NULL, 80, 540000, '[]',
    'Terreno plano e murado pronto para construir na Vila Real.' || char(10) || char(10) ||
    '* 360 m² de área total;' || char(10) ||
    '* Documentação em dia, escritura pública.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000110',
    'KL-110',
    'Casa para alugar',
    'Casa para locação no bairro Ressacada, Itajaí',
    'Casa',
    'Aluguel',
    'Ressacada',
    'Itajaí',
    'SC',
    140, 140, 280, 1, 2, 2, 2,
    'Sem mobília', 90, 3500, '[]',
    'Casa bem localizada no bairro Ressacada, ideal para família.',
    NULL, NULL, 0
  );
```

- [ ] **Step 3: Atualizar `workers/r2-upload/wrangler.toml` com o binding D1**

```toml
name = "kelwim-imoveis-r2-upload"
main = "src/index.ts"
compatibility_date = "2026-11-01"

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "kelwim-imoveis-media"

[[d1_databases]]
binding = "DB"
database_name = "kelwim-imoveis-db"
database_id = "00000000-0000-0000-0000-000000000000"
migrations_dir = "migrations"

[vars]
PUBLIC_BASE_URL = "https://pub-4d817e1df8a94f4caa20deb01855daae.r2.dev"
ALLOWED_ORIGINS = "http://localhost:5173"
```

- [ ] **Step 4: Validar as migrations localmente com Wrangler D1**

Run: `Push-Location workers/r2-upload; npx wrangler d1 migrations apply kelwim-imoveis-db --local; Pop-Location`
Expected: `0001_create_properties.sql` e `0002_seed_properties.sql` aplicadas sem erro; rodar novamente confirma idempotência (`No migrations to apply!`).

- [ ] **Step 5: Commit**

```powershell
git add workers/r2-upload/migrations/0001_create_properties.sql workers/r2-upload/migrations/0002_seed_properties.sql workers/r2-upload/wrangler.toml
git commit -m "feat(d1): add SQLite migrations, indexes, seed, and D1 binding"
```

---

### Task 2: Implementar endpoints CRUD de imóveis no Cloudflare Worker com D1 e cache na borda

**Files:**
- Create: `workers/r2-upload/src/properties.ts`
- Modify: `workers/r2-upload/src/index.ts`
- Test: `workers/r2-upload/src/index.test.ts`

**Interfaces:**
- Produces:
  - `D1DatabaseLike` (interface mínima compatível com `D1Database` do Workers)
  - `WorkerEnv.DB: D1DatabaseLike`
  - Rotas no Worker: `GET /properties`, `GET /admin/properties`, `POST /properties`, `PUT /properties/:id`, `DELETE /properties/:id`
  - CORS permitindo `GET, POST, PUT, DELETE, OPTIONS`

- [ ] **Step 1: Escrever os testes que falham em `workers/r2-upload/src/index.test.ts`**

Adicionar um `createMockD1()` em memória que simula `prepare(sql).bind(...args).all() / first() / run()` para as queries da tabela `properties` (incluindo checagem de `UNIQUE` em `code` lançando `Error('UNIQUE constraint failed: properties.code')` e `meta.changes` em `UPDATE`/`DELETE`), atualizar `createMockEnv` para incluir `DB`, e adicionar os testes:
1. `GET /properties` retorna apenas imóveis com `is_hidden = 0` ordenados por `created_at DESC` e inclui `Cache-Control: public, max-age=60, s-maxage=300`.
2. `GET /admin/properties` exige `Bearer` (`401` sem token), retorna imóveis visíveis e ocultos e inclui `Cache-Control: no-store`.
3. `POST /properties` exige `Bearer`, rejeita payload inválido (`400`), cria imóvel com UUID gerado e retorna `201`, rejeita `code` duplicado (`409` com `'Já existe um imóvel cadastrado com este código.'`).
4. `PUT /properties/:id` exige `Bearer`, atualiza campos e `updated_at` (`200`), retorna `404` para ID inexistente e `409` para `code` duplicado.
5. `DELETE /properties/:id` exige `Bearer`, remove o registro (`200` `{ deleted: true }`) e retorna `404` para ID inexistente.
6. Preflight `OPTIONS` inclui `GET, POST, PUT, DELETE, OPTIONS` em `Access-Control-Allow-Methods`.

- [ ] **Step 2: Rodar os testes do Worker para confirmar falha (RED)**

Run: `npx vitest run workers/r2-upload/src/index.test.ts`
Expected: FAIL porque as rotas `/properties` e o binding `DB` ainda não existem.

- [ ] **Step 3: Criar `workers/r2-upload/src/properties.ts`**

Implementar:
- Tipos `D1PreparedStatementLike`, `D1DatabaseLike`, `PropertyRow`, `PropertyPayload`, `PropertyResponse`.
- `validatePropertyPayload(raw: unknown): { ok: true; data: PropertyPayload } | { ok: false; error: string }`:
  - Valida strings obrigatórias (`code`, `title`, `neighborhood`, `city`, `state`), enums `type` (`'Casa' | 'Apartamento' | 'Cobertura' | 'Terreno'`) e `purpose` (`'Venda' | 'Aluguel'`), `areaM2 > 0`, `price > 0`, inteiros `>= 0` (`bedrooms`, `bathrooms`, `parkingSpaces`, `suites` opcional), numéricos opcionais (`builtAreaM2`, `landAreaM2`, `iptu`, `latitude`, `longitude`), `images` (`string[]`), `isHidden` (`boolean`).
- `mapRowToProperty(row: PropertyRow): PropertyResponse`:
  - Faz `JSON.parse(row.images)` com fallback seguro para `[]`.
  - Converte `is_hidden` (`0 | 1`) para `boolean`.
  - Converte opcionais `null` para `undefined` (omitidos no JSON).
- Helpers de cache na borda:
  - `getPublicPropertiesCacheKey(requestUrl: URL): Request` → `new Request(\`${requestUrl.origin}/properties\`, { method: 'GET' })`
  - `purgePublicPropertiesCache(requestUrl: URL): Promise<void>` → `if (typeof caches !== 'undefined' && caches.default) await caches.default.delete(cacheKey)`
- Handlers:
  - `handleListPublicProperties(request, env, corsHeaders)`: tenta `caches.default.match`, em miss consulta `SELECT * FROM properties WHERE is_hidden = 0 ORDER BY created_at DESC`, grava no cache sem headers CORS específicos e retorna com `corsHeaders` + `Cache-Control: public, max-age=60, s-maxage=300`.
  - `handleListAdminProperties(env, corsHeaders)`: `SELECT * FROM properties ORDER BY created_at DESC`, retorna com `Cache-Control: no-store`.
  - `handleCreateProperty(request, env, corsHeaders)`: valida payload, gera `id = crypto.randomUUID()` e `now = new Date().toISOString()`, executa `INSERT INTO properties (...) VALUES (...)`, trata erro `UNIQUE constraint failed` → `409`, invalida cache e retorna `201`.
  - `handleUpdateProperty(id, request, env, corsHeaders)`: valida payload, executa `UPDATE properties SET ... updated_at = ? WHERE id = ?`, verifica `result.meta.changes === 0` → `404`, trata `UNIQUE constraint failed` → `409`, lê registro atualizado (`SELECT * FROM properties WHERE id = ?`), invalida cache e retorna `200`.
  - `handleDeleteProperty(id, request, env, corsHeaders)`: executa `DELETE FROM properties WHERE id = ?`, verifica `result.meta.changes === 0` → `404`, invalida cache e retorna `200` `{ deleted: true }`.

- [ ] **Step 4: Integrar rotas em `workers/r2-upload/src/index.ts`**

- Adicionar `DB: D1DatabaseLike` em `WorkerEnv`.
- Atualizar `Access-Control-Allow-Methods` em `buildCorsHeaders` para `'GET, POST, PUT, DELETE, OPTIONS'`.
- Adicionar roteamento:
  - `GET /properties` → `handleListPublicProperties`
  - `GET /admin/properties` → exige `isAuthorized` → `handleListAdminProperties`
  - `POST /properties` → exige `isAuthorized` → `handleCreateProperty`
  - `PUT /properties/:id` → exige `isAuthorized` → `handleUpdateProperty`
  - `DELETE /properties/:id` → exige `isAuthorized` → `handleDeleteProperty`

- [ ] **Step 5: Rodar os testes do Worker para confirmar sucesso (GREEN)**

Run: `npx vitest run workers/r2-upload/src/index.test.ts`
Expected: PASS (todos os testes antigos de auth/R2 + novos testes de D1 CRUD).

- [ ] **Step 6: Commit**

```powershell
git add workers/r2-upload/src/properties.ts workers/r2-upload/src/index.ts workers/r2-upload/src/index.test.ts
git commit -m "feat(worker): add D1 properties CRUD routes with auth and edge caching"
```

---

### Task 3: Criar `src/lib/api.ts` e unificar leitura da URL da API em `src/utils/adminAuth.ts`

**Files:**
- Create: `src/lib/api.ts`
- Modify: `src/utils/adminAuth.ts`
- Test: `src/utils/adminAuth.test.ts`

**Interfaces:**
- Produces:
  - `getApiBaseUrl(): string`
  - `isApiConfigured(): boolean`
  - `getUploadWorkerUrl(): string` (mantido em `adminAuth.ts`, delegando para `getApiBaseUrl()`)

- [ ] **Step 1: Adicionar teste em `src/utils/adminAuth.test.ts` verificando prioridade `VITE_API_URL` e fallback `VITE_UPLOAD_WORKER_URL`**

Testar que:
- Quando `VITE_API_URL` está definido (com ou sem `/` final), `getApiBaseUrl()` e `getUploadWorkerUrl()` retornam a URL normalizada sem barra final.
- Quando `VITE_API_URL` está vazio e `VITE_UPLOAD_WORKER_URL` está definido, ambos retornam `VITE_UPLOAD_WORKER_URL` normalizado.
- Quando ambos estão vazios, `isApiConfigured()` retorna `false`.

- [ ] **Step 2: Rodar o teste para verificar falha (RED)**

Run: `npx vitest run src/utils/adminAuth.test.ts`
Expected: FAIL (`src/lib/api.ts` ainda não existe).

- [ ] **Step 3: Criar `src/lib/api.ts` e atualizar `src/utils/adminAuth.ts`**

`src/lib/api.ts`:
```ts
export function getApiBaseUrl(): string {
  const apiUrl = (import.meta.env.VITE_API_URL ?? '').trim()
  const legacyWorkerUrl = (import.meta.env.VITE_UPLOAD_WORKER_URL ?? '').trim()
  return (apiUrl || legacyWorkerUrl).replace(/\/+$/, '')
}

export function isApiConfigured(): boolean {
  return getApiBaseUrl().length > 0
}
```

Em `src/utils/adminAuth.ts`, substituir `getUploadWorkerUrl`:
```ts
import { getApiBaseUrl } from '../lib/api'

export function getUploadWorkerUrl(): string {
  return getApiBaseUrl()
}
```

- [ ] **Step 4: Rodar os testes para verificar sucesso (GREEN)**

Run: `npx vitest run src/utils/adminAuth.test.ts src/services/imageUploadService.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/lib/api.ts src/utils/adminAuth.ts src/utils/adminAuth.test.ts
git commit -m "feat(api): add unified API base URL helper with VITE_API_URL support"
```

---

### Task 4: Migrar `src/services/propertyRepository.ts` do Supabase para a API do Worker (D1)

**Files:**
- Modify: `src/services/propertyRepository.ts`
- Modify: `src/services/propertyRepository.test.ts`

**Interfaces:**
- Consumes: `getApiBaseUrl` (`src/lib/api.ts`), `getAdminToken`, `logoutAdmin` (`src/utils/adminAuth.ts`), `AdminSessionExpiredError` (`src/services/imageUploadService.ts`).
- Produces:
  - `listProperties(apiBaseUrl?: string): Promise<Property[]>`
  - `listAdminProperties(apiBaseUrl?: string): Promise<Property[]>`
  - `createProperty(input: PropertyInput, apiBaseUrl?: string): Promise<Property>`
  - `updateProperty(id: string, input: PropertyInput, apiBaseUrl?: string): Promise<Property>`
  - `deleteProperty(id: string, apiBaseUrl?: string): Promise<void>`
  - `FALLBACK_STORAGE_KEY`, `resetFallbackProperties`, `getFallbackPropertiesSnapshot`

- [ ] **Step 1: Atualizar `src/services/propertyRepository.test.ts` para o novo contrato HTTP + fallback local**

Cobrir:
1. CRUD completo em modo fallback (`apiBaseUrl = ''`) + persistência em `localStorage` + rejeição de código duplicado.
2. `listProperties('https://api.test')` chama `GET https://api.test/properties` e retorna a lista.
3. `listAdminProperties('https://api.test')` envia `Authorization: Bearer <token>` em `GET https://api.test/admin/properties`; se `401` ou sem token, desloga e lança `AdminSessionExpiredError`.
4. `createProperty` envia `POST /properties` com `Bearer` e JSON normalizado; mapeia `409` para `'Já existe um imóvel cadastrado com este código.'` e `401` para `AdminSessionExpiredError`.
5. `updateProperty` envia `PUT /properties/:id` com `Bearer` e JSON normalizado; trata `404` e `401`.
6. `deleteProperty` envia `DELETE /properties/:id` com `Bearer`; trata `404` e `401`.

- [ ] **Step 2: Rodar os testes para confirmar falha (RED)**

Run: `npx vitest run src/services/propertyRepository.test.ts`
Expected: FAIL (`listAdminProperties` não existe e assinatura ainda usa `SupabaseClient`).

- [ ] **Step 3: Reescrever `src/services/propertyRepository.ts` sem Supabase**

- Remover imports de `@supabase/supabase-js` e `../lib/supabase`.
- Manter toda a lógica de fallback (`readFallbackStore`, `writeFallbackStore`, `normalizeInput`, `assertUniqueFallbackCode`, `resetFallbackProperties`, `getFallbackPropertiesSnapshot`).
- Implementar helper `requireAdminToken()` (chama `logoutAdmin()` e lança `AdminSessionExpiredError` se ausente) e `parseApiError(response, fallbackMessage)`.
- Implementar `listProperties`, `listAdminProperties`, `createProperty`, `updateProperty`, `deleteProperty` usando `fetch` contra `apiBaseUrl` (default `getApiBaseUrl()`).

- [ ] **Step 4: Rodar os testes para confirmar sucesso (GREEN)**

Run: `npx vitest run src/services/propertyRepository.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/services/propertyRepository.ts src/services/propertyRepository.test.ts
git commit -m "feat(repo): migrate propertyRepository from Supabase to Cloudflare D1 API"
```

---

### Task 5: Atualizar `App.tsx`, `AdminDashboard.tsx` e `src/test/setup.ts`

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/admin/AdminDashboard.tsx`
- Modify: `src/test/setup.ts`
- Test: `src/components/admin/AdminPage.test.tsx`, `src/App.test.tsx`

**Interfaces:**
- Consumes: `isApiConfigured` (`src/lib/api.ts`), `listAdminProperties` (`src/services/propertyRepository.ts`), `AdminSessionExpiredError` (`src/services/imageUploadService.ts`).

- [ ] **Step 1: Atualizar `src/test/setup.ts`**

Substituir stubs de Supabase por:
```ts
vi.stubEnv('VITE_API_URL', '')
vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')
```

- [ ] **Step 2: Atualizar `src/App.tsx`**

- Trocar `import { isSupabaseConfigured } from './lib/supabase'` por `import { isApiConfigured } from './lib/api'`.
- Substituir todas as chamadas `isSupabaseConfigured()` por `isApiConfigured()`.

- [ ] **Step 3: Atualizar `src/components/admin/AdminDashboard.tsx`**

- Trocar `import { isSupabaseConfigured } from '../../lib/supabase'` por `import { isApiConfigured } from '../../lib/api'`.
- Importar `AdminSessionExpiredError` de `../../services/imageUploadService` e `listAdminProperties` de `../../services/propertyRepository`.
- Substituir `const supabaseActive = isSupabaseConfigured()` por `const apiActive = isApiConfigured()`.
- Carregar imóveis com `await listAdminProperties()`.
- Nos `catch` de carregamento, `handleSaveProperty`, `handleToggleVisibility` e `handleConfirmDelete`: se `err instanceof AdminSessionExpiredError`, chamar `onLogout()`.
- Atualizar o badge no header:
  - `apiActive ? 'Cloudflare D1 conectado' : 'Modo local (sem API)'`
- Atualizar o banner de aviso quando `!apiActive`:
  - `Configure VITE_API_URL no .env para persistir os dados no Cloudflare D1.`

- [ ] **Step 4: Rodar testes do App e Admin**

Run: `npx vitest run src/App.test.tsx src/components/admin/AdminPage.test.tsx src/components/admin/PropertyFormModal.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/App.tsx src/components/admin/AdminDashboard.tsx src/test/setup.ts
git commit -m "feat(ui): switch App and AdminDashboard to Cloudflare D1 API status and admin listing"
```

---

### Task 6: Remover Supabase, atualizar `.env.example`, documentação de deploy e verificação completa

**Files:**
- Delete: `src/lib/supabase.ts`
- Delete: `supabase/schema.sql`
- Modify: `package.json`, `package-lock.json`
- Modify: `.env.example`
- Modify: `workers/r2-upload/README.md`

- [ ] **Step 1: Remover `@supabase/supabase-js` e arquivos obsoletos**

```powershell
npm uninstall @supabase/supabase-js
Remove-Item src/lib/supabase.ts
Remove-Item supabase/schema.sql
Remove-Item supabase
```

- [ ] **Step 2: Atualizar `.env.example`**

```env
VITE_API_URL=
VITE_ADMIN_USER=admin
VITE_ADMIN_PASS=admin
```

- [ ] **Step 3: Atualizar `workers/r2-upload/README.md` com o guia completo D1 + R2 + Secrets + Deploy**

Documentar:
1. Criar o bucket R2 (`npx wrangler r2 bucket create kelwim-imoveis-media`).
2. Criar o banco D1 (`npx wrangler d1 create kelwim-imoveis-db`), colar o `database_id` em `workers/r2-upload/wrangler.toml`.
3. Aplicar as migrations no local (`npx wrangler d1 migrations apply kelwim-imoveis-db --local`) e em produção (`npx wrangler d1 migrations apply kelwim-imoveis-db --remote`).
4. Configurar secrets (`ADMIN_USER`, `ADMIN_PASS`, `AUTH_SECRET`).
5. Publicar o Worker (`npm run deploy`) e configurar `VITE_API_URL` no `.env` local e no Cloudflare Pages.
6. Nota sobre clonar para um novo cliente: criar novo bucket R2 + novo banco D1 + rodar `wrangler d1 migrations apply ... --remote`.

- [ ] **Step 4: Verificar que não restou nenhuma referência órfã ao Supabase no código**

Run: `Select-String -Path (Get-ChildItem -Path src, workers/r2-upload/src -Recurse -File).FullName -Pattern "supabase" -CaseSensitive:$false`
Expected: Nenhuma ocorrência.

- [ ] **Step 5: Executar verificação completa (testes, lint, build)**

Run: `npx vitest run; npm run lint; npm run build`
Expected: Todos os testes passando (frontend + worker), zero erros de lint e build de produção gerado em `dist/`.

- [ ] **Step 6: Commit**

```powershell
git add -A
git commit -m "chore: remove Supabase dependency and document Cloudflare D1 + R2 setup"
```
