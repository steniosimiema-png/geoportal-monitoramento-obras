# Guia de Publicação Pública — Fase 10

**Projeto:** GEOportal de Monitoramento de Obras — Projeto Assis Business (Anápolis – GO)  
**Tamanho atual dos ativos públicos (4 quinzenas):** **56,98 MB** (445 tiles XYZ = 35,46 MB + 4 Web PNGs = 20,58 MB + 16 GeoJSONs = 0,94 MB)

---

## Arquitetura Recomendada de Publicação (Zero Custo de Egress + HTTPS)

Como o repositório GitHub mantém apenas o código-fonte e os GeoJSONs leves (sem rasters nem tiles), a arquitetura de produção separa:

1. **Frontend Estático (React + MapLibre GL JS):** **Cloudflare Pages** (recomendado — funciona tanto com repositório GitHub **privado** quanto público, HTTPS automático e deploy contínuo a cada `git push`) ou **Vercel** ou **GitHub Pages**.
2. **Distribuição de Dados Públicos (`tiles/`, `rasters/`, `vectors/`, `catalog.json`):** **Cloudflare R2** (10 GB gratuitos + **egress gratuito** para tráfego de tiles de mapa) ou **Google Cloud Storage (bucket público dedicado)**.

---

## Passo a Passo — Opção A: Cloudflare Pages + Cloudflare R2 (Recomendada)

### 1. Criar o bucket público de dados (Cloudflare R2)
1. No painel da Cloudflare, crie um bucket R2 chamado `geoportal-assis-public`.
2. Ative **Public Development URL** (ou conecte um subdomínio customizado, ex.: `https://dados.seu-dominio.com.br`).
3. Configure a política CORS do bucket para permitir leitura `GET`/`HEAD` do portal:
   ```json
   [
     {
       "AllowedOrigins": ["*"],
       "AllowedMethods": ["GET", "HEAD"],
       "AllowedHeaders": ["*"],
       "MaxAgeSeconds": 86400
     }
   ]
   ```

### 2. Gerar e enviar o pacote público autorizado (Allowlist + SHA-256)
```powershell
# 1. Empacota somente arquivos públicos autorizados (bloqueia .tif, fotos brutas, .env)
python src/integrations/publish_public_assets.py --target local

# 2. Envia para o Cloudflare R2 (endpoint S3-compatível)
python src/integrations/publish_public_assets.py `
  --target s3 `
  --bucket geoportal-assis-public `
  --endpoint-url https://<ACCOUNT_ID>.r2.cloudflarestorage.com
```

### 3. Conectar o Frontend no Cloudflare Pages
1. No painel da Cloudflare → **Workers & Pages → Create → Pages → Connect to Git**.
2. Selecione o repositório `steniosimiema-png/geoportal-monitoramento-obras` (branch `main`).
3. Configure o build:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Adicione a variável de ambiente (somente URL pública — **nunca** tokens/chaves):
   - `VITE_PUBLIC_DATA_BASE_URL` = `https://<sua-url-publica-do-r2>`
5. Salve e publique. Os headers de segurança e cache de [`public/_headers`](../public/_headers) são aplicados automaticamente.

---

## Opção B — Vercel + R2 / GCS

O arquivo [`vercel.json`](../vercel.json) já está configurado na raiz do projeto:
1. Importe `steniosimiema-png/geoportal-monitoramento-obras` na Vercel.
2. Defina a variável `VITE_PUBLIC_DATA_BASE_URL` apontando para o bucket público (R2/GCS).
3. Clique em **Deploy**.

---

## Opção C — GitHub Pages

O workflow [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml) já está pronto:
1. *(Nota: no plano gratuito do GitHub, o repositório precisa estar **Público** para ativar GitHub Pages.)*
2. Em **Settings → Pages**, selecione **Source: GitHub Actions**.
3. Em **Settings → Secrets and variables → Actions → Variables**, crie `VITE_PUBLIC_DATA_BASE_URL` apontando para o bucket público de tiles/PNGs.
4. Execute o workflow ou faça push na branch `main`.

---

## Rotina Contínua a Cada Nova Quinzena (Sem Editar Código)

1. Exporte `ortofoto_final.tif` (em `YYYY-MM-DD/`) e/ou novos `.geojson` (em `vetores_geojson/`) para o Google Drive.
2. Execute localmente:
   ```powershell
   python src/integrations/sync_google_drive.py
   python src/integrations/publish_public_assets.py --target s3 --bucket geoportal-assis-public --endpoint-url https://<ACCOUNT_ID>.r2.cloudflarestorage.com
   ```
3. O portal público passa a exibir automaticamente a nova quinzena no mapa, na linha do tempo, na comparação temporal e no dashboard, sem precisar alterar o código-fonte.
