# Otimização e Upload de Imagens no Cloudflare R2 — Design Spec

**Data:** 2026-11-30  
**Projeto:** Kelwim Longo Imóveis  
**Status:** Proposta para revisão

---

## 1. Objetivo e Contexto

Hoje o painel administrativo (`src/components/admin/PropertyFormModal.tsx`) aceita apenas URLs coladas manualmente na lista de fotos do imóvel, e o projeto é um SPA Vite + React 19 + Supabase sem backend próprio nem pipeline de otimização de imagens.

O objetivo desta entrega é:

1. Permitir **upload múltiplo de fotos** direto do dispositivo do admin (clique ou drag-and-drop), otimizando automaticamente cada imagem no navegador para **WebP, resolução máxima Full HD (`1920px`) e tamanho máximo de `1 MB`** (alvo típico de 200–450 KB) antes do envio.
2. Armazenar as imagens otimizadas no **Cloudflare R2** (cota gratuita de 10 GB e egress gratuito ilimitado) por meio de um **Cloudflare Worker** neste repositório com R2 Binding nativo.
3. Proteger os endpoints do Worker com **autenticação via token assinado (`HMAC-SHA256`, validade de 24 horas)** emitido no login do admin, sem expor segredos no bundle JS do frontend.
4. **Manter a opção secundária de colar URL externa** (ex.: iCloud, Google Drive, Unsplash) ao lado do upload de arquivos.
5. Preparar o projeto para hospedagem do frontend no **Cloudflare Pages** (fallback SPA para `/admin`).

---

## 2. Arquitetura Geral

```
[Admin Browser (Vite SPA / Cloudflare Pages)]
   │
   ├── 1. POST /auth/login (usuário + senha)
   │        └──> [Cloudflare Worker: workers/r2-upload]
   │               └── Valida ADMIN_USER/ADMIN_PASS → retorna token HMAC (24h)
   │
   ├── 2. Seleciona/arrasta fotos → browser-image-compression (WebWorker)
   │        └── Redimensiona ≤ 1920px, converte WebP, alvo ≤ 0.8 MB (teto 1 MB)
   │
   ├── 3. POST /images (Bearer token + multipart/form-data)
   │        └──> [Cloudflare Worker]
   │               └── Valida token, MIME e tamanho ≤ 1.5 MB
   │               └── env.BUCKET.put(key, bytes, { httpMetadata })
   │               └── Retorna { key, url: "${PUBLIC_BASE_URL}/${key}" }
   │
   ├── 4. Salva imóvel (array `images` com URLs) → [Supabase PostgreSQL]
   │
   └── 5. DELETE /images (Bearer token + { urls }) ao salvar remoção / cancelar novo upload / excluir imóvel
            └──> [Cloudflare Worker]
                   └── Filtra apenas URLs do PUBLIC_BASE_URL → env.BUCKET.delete(keys)
```

---

## 3. Cloudflare Worker (`workers/r2-upload/`)

Pasta isolada na raiz do repositório com seu próprio `package.json`, `tsconfig.json`, `wrangler.toml` e testes unitários (sem entrar no build do Vite).

### 3.1 Variáveis e Secrets

- **Binding R2:** `BUCKET` (bucket configurado no `wrangler.toml`).
- **Variáveis de ambiente (`[vars]` no `wrangler.toml`):**
  - `PUBLIC_BASE_URL`: URL pública do bucket (domínio customizado ou `https://pub-xxx.r2.dev`, sem barra final).
  - `ALLOWED_ORIGINS`: lista separada por vírgula de origens permitidas no CORS (ex.: `http://localhost:5173,https://kelwimimoveis.com.br`).
- **Secrets (`wrangler secret put`):**
  - `ADMIN_USER`: usuário do painel admin.
  - `ADMIN_PASS`: senha do painel admin.
  - `AUTH_SECRET`: chave aleatória longa (≥ 32 bytes) para assinar/verificar o token HMAC-SHA256.

### 3.2 Autenticação e Token (`HMAC-SHA256`, 24 horas)

- Implementada com **Web Crypto API nativa** do runtime Workers (zero dependências externas).
- Comparação de credenciais (`ADMIN_USER` e `ADMIN_PASS`) feita em tempo constante (comparando hashes SHA-256 byte a byte).
- Formato do token: `<base64url(payloadJson)>.<base64url(hmacSha256Signature)>`.
- Payload: `{ "sub": "<username>", "iat": <unixSec>, "exp": <unixSec + 86400> }` (**validade de 24 horas**).
- A validação verifica assinatura em tempo constante e `exp > now`.

### 3.3 Endpoints

1. **`OPTIONS *`**
   - Responde `204` com headers CORS se o `Origin` estiver em `ALLOWED_ORIGINS` (`Access-Control-Allow-Origin`, `Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS`, `Access-Control-Allow-Headers: Authorization, Content-Type`, `Access-Control-Max-Age: 86400`).

2. **`POST /auth/login`**
   - Body JSON: `{ "username": string, "password": string }`.
   - Credenciais válidas → `200` com `{ "token": string, "expiresAt": number }` (`expiresAt` em epoch ms).
   - Credenciais inválidas ou payload malformado → `401` `{ "error": "Usuário ou senha inválidos." }`.

3. **`POST /images`**
   - Exige `Authorization: Bearer <token>` válido → caso contrário `401` `{ "error": "Sessão expirada ou não autorizada." }`.
   - Exige `multipart/form-data` com campo `file` (`File`/`Blob`).
   - Validações:
     - `Content-Type` permitido: `image/webp`, `image/jpeg`, `image/png` (caso contrário `415`).
     - Tamanho do arquivo `> 0` e `<= 1_572_864` bytes (1,5 MB — margem segura acima do limite de 1 MB do cliente; se maior, `413`).
   - Gera chave: `properties/<YYYY>/<MM>/<crypto.randomUUID()>.<ext>` (`webp` / `jpg` / `png`).
   - Grava no R2 com:
     ```ts
     await env.BUCKET.put(key, await file.arrayBuffer(), {
       httpMetadata: {
         contentType: file.type,
         cacheControl: 'public, max-age=31536000, immutable',
       },
     })
     ```
   - Retorna `201` `{ "key": string, "url": string }`.

4. **`DELETE /images`**
   - Exige `Authorization: Bearer <token>` válido → caso contrário `401`.
   - Body JSON: `{ "urls": string[] }`.
   - Extrai apenas chaves cuja URL começa com `${PUBLIC_BASE_URL}/` (normalizando a barra final e rejeitando `..`). URLs externas (iCloud, Google Drive, Unsplash etc.) são ignoradas silenciosamente.
   - Se houver chaves válidas, chama `env.BUCKET.delete(keys)`.
   - Retorna `200` `{ "deleted": number }`.

---

## 4. Frontend (`src/`)

### 4.1 Variável de Ambiente

Adicionar ao `.env.example`:

```env
VITE_UPLOAD_WORKER_URL=
```

### 4.2 Compressão no Navegador (`src/utils/imageCompression.ts`)

- Dependência: `browser-image-compression`.
- Constantes exportadas:
  - `MAX_IMAGE_DIMENSION_PX = 1920` (Full HD no maior lado, mantendo proporção).
  - `TARGET_IMAGE_SIZE_MB = 0.8`
  - `MAX_IMAGE_SIZE_BYTES = 1_048_576` (1 MB teto rígido).
  - `ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']` (aceita também arquivos cuja extensão/tipo seja imagem válida para o navegador).
- Função `compressPropertyImage(file: File): Promise<CompressedImageResult>`:
  - Valida se `file.type` começa com `image/` (se não, lança erro amigável: `"Formato não suportado. Envie imagens JPG, PNG ou WebP."`).
  - Executa `imageCompression(file, { maxSizeMB: 0.8, maxWidthOrHeight: 1920, useWebWorker: true, fileType: 'image/webp', initialQuality: 0.82 })`.
  - Se o resultado ainda ultrapassar `1 MB`, tenta uma segunda passagem mais agressiva (`maxSizeMB: 0.6`, `initialQuality: 0.72`). Se ainda exceder `1 MB`, lança erro informando que a imagem excedeu o limite de 1 MB.
  - Retorna `{ file: File, originalSize: number, compressedSize: number }` garantindo nome com extensão `.webp` e `type: 'image/webp'`.

### 4.3 Serviço de Upload (`src/services/imageUploadService.ts`)

- `isUploadWorkerConfigured(): boolean` — verifica se `VITE_UPLOAD_WORKER_URL` está preenchida.
- `uploadPropertyImage(file: File): Promise<{ key: string; url: string }>`:
  - Obtém token via `getAdminToken()`. Se ausente, lança `AdminSessionExpiredError`.
  - Envia `POST ${baseUrl}/images` com `FormData` (`file`) e `Authorization: Bearer <token>`.
  - Em `401`, chama `logoutAdmin()` e lança `AdminSessionExpiredError` (`"Sua sessão expirou. Faça login novamente para enviar fotos."`).
  - Em outros erros HTTP, lança `Error` com a mensagem retornada pelo Worker ou mensagem padrão.
- `deletePropertyImages(urls: string[]): Promise<void>`:
  - Se `!isUploadWorkerConfigured()` ou lista vazia ou sem token, retorna sem erro.
  - Envia `DELETE ${baseUrl}/images` com `{ urls }` e `Authorization: Bearer <token>` em modo best-effort (erros são capturados e não propagados para travar fluxos já confirmados no banco).

### 4.4 Autenticação do Admin (`src/utils/adminAuth.ts` e `src/components/admin/AdminLogin.tsx`)

- `sessionStorage` passa a armazenar:
  - `kelwim_admin_authenticated = 'true'` (modo local/dev sem Worker), OU
  - `kelwim_admin_session = JSON.stringify({ token, expiresAt })` (modo Worker).
- `getAdminToken(): string | null`: retorna o token apenas se existir e `expiresAt > Date.now()`; se expirado, limpa a sessão e retorna `null`.
- `isAdminAuthenticated(): boolean`:
  - Com `VITE_UPLOAD_WORKER_URL` configurada: retorna `getAdminToken() !== null`.
  - Sem `VITE_UPLOAD_WORKER_URL`: mantém compatibilidade com `kelwim_admin_authenticated === 'true'`.
- `loginAdmin(username: string, password: string): Promise<boolean>`:
  - Com Worker configurado: faz `POST ${baseUrl}/auth/login`, salva `{ token, expiresAt }` em `sessionStorage` e retorna `true` (em `401`, retorna `false`; em erro de rede, lança erro descritivo).
  - Sem Worker configurado: mantém validação local com `VITE_ADMIN_USER` / `VITE_ADMIN_PASS`.
- `AdminLogin.tsx`: atualiza `handleSubmit` para `async`, desabilita o botão durante o login (`"Entrando..."`) e exibe erros de credenciais ou de conexão com o Worker.

### 4.5 UX de Fotos (`src/components/admin/PropertyFormModal.tsx` e `src/components/admin/AdminDashboard.tsx`)

- **Zona de upload múltiplo (clique ou arrastar e soltar):**
  - Input `<input type="file" accept="image/jpeg,image/png,image/webp" multiple />` + área de drop com destaque visual ao arrastar arquivos.
  - Processa os arquivos selecionados com **concorrência máxima de 2 por vez** (comprime → envia → adiciona URL ao `form.images`).
  - Exibe fila visual de itens em andamento/erro:
    - Nome do arquivo + status (`Comprimindo...`, `Enviando...`)
    - Em caso de falha individual: mensagem de erro + botão para dispensar item (demais fotos do lote continuam normalmente).
  - Desabilita o botão **Salvar imóvel** enquanto `uploadingCount > 0` (texto: `"Aguarde o envio das fotos..."` ou similar).
  - Se `isUploadWorkerConfigured()` for `false`, exibe aviso discreto na zona de upload informando que o envio direto ao R2 não está configurado neste ambiente e que o campo de URL externa pode ser usado.
- **Campo secundário de URL externa mantido:**
  - Mantém o input `URL da foto` + botão `Adicionar foto` logo abaixo da zona de upload para links externos (iCloud, Google Drive, Unsplash etc.).
- **Lista de fotos adicionadas:**
  - Mantém miniatura, ordem (`Subir foto` / `Descer foto`) e `Remover foto`.
- **Ciclo de vida seguro no R2:**
  - `initialImages`: snapshot das URLs ao abrir o modal.
  - `uploadedInSession`: lista de URLs enviadas ao R2 durante a abertura atual do modal.
  - **Ao clicar em Remover foto:** apenas remove do estado `form.images` (não deleta do R2 ainda).
  - **Ao confirmar Salvar imóvel (após `onSubmit` resolver com sucesso):** calcula `removedUrls = [...initialImages, ...uploadedInSession].filter(url => !finalImages.includes(url))` e dispara `deletePropertyImages(removedUrls)` (best-effort).
  - **Ao clicar em Cancelar / Fechar modal:** se houver URLs em `uploadedInSession`, dispara `deletePropertyImages(uploadedInSession)` (best-effort) para não deixar órfãos no R2; fotos originalmente salvas (`initialImages`) não são tocadas.
  - **Ao excluir imóvel em `AdminDashboard.tsx`:** após `deleteProperty(id)` concluir no Supabase, dispara `deletePropertyImages(property.images)` (best-effort).

---

## 5. Deploy no Cloudflare Pages

- Adicionar `public/_redirects` com:
  ```
  /* /index.html 200
  ```
  para que recarregar `/admin` diretamente no Cloudflare Pages redirecione corretamente para o SPA sem retornar 404.
- Documentar em `workers/r2-upload/README.md` o passo a passo completo com `wrangler` (criar bucket R2, ativar acesso público/domínio customizado, configurar secrets `ADMIN_USER`, `ADMIN_PASS`, `AUTH_SECRET`, publicar Worker e configurar `VITE_UPLOAD_WORKER_URL` no Cloudflare Pages).

---

## 6. Estratégia de Testes

1. **Worker (`workers/r2-upload/` — Vitest):**
   - `POST /auth/login`: sucesso (retorna token válido com `exp` de 24h), credenciais inválidas (`401`), JSON inválido (`400`/`401`).
   - Token HMAC: validação de assinatura válida, assinatura adulterada e token expirado (`401`).
   - `POST /images`: upload válido grava no mock `R2Bucket` com `contentType` e `cacheControl` corretos e retorna `{ key, url }`; rejeita sem token (`401`), MIME não suportado (`415`) e arquivo > 1,5 MB (`413`).
   - `DELETE /images`: apaga apenas objetos pertencentes ao `PUBLIC_BASE_URL` e ignora URLs externas / path traversal.
   - CORS: responde headers apenas para origens em `ALLOWED_ORIGINS`.

2. **Frontend (`src/` — Vitest + Testing Library):**
   - `src/utils/imageCompression.test.ts`: verifica parâmetros (`1920px`, `image/webp`, `0.8 MB`), segunda passagem quando necessário, erro quando excede 1 MB e rejeição de arquivo não-imagem.
   - `src/services/imageUploadService.test.ts`: verifica `FormData` + Bearer token, retorno `{ key, url }`, limpeza de sessão em `401` e comportamento best-effort de `deletePropertyImages`.
   - `src/utils/adminAuth.test.ts`: cobre login via Worker (token 24h + expiração) e fallback local quando Worker não está configurado.
   - `src/components/admin/PropertyFormModal.test.tsx`: cobre upload múltiplo com mock de compressão/serviço, erro parcial em lote, manutenção do campo de URL externa, bloqueio de submit durante upload e limpeza no R2 ao salvar edição ou cancelar novos uploads.
   - `src/components/admin/AdminPage.test.tsx`: atualiza login assíncrono e verifica chamada de limpeza de imagens ao excluir imóvel.
