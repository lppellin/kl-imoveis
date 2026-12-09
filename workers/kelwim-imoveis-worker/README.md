# Cloudflare Worker — API Unificada (D1 + R2 + Auth) — Kelwim Imóveis

Este Worker centraliza:
- **Autenticação admin (`POST /auth/login`)**: validação em tempo constante de `ADMIN_USER`/`ADMIN_PASS` e emissão de token HMAC-SHA256 com validade de 24h.
- **Banco de dados SQLite no Cloudflare D1 (`/properties`, `/admin/properties`, `/properties/:id`)**: listagem pública cacheada na borda (apenas imóveis visíveis) + CRUD administrativo protegido por `Bearer`.
- **Mídia no Cloudflare R2 (`POST/DELETE /images`)**: upload e limpeza de imagens otimizadas em WebP/JPG/PNG.

## 1. Pré-requisitos

```bash
cd workers/kelwim-imoveis-worker
npm install
npx wrangler login
```

## 2. Criar o banco Cloudflare D1 e aplicar migrations

```bash
npx wrangler d1 create kelwim-imoveis-db
```

Copie o `database_id` retornado e cole em `workers/kelwim-imoveis-worker/wrangler.toml` dentro de `[[d1_databases]]`.

Aplique as migrations (schema + índices + seed inicial idempotente):

```bash
# Ambiente local (dev)
npx wrangler d1 migrations apply kelwim-imoveis-db --local

# Ambiente remoto (produção na Cloudflare)
npx wrangler d1 migrations apply kelwim-imoveis-db --remote
```

## 3. Criar o bucket R2 (caso ainda não exista)

```bash
npx wrangler r2 bucket create kelwim-imoveis-media
```

No painel da Cloudflare → **R2** → `kelwim-imoveis-media` → **Settings**:
- Conecte um domínio customizado (ex.: `https://midia.seudominio.com.br`) **ou** ative o acesso público `r2.dev`.
- Atualize `PUBLIC_BASE_URL` e `ALLOWED_ORIGINS` em `workers/kelwim-imoveis-worker/wrangler.toml` (inclua o domínio de produção do Cloudflare Pages e `http://localhost:5173` para dev).

## 4. Configurar os secrets do Worker

```bash
npx wrangler secret put ADMIN_USER
npx wrangler secret put ADMIN_PASS
npx wrangler secret put AUTH_SECRET
```

> Dica: gere `AUTH_SECRET` com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## 5. Build e publicação unificada (Frontend + API + Edge SEO)

O Worker serve tanto a API (`/properties`, `/admin/properties`, `/images`, `/auth/*`) quanto os arquivos estáticos do frontend (`../../dist`) com Edge SEO (`sitemap.xml`, `robots.txt`, Open Graph, JSON-LD e GA4).

Na raiz do repositório:

```bash
# 1. Gere o bundle de produção do frontend (em PROD usa same-origin automaticamente)
npm run build

# 2. Publique o Worker unificado + assets
cd workers/kelwim-imoveis-worker
npm run deploy
```

Antes do deploy em produção, confira no `workers/kelwim-imoveis-worker/wrangler.toml`:
- `SITE_URL`: domínio oficial do site (ex.: `https://kelwimlongoimoveis.com.br`)
- `PUBLIC_BASE_URL`: domínio público/customizado do bucket R2
- `ALLOWED_ORIGINS`: origens permitidas em CORS (remova `http://localhost:5173` em produção se não precisar)
- `GA_MEASUREMENT_ID`: ID do Google Analytics 4 (`G-...`), caso utilize

> **Desenvolvimento local:** rode `npx wrangler dev` dentro de `workers/kelwim-imoveis-worker` e configure `VITE_API_URL=http://127.0.0.1:8787` no `.env` local (nunca coloque a senha real de produção em `VITE_ADMIN_PASS`).

## 6. Clonando para um novo cliente

Para subir o projeto para outro corretor em um novo repositório/conta:
1. Crie um novo banco D1 (`npx wrangler d1 create <nome>-db`) e um novo bucket R2 (`npx wrangler r2 bucket create <nome>-media`).
2. Atualize `name`, `database_name`, `database_id`, `bucket_name`, `SITE_URL`, `PUBLIC_BASE_URL`, `ALLOWED_ORIGINS` e `GA_MEASUREMENT_ID` no `wrangler.toml`.
3. Rode `npx wrangler d1 migrations apply <nome>-db --remote` (remova ou limpe os imóveis fictícios de seed antes de divulgar).
4. Configure os 3 secrets (`ADMIN_USER`, `ADMIN_PASS`, `AUTH_SECRET`), rode `npm run build` na raiz e `npm run deploy` no Worker.
