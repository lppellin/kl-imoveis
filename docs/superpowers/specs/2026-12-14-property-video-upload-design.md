# Upload e Compressão de Vídeos de Imóveis (Mediabunny + Cloudflare R2)

**Data:** 2026-12-14  
**Status:** Aprovado para revisão de spec

## Objetivo

Permitir que administradores façam upload de múltiplos vídeos por imóvel (típicos de 30s a 1 min gravados no celular) com compressão client-side para 720p MP4 (H.264 + AAC) usando `mediabunny` (WebCodecs), economizando espaço no plano gratuito do Cloudflare R2, e exibir os vídeos com prioridade (primeiro) na galeria da página do imóvel.

## Escopo

- **Incluído:**
  - Coluna `videos` no Cloudflare D1 (`PropertyVideo[]` com `{ url, posterUrl? }`).
  - Endpoint `POST /videos` no Cloudflare Worker com validação de autenticação, MIME, tamanho máximo (25 MB) e assinatura MP4 (`ftyp`), armazenando no R2.
  - Limpeza automática de vídeos e posters órfãos no R2 via `DELETE /images` existente.
  - Compressão client-side com `mediabunny` (lazy import) para MP4 H.264 720p com `fastStart: 'in-memory'`, progresso real e geração automática de poster WebP.
  - Seção de upload, fila sequencial (1 vídeo por vez), reordenação e remoção de vídeos no `PropertyFormModal`.
  - Galeria unificada em `PropertyDetails` com vídeos primeiro, ícone de Play nas miniaturas, reprodução inline sob clique no destaque principal (desktop e mobile) e player completo no Lightbox.
  - Selo discreto `"Vídeo"` nos cards (`PropertyCard`), mantendo cards e SEO/OpenGraph focados em fotos.
- **Fora de escopo:**
  - Transcodificação server-side ou streaming adaptativo HLS (Cloudflare Stream).
  - Edição/corte de vídeo no navegador.
  - Reprodução de vídeo dentro dos cards da listagem ou autoplay automático com/sem som.

---

## 1. Modelo de Dados, Worker e R2

### 1.1 Tipos e Banco de Dados (D1)

Novo tipo em `src/types/property.ts` (e espelhado em `workers/kelwim-imoveis-worker/src/properties.ts`):

```ts
export interface PropertyVideo {
  url: string
  posterUrl?: string
}
```

Em `Property`:
- `videos?: PropertyVideo[]` (no Worker, sempre retornado como array `PropertyVideo[]`, padrão `[]`).

Migration D1 em `workers/kelwim-imoveis-worker/migrations/0003_add_property_videos.sql`:

```sql
ALTER TABLE properties ADD COLUMN videos TEXT NOT NULL DEFAULT '[]';
```

Validação em `workers/kelwim-imoveis-worker/src/properties.ts`:
- Máximo de **10 vídeos por imóvel** (`MAX_VIDEOS_PER_PROPERTY = 10`).
- Cada item deve ser um objeto com:
  - `url`: string `http://` ou `https://` válida, até 2048 caracteres.
  - `posterUrl` (opcional): string `http://` ou `https://` válida, até 2048 caracteres.
- Um imóvel pode ser salvo com `images` e/ou `videos`; a capa dos cards e das meta tags SEO/OpenGraph continua usando `images[0]` quando disponível.
- Ao serializar/desserializar do D1, `parseVideos()` faz parse seguro do JSON e descarta entradas malformadas.

### 1.2 Worker e Armazenamento no R2 (`workers/kelwim-imoveis-worker/src/index.ts`)

- Novo endpoint autenticado `POST /videos`:
  - Exige `Authorization: Bearer <token>` válido (`401` se ausente/expirado).
  - Recebe `multipart/form-data` com campo `file`.
  - Aceita apenas `video/mp4` (`415` caso contrário).
  - Tamanho permitido: `0 < file.size <= 26_214_400` (25 MB; retorna `413` se exceder).
  - Validação de assinatura binária MP4 (`matchesMp4MagicBytes`): verifica `bytes.length >= 12` e bytes `4..7` iguais a `0x66 0x74 0x79 0x70` (`"ftyp"`), retornando `415` se inválido.
  - Chave no R2: `properties/videos/<ano>/<mes>/<uuid>.mp4`.
  - Metadados HTTP no R2:
    - `contentType: 'video/mp4'`
    - `cacheControl: 'public, max-age=31536000, immutable'`
  - Resposta `201`: `{ key, url }`.
- O poster WebP do vídeo reutiliza `POST /images` (já valida `image/webp` até 1,5 MB).
- **Limpeza de órfãos:** `extractOwnedKeys()` já aceita qualquer objeto cujo prefixo seja `properties/`. Como vídeos ficam em `properties/videos/...` e posters em `properties/...`, `DELETE /images` já remove ambos sem alterar o contrato existente.

---

## 2. Compressão com `mediabunny` e Upload no Admin

### 2.1 Utilitário `src/utils/videoCompression.ts`

- Dependência: `mediabunny` instalada no projeto raiz e carregada sob demanda via `await import('mediabunny')` para não impactar o bundle da área pública.
- Constantes:
  - `MAX_VIDEO_INPUT_BYTES = 314_572_800` (300 MB) — proteção contra travamento de aba por arquivos gigantes.
  - `MAX_VIDEO_OUTPUT_BYTES = 26_214_400` (25 MB) — alinhado ao limite do Worker.
  - `MAX_VIDEO_SHORT_SIDE_PX = 720` — garante 720p tanto em vídeo horizontal (`1280×720`) quanto vertical (`720×1280`), sem upscale para vídeos já menores.
  - `TARGET_VIDEO_BITRATE = 1_500_000` (1,5 Mbps) e `TARGET_AUDIO_BITRATE = 96_000` (96 kbps).
- Fluxo de `compressPropertyVideo(file, { onProgress })`:
  1. Valida `file.type.startsWith('video/')` e tamanho de entrada (`<= 300 MB`).
  2. Verifica suporte a WebCodecs (`typeof VideoEncoder !== 'undefined' && typeof VideoDecoder !== 'undefined'`). Se indisponível, lança erro orientando usar Chrome, Safari ou Edge atualizados.
  3. Carrega `mediabunny` dinamicamente e abre o arquivo com `Input` + `BlobSource(file)` + `ALL_FORMATS`.
  4. Extrai metadados da trilha de vídeo principal (dimensões de exibição e duração) para calcular o redimensionamento proporcional para no máximo 720p no menor lado (e paridade de pixels pares exigida por H.264).
  5. Executa `Conversion.init` com:
     - `Mp4OutputFormat({ fastStart: 'in-memory' })` e `BufferTarget()`.
     - `video: { codec: 'avc', bitrate: TARGET_VIDEO_BITRATE, width, height }` (quando redimensionado).
     - `audio: { codec: 'aac', bitrate: TARGET_AUDIO_BITRATE }`.
     - `conversion.onProgress` repassando progresso `0..100` para `onProgress`.
  6. Valida que o buffer MP4 final não está vazio e tem `<= 25 MB` (caso contrário, lança erro sugerindo vídeo mais curto).
  7. Extrai o frame de poster com `VideoSampleSink` no timestamp `Math.min(0.5, duration / 2)` (ou `0` se duração indisponível), desenha em `<canvas>` limitado a 1280px no maior lado e exporta como `File` `image/webp` (`quality: 0.8`). Falha na extração do poster é capturada silenciosamente e retorna `posterFile: undefined` sem bloquear o vídeo.
  8. Sempre chama `input.dispose()` em `finally` para liberar memória.

### 2.2 Serviço de Upload (`src/services/imageUploadService.ts`)

- Adiciona `uploadPropertyVideo(file: File): Promise<UploadedImageResult>`:
  - Envia `FormData` (`file`) para `POST ${workerUrl}/videos` com `Authorization: Bearer ${token}`.
  - Reutiliza `AdminSessionExpiredError` (em `401`), `readErrorMessage` e validação da resposta `{ key, url }`.
- O poster (quando presente) é enviado via `uploadPropertyImage(posterFile)`.

### 2.3 Formulário no Admin (`src/components/admin/PropertyFormModal.tsx`)

- Nova seção **"Vídeos do imóvel"** no formulário (posicionada acima de "Imagens" para refletir a ordem da galeria).
- Dropzone dedicada (`accept="video/*"`, `multiple`) + fila sequencial (**concorrência = 1**) para evitar pico de memória em celulares.
- Cada item da fila mostra status em tempo real: `Na fila`, `Comprimindo X%...`, `Enviando...` ou mensagem de erro.
- Lista de vídeos adicionados exibe miniatura (`posterUrl` com ícone Play, ou placeholder escuro com ícone Play), controles para **reordenar** (↑/↓) e **remover**, e input manual de URL quando o Worker não estiver configurado.
- **Limpeza de órfãos:**
  - `initialMediaUrlsRef` e `uploadedInSessionRef` passam a rastrear imagens, URLs de vídeos e URLs de posters.
  - Cancelar o modal remove do R2 tudo o que foi enviado na sessão; salvar o imóvel remove do R2 qualquer mídia antiga ou enviada na sessão que não esteja no payload final.
  - Ao excluir um imóvel em `AdminPage.tsx`, também inclui as URLs de `videos` (`.url` e `.posterUrl`) na chamada de limpeza do R2.

---

## 3. Experiência Pública e Testes

### 3.1 Galeria e Lightbox (`src/components/PropertyDetails.tsx`)

- Lista unificada derivada:
  ```ts
  type GalleryItem =
    | { kind: 'video'; url: string; posterUrl?: string }
    | { kind: 'image'; url: string }
  ```
  montada como `[...(property.videos ?? []).map(...), ...property.images.map(...)]`, garantindo **vídeos primeiro**.
- **Desktop (mosaico):**
  - **Slot principal (índice 0):** quando for vídeo, exibe `posterUrl` (ou fundo escuro com ícone de vídeo) + botão centralizado de **Play** e badge `"Vídeo"`. Clicar no Play ativa a reprodução **inline** no próprio slot (`<video controls autoPlay playsInline poster={...} src={...} />`) e exibe um botão discreto para expandir no Lightbox.
  - **Miniaturas laterais (índices 1–4):** quando forem vídeo, exibem `posterUrl` + ícone de Play centralizado. Clicar abre o Lightbox direto naquele item.
- **Mobile (carrossel/slider):**
  - Slides de vídeo mostram `posterUrl` + botão Play centralizado (sem autoplay). Tocar inicia o `<video controls autoPlay playsInline />` inline; mudar de slide limpa o estado de reprodução ativa para pausar/desmontar o vídeo anterior imediatamente.
- **Lightbox em tela cheia:**
  - Navega por todos os itens (`galleryItems`) via setas, teclado (`ArrowLeft`/`ArrowRight`/`Escape`) e swipe.
  - Quando o item ativo é vídeo, renderiza `<video controls autoPlay playsInline poster={item.posterUrl} src={item.url} />` respeitando proporções verticais e horizontais dentro da viewport (`max-h-[82vh] max-w-full`).
  - Ao trocar de item ou fechar o Lightbox, o `<video>` anterior é desmontado para interromper o áudio imediatamente.

### 3.2 Cards da Listagem e Home (`src/components/PropertyCard.tsx`)

- Mantém apenas `property.images` na capa e nas setas do carrossel (e no SEO/OpenGraph em `workers/kelwim-imoveis-worker/src/seo.ts`).
- Quando `(property.videos?.length ?? 0) > 0`, exibe um selo discreto (ícone Play + `"Vídeo"`) no topo da imagem, harmonizado com os badges existentes do card.

### 3.3 Estratégia de Testes (Vitest)

1. **Worker (`workers/kelwim-imoveis-worker/src/index.test.ts`):**
   - `POST /videos`: aceita MP4 válido (`ftyp`), retorna `201` com chave `properties/videos/...`; rejeita `401` sem auth, `415` para MIME inválido ou magic bytes inválidos, e `413` acima de 25 MB.
   - `POST/PUT/GET /properties`: persiste, valida (limite de 10, URLs `http(s)`) e retorna `videos` corretamente (default `[]`).
   - `DELETE /images`: apaga URLs de vídeo em `properties/videos/...` e posters em `properties/...`.
2. **Compressão (`src/utils/videoCompression.test.ts`):**
   - Rejeita arquivo não-vídeo, arquivo > 300 MB e navegador sem WebCodecs.
   - Com mock de `mediabunny`, valida compressão MP4, callback de progresso, geração de poster WebP, fallback quando extração de poster falha e erro quando resultado > 25 MB.
3. **Serviço de upload (`src/services/imageUploadService.test.ts`):**
   - `uploadPropertyVideo`: sucesso, `401` (`AdminSessionExpiredError`), erro HTTP e erro de rede.
4. **Admin (`src/components/admin/PropertyFormModal.test.tsx` e `AdminPage.test.tsx`):**
   - Upload de vídeo + poster, progresso, reordenação, remoção, envio de `videos` no submit e limpeza de órfãos ao cancelar/editar/excluir.
5. **Público (`PropertyDetails.test.tsx` e `PropertyCard.test.tsx`):**
   - `PropertyDetails`: vídeos renderizados antes das fotos, ícone Play nas miniaturas, reprodução inline ao clicar no Play e player no Lightbox.
   - `PropertyCard`: selo `"Vídeo"` exibido apenas quando o imóvel tem vídeos, carrossel restrito às fotos.
