# Cloudflare Worker — Upload de Imagens R2 (Kelwim Imóveis)

## 1. Criar o bucket R2

```bash
cd workers/r2-upload
npm install
npx wrangler login
npx wrangler r2 bucket create kelwim-imoveis-media
```

No painel da Cloudflare → **R2** → `kelwim-imoveis-media` → **Settings**:
- Conecte um domínio customizado (ex.: `https://midia.seudominio.com.br`) **ou** ative o acesso público `r2.dev`.
- Atualize `PUBLIC_BASE_URL` e `ALLOWED_ORIGINS` em `workers/r2-upload/wrangler.toml`.

## 2. Configurar os secrets do Worker

```bash
npx wrangler secret put ADMIN_USER
npx wrangler secret put ADMIN_PASS
npx wrangler secret put AUTH_SECRET
```

> Dica: gere `AUTH_SECRET` com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

## 3. Publicar o Worker

```bash
npm run deploy
```

Copie a URL publicada (ex.: `https://kelwim-imoveis-r2-upload.<sua-conta>.workers.dev`) e defina `VITE_UPLOAD_WORKER_URL` no `.env` local e nas variáveis de ambiente do **Cloudflare Pages**.

## 4. Deploy do frontend no Cloudflare Pages

- Build command: `npm run build`
- Build output directory: `dist`
- Variáveis de ambiente no Pages:
  - `VITE_UPLOAD_WORKER_URL`: URL do Worker publicado acima
  - `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (se usados em produção)
- O arquivo `public/_redirects` garante o fallback SPA (`/* /index.html 200`) para rotas como `/admin`.
