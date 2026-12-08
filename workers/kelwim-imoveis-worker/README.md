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

## 5. Publicar o Worker

```bash
npm run deploy
```

Copie a URL publicada (ex.: `https://kelwim-imoveis-worker.<sua-conta>.workers.dev`) e defina `VITE_API_URL` no `.env` local e nas variáveis de ambiente do **Cloudflare Pages** (o frontend também mantém compatibilidade com `VITE_UPLOAD_WORKER_URL`).

## 6. Deploy do frontend no Cloudflare Pages

- Build command: `npm run build`
- Build output directory: `dist`
- Variáveis de ambiente no Pages:
  - `VITE_API_URL`: URL do Worker publicado acima
- O arquivo `public/_redirects` garante o fallback SPA (`/* /index.html 200`) para rotas como `/admin`.

## 7. Clonando para um novo cliente

Para subir o projeto para outro corretor em um novo repositório/conta:
1. Crie um novo banco D1 (`npx wrangler d1 create <nome>-db`) e um novo bucket R2 (`npx wrangler r2 bucket create <nome>-media`).
2. Atualize `name`, `database_name`, `database_id`, `bucket_name`, `PUBLIC_BASE_URL` e `ALLOWED_ORIGINS` no `wrangler.toml`.
3. Rode `npx wrangler d1 migrations apply <nome>-db --remote`.
4. Configure os 3 secrets (`ADMIN_USER`, `ADMIN_PASS`, `AUTH_SECRET`) e rode `npm run deploy`.
