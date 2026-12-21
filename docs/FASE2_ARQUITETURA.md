# Arquitetura Técnica Definitiva — Fase 2

**Projeto:** GEOportal de Monitoramento de Obras — Projeto Assis Business (Anápolis – GO)  
**Acesso:** Portal Web Público (com separação estrita entre repositório privado no Google Drive e artefatos públicos autorizados)

---

## 1. Visão Geral da Arquitetura

```mermaid
flowchart LR
    subgraph DRIVE["Google Drive (Privado — Fonte Original)"]
        QGIS["QGIS / Metashape\n(GeoTIFF + PNG + GPKG + GeoJSON)"]
    end

    subgraph PIPE["Pipeline Geoespacial & Sincronização (Python + GDAL/OGR)"]
        SYNC["Detector de Quinzenas\n+ Deduplicação + Validação CRS"]
        RASTER["Processamento Raster\nEPSG:31982 -> EPSG:3857\n(Tiles XYZ WebP/PNG + Preview PNG)"]
        VECTOR["Validação Vetorial\nEPSG:31982 -> EPSG:4326\n(GeoJSON RFC 7946 + Metadados)"]
        CAT["Gerador de Catálogo\ncatalog.json + sync_log.json"]
    end

    subgraph PUB["Distribuição Pública Estática / CDN"]
        ASSETS["Tiles / Previews PNG Web\n+ GeoJSONs Autorizados\n+ catalog.json"]
    end

    subgraph WEB["Geoportal Web Público (React + TS + Vite + Tailwind)"]
        MAP["MapLibre GL JS\n(Satélite / Ruas / Ortomosaicos / GeoJSON)"]
        TIME["Linha do Tempo Quinzenal"]
        COMP["Comparação Temporal\n(Lado a Lado / Transparência / Divisor / Vetorial)"]
        DASH["Dashboard Gerencial\n(Indicadores Reais de Geometria e Cobertura)"]
    end

    QGIS --> SYNC
    SYNC --> RASTER --> ASSETS
    SYNC --> VECTOR --> ASSETS
    SYNC --> CAT --> ASSETS
    ASSETS --> MAP
    ASSETS --> TIME
    ASSETS --> COMP
    ASSETS --> DASH
```

---

## 2. Stack Tecnológica Definida

| Camada | Tecnologia | Justificativa Técnica |
| --- | --- | --- |
| **Frontend** | React 18+ / TypeScript / Vite / Tailwind CSS | Alta performance, tipagem estrita para catálogo/GeoJSON, build estático publicável em HTTPS (Cloudflare Pages, Vercel, Netlify ou GitHub Pages). |
| **Mapa Interativo** | **MapLibre GL JS** | Renderização WebGL fluida, suporte nativo a raster tiles XYZ, image overlays georreferenciados, múltiplas camadas GeoJSON, pop-ups, rotação, escala e tela cheia. |
| **Comparação Espacial** | Sincronização de câmeras MapLibre (lado a lado), controle de opacidade em camada raster, divisor deslizante (`clip-path` sincronizado) e sobreposição vetorial por período. | Zero dependência frágil; funciona tanto com PNG georreferenciado quanto com tiles XYZ. |
| **Geoprocessamento (Offline / CI)** | **Python 3 + GDAL/OGR (QGIS 3.44.15)** | Processamento confiável de GeoTIFFs de 430 MB e PNGs de 200 MB, reprojeção exata `EPSG:31982 → EPSG:3857/4326`, geração de tiles e validação topológica/CRS. |
| **Integração Google Drive** | Serviço híbrido em Python: (1) leitura direta da pasta sincronizada local (`G:\Meu Drive\...`) ou (2) **Google Drive API v3** via Service Account/OAuth (fora do frontend e fora do Git) + fallback por manifesto JSON. | Mantém o Google Drive privado; nenhuma credencial vai para o frontend ou GitHub. |
| **Distribuição Pública de Dados** | Armazenamento público de objetos/CDN (ex.: **Cloudflare R2** — egress gratuito, GCS Bucket público dedicado ou S3 + CloudFront) para tiles/PNGs otimizados e GeoJSONs autorizados. | Evita versionar rasters pesados no GitHub e protege fotos brutas/arquivos privados do Drive. |
| **Versionamento & CI** | Git + GitHub + GitHub Actions | Build automatizado, typecheck (`tsc`), testes unitários e validação de schema do `catalog.json` e GeoJSONs. |

---

## 3. Estratégia Cartográfica e de Rasters (Resolvendo o Problema dos PNGs)

O diagnóstico da Fase 1 comprovou que:
- Os 3 ortomosaicos `.png` originais têm **175–202 MB** e **não têm georreferenciamento**.
- Todas as **4 campanhas** possuem **GeoTIFFs georreferenciados em `EPSG:31982`** (`2,6–2,75 cm/px`), sendo que `2026-12-04\Ortofoto\Assis04122026.png` diverge em dimensões do GeoTIFF oficial.

### Fluxo Oficial de Publicação Raster
1. **Preservação do original:** Nenhum arquivo no Google Drive é modificado ou removido.
2. **Validação de entrada:**
   - Se o arquivo for **GeoTIFF georreferenciado** (`EPSG:31982`): aceito automaticamente como fonte canônica.
   - Se o arquivo for **PNG + World File (`.pgw`/`.wld`) + `.prj`**: aceito após validação de CRS e extensão.
   - Se o arquivo for **PNG sem georreferenciamento**:
     - Se existir GeoTIFF correspondente na mesma quinzena com **dimensões idênticas** → pipeline registra correspondência e utiliza o GeoTIFF (ou gera `.pgw`+`.prj` validado).
     - Se **não** existir GeoTIFF ou houver **divergência de dimensões** (caso de `Assis04122026.png`) → pipeline marca o PNG como `pendente_georreferenciamento`, sinaliza necessidade de georreferenciamento no QGIS/GCPs e utiliza o GeoTIFF canônico quando disponível.
3. **Derivados Web gerados pelo pipeline (`EPSG:31982 → EPSG:3857`):**
   - **Camada principal de alta nitidez (zoom 16–22):** Pirâmide de **tiles XYZ (256×256 PNG/WebP com canal alfa)** via `gdalwarp` + `gdal2tiles`, permitindo zoom centimétrico (~2,6 cm/px) sem travar o navegador.
   - **Preview georreferenciado rápido:** **PNG/WebP otimizado (`2048 px` de largura, ~3–5 MB)** + `.wld` + coordenadas exatas WGS 84 no catálogo, útil para validação local, carregamento instantâneo e fallback offline.

---

## 4. Estratégia Vetorial (GeoJSON)

- **CRS de publicação:** `EPSG:4326` (RFC 7946, `[longitude, latitude]`).
- **Metadados obrigatórios preservados:** `crs_original: "EPSG:31982"`, `data_referencia`, `quinzena`, `fonte_drive`, `data_sincronizacao`.
- **Separação clara entre camadas existentes e planejadas:**
  - **Camadas reais já disponíveis (prontas para publicação após aprovação):**
    1. `limite_obra` (`Assis0412_localizacao_area_levantamento.geojson` — 6,73 ha + `Limite_Area_02.geojson` — 13.177,46 m²)
    2. `areas_intervencao` (`Limite_Area_Escavacao.geojson` — 7.196,63 m² + `Assis0511_Corte_APP_Poligono_Corte.geojson` — 7.776,4 m², corte 9.013,0 m³)
    3. `app_hidrografia` (`APP_Canal_30m`, `APP_dentro_Area_02`, `Leito_Canal_4m`, `Eixo_Canal`)
    4. `curvas_nivel` (`Curvas_MDT_v2_1m_SIRGAS22S`, `Curvas_Area_02_1m`, `Curvas_Area_Escavacao_1m`)
    5. `ponto_projeto` (`Assis0412_localizacao_ponto_projeto.geojson`)
  - **Camadas previstas no modelo de dados (habilitadas assim que vetorizadas no QGIS):**
    - `estruturas.geojson`, `acessos.geojson`, `trechos_executados.geojson`, `evolucao_quinzenal.geojson`.
- **Proibição de dados fictícios:** Áreas (`area_m2`), extensões (`extensao_m`) e volumes (`corte_m3`) exibidos no Dashboard e nos Pop-ups virão exclusivamente de geometrias válidas ou atributos reais do QGIS.

---

## 5. Estrutura do Catálogo de Metadados (`catalog.json`)

Os metadados ficam desacoplados dos arquivos físicos, seguindo os campos obrigatórios:

```json
{
  "projeto": {
    "nome": "Projeto Assis Business",
    "municipio": "Anápolis - GO",
    "crs_original": "EPSG:31982",
    "crs_publicacao": "EPSG:4326",
    "bounds_wgs84": [-48.944106, -16.335136, -48.940485, -16.332299],
    "ultima_sincronizacao": "2026-12-20T20:19:46Z"
  },
  "periodos": [
    {
      "id": "2026-12-04",
      "nome_arquivo": "ortofoto_final.tif",
      "drive_file_id": null,
      "data_referencia": "2026-12-04",
      "ano": 2026,
      "quinzena": "2026-12-Q1",
      "formato": "GeoTIFF -> XYZ Tiles / Web PNG",
      "tamanho": 454443210,
      "crs": "EPSG:31982",
      "bounding_box": [-48.9439576, -16.3350188, -48.9405818, -16.3324895],
      "resolucao": "0.02601 m/px",
      "caminho_arquivo": "2026-12-04/ortofoto_final.tif",
      "arquivo_auxiliar": "ortomosaico_2026-12-04_web.wld",
      "status_validacao": "validado",
      "data_sincronizacao": "2026-12-20T20:19:46Z",
      "observacoes": "PNG Assis04122026.png (13659x10487) diverge do GeoTIFF oficial (13765x10625)."
    }
  ],
  "camadas_vetoriais": [],
  "alertas_sincronizacao": []
}
```

---

## 6. Segurança e Separação Público × Privado

1. **Google Drive permanece privado:** A pasta `04_Projeto Assis_Business` nunca precisa ser tornada pública.
2. **Allowlist de publicação:** Somente arquivos validados (ortomosaicos derivados web, GeoJSONs aprovados e `catalog.json`) são copiados para o armazenamento público. Fotos brutas de drone, vídeos, arquivos `.psx`, `_descartar/` e documentos internos ficam retidos no Drive.
3. **Zero credenciais no código ou frontend:** Tokens/chaves de Service Account (quando a API do Google Drive for ativada na Fase 9) residem apenas em variáveis de ambiente (`.env` ignorado pelo Git / GitHub Secrets).
4. **Integridade:** Cada sincronização grava `sync_log.json` com hashes SHA-256, deduplicação, erros de CRS e geometrias inválidas.

---

## 7. Estrutura de Diretórios do Repositório

```text
Geoportal/
├── src/
│   ├── components/       # UI reutilizável (botões, painéis, badges, popups)
│   ├── pages/            # Visão Geral, Mapa, Evolução, Comparação, Camadas, Docs, Histórico, Config
│   ├── layouts/          # Shell GIS corporativo responsivo (header + sidebar + viewport)
│   ├── services/         # Carregamento do catálogo, validação e cache
│   ├── map/              # Motor MapLibre GL JS (basemaps, rasters, controles, coordenadas)
│   ├── layers/           # Gerenciador de camadas GeoJSON, simbologia, legenda e popups
│   ├── timeline/         # Linha do tempo quinzenal e navegação cronológica
│   ├── comparison/       # Lado a lado, transparência, divisor deslizante e diff vetorial
│   ├── dashboard/        # KPIs gerenciais e cálculos geométricos reais
│   ├── integrations/     # Conector Google Drive (local / API v3 / JSON fallback)
│   ├── geoprocessing/    # Pipeline Python + GDAL/OGR (reprojeção, tiles, validação GeoJSON)
│   ├── types/            # Interfaces TypeScript (Catalog, Period, Layer, SyncLog)
│   └── utils/            # Helpers geoespaciais, formatação de datas/quinzenas e áreas
├── public/               # Assets estáticos leves (logos, favicon, dados públicos de dev)
├── docs/                 # Diagnóstico (Fase 1), Arquitetura (Fase 2), Operação e QGIS
├── tests/                # Testes automatizados + validação espacial MapLibre
├── .env.example
├── .gitignore
└── README.md
```
