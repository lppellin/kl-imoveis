# Migração de Banco de Dados para SQLite / Cloudflare D1 — Design Spec

**Data:** 2026-12-07  
**Projeto:** Kelwim Longo Imóveis  
**Status:** Aprovado para planejamento

---

## 1. Objetivo e Contexto

Hoje o catálogo de imóveis é persistido no **Supabase PostgreSQL** (`@supabase/supabase-js` + `supabase/schema.sql`), acessado diretamente pelo navegador com policies `anon` abertas para escrita. Paralelamente, o projeto já possui um **Cloudflare Worker** (`workers/r2-upload/`) com autenticação HMAC-SHA256 (`POST /auth/login`) e upload/remoção de imagens no **Cloudflare R2** (`POST/DELETE /images`).

O objetivo desta migração é:

1. Substituir o Supabase PostgreSQL por **SQLite hospedado no Cloudflare D1**, usando **D1 direto com SQL puro** e migrations gerenciadas pelo Wrangler (sem ORM, zero dependências extras no Worker).
2. Evoluir o Worker existente (`workers/r2-upload/`) para atuar como **API unificada** (Auth + R2 + CRUD de imóveis no D1), mantendo o nome do Worker no `wrangler.toml` para preservar URL e secrets já configurados.
3. Fechar a brecha de segurança das policies `anon`: o navegador nunca acessa o D1 diretamente; todas as rotas de escrita e a listagem administrativa completa exigem token `Bearer` (HMAC-SHA256) validado no Worker + validação de payload no servidor.
4. Proteger a cota gratuita do D1 (5M linhas lidas / 100k linhas escritas por dia, com bloqueio rígido até 00h UTC) usando **índices de consulta** e **cache HTTP na borda** no endpoint público `GET /properties`, com invalidação nas mutações do admin.
5. Remover completamente `@supabase/supabase-js`, `src/lib/supabase.ts` e `supabase/schema.sql`, preservando o modo fallback em `localStorage` quando nenhuma URL de API estiver configurada.

---

## 2. Arquitetura Geral

```text
[Browser (Vite SPA / Cloudflare Pages)]
   │
   ├── Visitante (público):
   │     GET /properties
   │        └──> [Cloudflare Worker: workers/r2-upload]
   │               ├── Cache API (borda, TTL 5 min, invalidado em mutações)
   │               └── D1: SELECT * FROM properties WHERE is_hidden = 0 ORDER BY created_at DESC
   │        └──> Filtros estruturados, ordenação e contadores em memória (src/utils/filterProperties.ts)
   │
   └── Painel Admin (/admin):
         ├── POST /auth/login (usuário + senha) → token HMAC-SHA256 (24h, sessionStorage)
         ├── GET /admin/properties (Bearer) → D1: todos os imóveis (visíveis e ocultos, no-store)
         ├── POST /properties (Bearer) → valida payload → INSERT D1 → purge cache → 201
         ├── PUT /properties/:id (Bearer) → valida payload → UPDATE D1 → purge cache → 200
         ├── DELETE /properties/:id (Bearer) → DELETE D1 → purge cache → 200
         └── POST/DELETE /images (Bearer) → Cloudflare R2 (já existente)
```

---

## 3. Banco de Dados SQLite / Cloudflare D1

### 3.1 Migrations gerenciadas pelo Wrangler

Diretório: `workers/r2-upload/migrations/` (aplicadas em local ou remoto com um único comando `npx wrangler d1 migrations apply kelwim-imoveis-db --remote`, facilitando clonar o projeto para novos clientes).

#### `0001_create_properties.sql`

```sql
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

Observações de modelagem:
- `images` armazena JSON array (`'["https://..."]'`), serializado/desserializado no Worker.
- `is_hidden` usa `INTEGER` (`0`/`1`), convertido para `boolean` na resposta JSON da API.
- `latitude` e `longitude` (`REAL`) passam a ser persistidas no banco para renderização do pino no Google Maps (`src/utils/propertyLocation.ts`).
- `updated_at` é atualizado explicitamente no `UPDATE` em ISO-8601 UTC (`new Date().toISOString()`).
- Nenhuma query usa `LIKE` (evitando o limite de 50 bytes do D1). Caso busca textual livre server-side seja necessária no futuro, adotar FTS5.

#### `0002_seed_properties.sql`

Insere os 10 imóveis iniciais (`KL-101` a `KL-110`) com `INSERT OR IGNORE INTO properties (...) VALUES (...)`, preservando idempotência por `code`.

### 3.2 Binding no `wrangler.toml`

```toml
[[d1_databases]]
binding = "DB"
database_name = "kelwim-imoveis-db"
database_id = "<PREENCHER_COM_ID_DO_WRANGLER_D1_CREATE>"
migrations_dir = "migrations"
```

---

## 4. API do Cloudflare Worker (`workers/r2-upload/`)

### 4.1 Organização Modular

Para manter o código coeso e fácil de testar:
- `workers/r2-upload/src/index.ts`: roteamento, CORS (`GET, POST, PUT, DELETE, OPTIONS`), helpers de resposta JSON, autenticação HMAC (`POST /auth/login`, `isAuthorized`) e endpoints `/images` (R2).
- `workers/r2-upload/src/properties.ts`: tipos `D1DatabaseLike`, mapeamento `row <-> Property`, validação de payload no servidor, handlers `GET /properties`, `GET /admin/properties`, `POST /properties`, `PUT /properties/:id`, `DELETE /properties/:id` e invalidação de cache.

### 4.2 Contrato dos Endpoints de Imóveis

Todas as respostas de imóvel usam o formato camelCase do tipo `Property` (`src/types/property.ts`).

| Método e Rota | Auth | Status | Comportamento |
| --- | --- | --- | --- |
| `GET /properties` | Pública | `200` | Lista imóveis com `is_hidden = 0` ordenados por `created_at DESC`. Usa Cloudflare Cache API (chave canônica `https://<host>/properties`, `Cache-Control: public, max-age=60, s-maxage=300`). |
| `GET /admin/properties` | `Bearer` | `200` / `401` | Lista todos os imóveis (incluindo `is_hidden = 1`) ordenados por `created_at DESC`. `Cache-Control: no-store`. |
| `POST /properties` | `Bearer` | `201` / `400` / `401` / `409` | Valida campos obrigatórios e tipos, gera `id = crypto.randomUUID()`, insere no D1, invalida cache público e retorna o `Property` criado. Erro `UNIQUE constraint failed` → `409` `{ error: 'Já existe um imóvel cadastrado com este código.' }`. |
| `PUT /properties/:id` | `Bearer` | `200` / `400` / `401` / `404` / `409` | Valida payload, atualiza o registro + `updated_at`, invalida cache público e retorna o `Property` atualizado. Se nenhuma linha afetada → `404` `{ error: 'Imóvel não encontrado.' }`. |
| `DELETE /properties/:id` | `Bearer` | `200` / `401` / `404` | Remove o registro do D1 (`DELETE FROM properties WHERE id = ?`), invalida cache público e retorna `{ deleted: true }`. Se nenhuma linha afetada → `404`. |

### 4.3 Validação no Servidor

Antes de executar `INSERT`/`UPDATE`, o Worker valida e normaliza:
- `code`, `title`, `neighborhood`, `city`, `state`: strings não vazias (com `.trim()`, `state` em maiúsculas).
- `type`: deve estar em `['Casa', 'Apartamento', 'Cobertura', 'Terreno']`.
- `purpose`: deve estar em `['Venda', 'Aluguel']`.
- `areaM2`, `price`: números finitos `> 0`.
- `bedrooms`, `bathrooms`, `parkingSpaces`: inteiros `>= 0`.
- `suites`: opcional (`undefined`/`null`) ou inteiro `>= 0`.
- `builtAreaM2`, `landAreaM2`, `iptu`, `latitude`, `longitude`: opcionais ou números finitos.
- `images`: array de strings não vazias (trimmed).
- `isHidden`: boolean (default `false`).
- Falhas de validação retornam `400` `{ error: '<mensagem clara em português>' }`.

### 4.4 Estratégia de Cache na Borda

- No `GET /properties`:
  - Verifica `caches.default.match(cacheKey)` (com guard `typeof caches !== 'undefined'` para testes em Node/Vitest).
  - Em cache miss, consulta o D1, grava a resposta base (sem headers CORS específicos de origem) no `caches.default.put(cacheKey, ...)` com `Cache-Control: public, max-age=60, s-maxage=300` e devolve uma cópia com os headers CORS da requisição atual.
- Em `POST /properties`, `PUT /properties/:id` e `DELETE /properties/:id`:
  - Após sucesso no D1, chama `caches.default.delete(cacheKey)` (best-effort) para refletir alterações imediatamente.

---

## 5. Adaptação do Frontend e Remoção do Supabase

### 5.1 Configuração da API (`src/lib/api.ts`)

Substitui `src/lib/supabase.ts`:
- `getApiBaseUrl()`: retorna `(import.meta.env.VITE_API_URL || import.meta.env.VITE_UPLOAD_WORKER_URL || '').trim().replace(/\/+$/, '')`.
- `isApiConfigured()`: retorna `getApiBaseUrl().length > 0`.
- `src/utils/adminAuth.ts` passa a delegar `getUploadWorkerUrl()` para `getApiBaseUrl()`, mantendo 100% de compatibilidade com `.env` e testes existentes.

### 5.2 Repositório de Imóveis (`src/services/propertyRepository.ts`)

- Remove toda dependência de `@supabase/supabase-js`.
- Mantém `FALLBACK_STORAGE_KEY`, `resetFallbackProperties`, `getFallbackPropertiesSnapshot` e o fallback em `localStorage` quando `apiBaseUrl` estiver vazio (desenvolvimento offline e testes de UI).
- Funções exportadas:
  - `listProperties(apiBaseUrl = getApiBaseUrl())`: `GET ${apiBaseUrl}/properties` (ou fallback filtrando `!isHidden`? Mantém compatibilidade com `App.tsx`, que já filtra `!isHidden` em modo local).
  - `listAdminProperties(apiBaseUrl = getApiBaseUrl())`: `GET ${apiBaseUrl}/admin/properties` com `Authorization: Bearer <token>` (em fallback local retorna todos os imóveis, incluindo ocultos).
  - `createProperty(input, apiBaseUrl = getApiBaseUrl())`: `POST ${apiBaseUrl}/properties` com `Bearer`.
  - `updateProperty(id, input, apiBaseUrl = getApiBaseUrl())`: `PUT ${apiBaseUrl}/properties/${id}` com `Bearer`.
  - `deleteProperty(id, apiBaseUrl = getApiBaseUrl())`: `DELETE ${apiBaseUrl}/properties/${id}` com `Bearer`.
- Tratamento de erros HTTP:
  - `401` → chama `logoutAdmin()` e lança `AdminSessionExpiredError`.
  - `409` → lança `Error('Já existe um imóvel cadastrado com este código.')`.
  - Outros erros → extrai `payload.error` do JSON ou mensagem padrão em português.

### 5.3 Telas e Componentes

- `src/App.tsx`: troca `isSupabaseConfigured()` por `isApiConfigured()`.
- `src/components/admin/AdminDashboard.tsx`:
  - Troca `isSupabaseConfigured()` por `isApiConfigured()`.
  - Carrega imóveis com `listAdminProperties()`.
  - Atualiza badge de status para `"Cloudflare D1 conectado"` / `"Modo local (sem API)"` e o banner informativo para mencionar `VITE_API_URL`.
  - Ao capturar `AdminSessionExpiredError` no carregamento ou nas mutações, chama `onLogout()` para retornar ao login.

### 5.4 Limpeza

- Remover `@supabase/supabase-js` de `package.json` (e atualizar `package-lock.json`).
- Remover `src/lib/supabase.ts` e `supabase/schema.sql`.
- Atualizar `.env.example` (trocar variáveis `VITE_SUPABASE_*` e `VITE_UPLOAD_WORKER_URL` por `VITE_API_URL`, mantendo `VITE_ADMIN_USER`/`VITE_ADMIN_PASS` para modo local).
- Atualizar `src/test/setup.ts` (`vi.stubEnv('VITE_API_URL', '')` + `vi.stubEnv('VITE_UPLOAD_WORKER_URL', '')`).
- Atualizar `workers/r2-upload/README.md` com o guia completo de provisionamento do D1 + R2 + Secrets + Deploy.

---

## 6. Restrições Globais

- Zero ORM e zero dependências de runtime novas no Worker (`workers/r2-upload/package.json`).
- Autenticação admin mantida via token HMAC-SHA256 (`Authorization: Bearer`), compatível com Cloudflare Pages + Worker em domínios distintos.
- Compatibilidade retroativa de ambiente: `VITE_API_URL` tem prioridade, com fallback automático para `VITE_UPLOAD_WORKER_URL`.
- Nenhuma query SQL usa operador `LIKE`.
- Modo fallback local (`localStorage`) preservado quando nenhuma URL de API estiver configurada.
- Todos os testes existentes e novos (frontend + worker), `npm run lint` e `npm run build` devem passar sem erros.
