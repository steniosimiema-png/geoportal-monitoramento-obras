# Relatório Técnico — Fase 1: Diagnóstico do Ambiente, Google Drive e Arquivos QGIS

**Projeto:** GEOportal de Monitoramento de Obras — **Projeto Assis Business** (Anápolis – GO)  
**Pasta de origem inspecionada:** `G:\Meu Drive\05_Drones_e_Capturas\04_Projeto Assis_Business`  
**Workspace local:** `c:\02_GIS_Geoprocessamento\Geoportal`  
**Data do diagnóstico:** 20/12/2026  

---

## 1. Diagnóstico do Ambiente Local (Antigravity)

| Ferramenta / Recurso | Status | Detalhe Verificado |
| --- | --- | --- |
| **Workspace** | Vazio (recém-inicializado) | `c:\02_GIS_Geoprocessamento\Geoportal` não possuía arquivos nem repositório `.git`. |
| **Git** | Instalado | `git version 2.54.0.windows.1` (`C:\Program Files\Git\cmd\git.exe`). Nenhum remote GitHub conectado ainda. |
| **Python** | Instalado | `Python 3.14.4` (`C:\Users\steni\AppData\Local\Programs\Python\Python314\python.exe`). |
| **QGIS / GDAL / OGR** | Instalado | `QGIS 3.44.15` (além de 3.40.15, 3.44.9, 3.44.13) com `gdalinfo`, `gdalwarp`, `gdal_translate`, `ogrinfo` e `ogr2ogr` em `C:\Program Files\QGIS 3.44.15\bin`. |
| **Google Drive (Local)** | Acessível via Google Drive for Desktop | Montado em `G:\Meu Drive\05_Drones_e_Capturas\04_Projeto Assis_Business`. Nenhum plugin OAuth do Google Drive conectado no Antigravity ainda. |
| **Node.js / npm / pnpm** | **Não encontrado no PATH** | Necessário instalar **Node.js LTS (v20/v22)** para executar o frontend React + TypeScript + Vite nas Fases 3–10 (`winget` está disponível). |
| **GitHub CLI (`gh`)** | Não encontrado | Opcional; `git` padrão atende versionamento e push ao GitHub. |

---

## 2. Estrutura Encontrada no Google Drive

A pasta raiz `04_Projeto Assis_Business` possui **5 diretórios de primeiro nível**:

```text
04_Projeto Assis_Business/
├── 2026-10-21/
│   ├── Assis_2110.png                     (188,79 MB — PNG sem georreferenciamento)
│   ├── Assis_2110Tif.tif                  (426,08 MB — GeoTIFF ortomosaico)
│   ├── ortofoto_final.tif                 (426,08 MB — GeoTIFF idêntico)
│   ├── assis_2110DEM.tif                  (21,45 MB — GeoTIFF MDE)
│   ├── Ortofoto_2110/                     (47 fotos JPG brutas de drone)
│   └── Entrega_Assis_2110/                (2 projetos .qgz, 01_Raster/, 02_Vetores/, 03_Mapas/, _descartar/)
├── 2026-11-05/
│   ├── ortofoto_final.tif                 (408,11 MB — GeoTIFF ortomosaico)
│   ├── Ortofoto/                          (81 fotos JPG brutas de drone)
│   ├── Projeto Shape_Qgis/                (Assis_0511.qgz, 7 .gpkg, 8 .tif, 3 .png de layout/logo, 2 .pdf)
│   └── Assis_05112026/                    (24 JPG, 8 MP4, 1 PDF)
├── 2026-11-23/
│   └── Ortofoto_Assis2311/                (Assis_2311.png 174,83 MB, Assis_2311.tif 420,48 MB, DEM, .psx)
├── 2026-12-04/
│   ├── ortofoto_final.tif                 (433,39 MB — GeoTIFF ortomosaico)
│   ├── Obra_Assis0412/                    (67 JPG, 3 MP4)
│   ├── Ortofoto/                          (Assis04122026.png 202,00 MB, assis04122026Tiff.tif 433,39 MB, DEMs, 2 .psx)
│   └── QGIS_Localizacao/                  (Assis0412_Localizacao.qgz, mapas PNG/PDF, dados/, logos/)
└── vetores_geojson/                       (12 arquivos .geojson já em WGS 84 / CRS84)
```

**Resumo quantitativo (excluindo pastas internas `.files` do Agisoft Metashape):**
- **`.png`:** 11 arquivos
- **`.tif` (GeoTIFF):** 25 arquivos (ortomosaicos, MDE/MDT, declividade, sombreamento, espessura de corte)
- **`.geojson`:** 14 arquivos (12 em `vetores_geojson/` + 2 contextuais IBGE em `2026-12-04/QGIS_Localizacao/dados/`)
- **`.gpkg` (GeoPackage):** 11 arquivos
- **`.qgz` (Projetos QGIS):** 4 arquivos
- **`.tif.aux.xml`:** 16 arquivos auxiliares de estatísticas/metadados de GeoTIFF
- **`.pdf`:** 19 pranchas/mapas
- **`.jpg` / `.mp4` / `.lrf` / `.srt`:** 539 JPGs, 25 MP4s, 4 LRFs, 4 SRTs (capturas brutas de drone)
- **`.psx`:** 4 projetos Agisoft Metashape

---

## 3. Diagnóstico Completo das Imagens PNG (11 arquivos)

| # | Caminho Relativo | Categoria | Dimensões (px) | Tamanho | DPI | Auxiliares (`.pgw`/`.wld`/`.prj`) | Georreferenciado? |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `2026-10-21\Assis_2110.png` | **Ortomosaico PNG** | `12897 × 11443` (RGBA) | 188,79 MB | N/D | Nenhum | **NÃO** |
| 2 | `2026-11-23\Ortofoto_Assis2311\Assis_2311.png` | **Ortomosaico PNG** | `13865 × 11062` (RGBA) | 174,83 MB | N/D | Nenhum | **NÃO** |
| 3 | `2026-12-04\Ortofoto\Assis04122026.png` | **Ortomosaico PNG** | `13659 × 10487` (RGBA) | 202,00 MB | N/D | Nenhum | **NÃO** |
| 4 | `2026-11-05\Projeto Shape_Qgis\Layout_Entrega_Area_Total_A3.png` | Prancha / Layout A3 | `4960 × 3507` (RGBA) | 6,29 MB | 300 | Nenhum | NÃO (prancha de impressão) |
| 5 | `2026-11-05\Projeto Shape_Qgis\Layout_Entrega_MDT_Total_A3.png` | Prancha / Layout A3 | `4960 × 3507` (RGBA) | 2,17 MB | 300 | Nenhum | NÃO (prancha de impressão) |
| 6 | `2026-12-04\QGIS_Localizacao\Mapa_Localizacao_Assis0412.png` | Mapa de Localização | `3507 × 2480` (RGBA) | 10,12 MB | 300 | Nenhum | NÃO (prancha de impressão) |
| 7 | `2026-12-04\QGIS_Localizacao\preview.png` | Prévia de Layout | `1322 × 935` (RGBA) | 1,57 MB | 80 | Nenhum | NÃO (prévia) |
| 8 | `2026-10-21\Entrega_Assis_2110\_descartar\_previa.png` | Prévia descartada | `992 × 701` (RGBA) | 627,70 KB | 60 | Nenhum | NÃO (`_descartar`) |
| 9 | `2026-11-05\Projeto Shape_Qgis\Logo_Assis.png` | Logotipo | `1673 × 495` (RGB) | 38,54 KB | N/D | Nenhum | N/A |
| 10 | `2026-12-04\QGIS_Localizacao\logos\logo_assis.png` | Logotipo | `1681 × 503` (RGBA) | 48,43 KB | N/D | Nenhum | N/A |
| 11 | `2026-12-04\QGIS_Localizacao\logos\logo_dronesemapas.png` | Logotipo | `1532 × 1532` (RGBA) | 2,30 MB | N/D | Nenhum | N/A |

### Achados Críticos sobre os PNGs

1. **Zero arquivos auxiliares para PNG:** Não existe nenhum `.pgw`, `.wld`, `.prj`, `.jgw`, `.tfw` ou `.png.aux.xml` em toda a árvore de diretórios.
2. **Nenhum PNG possui georreferenciamento embutido:** Todos os 11 PNGs retornaram `geoTransform = null`, `has_crs = false` e `gcps = 0` no `gdalinfo`.
3. **Ausência de ortomosaico PNG na campanha `2026-11-05`:** Apenas os layouts A3 existem em PNG nessa pasta, mas o ortomosaico completo existe em GeoTIFF (`2026-11-05\ortofoto_final.tif` = `Ortomosaico_SIRGAS22S.tif`).
4. **Correspondência direta com GeoTIFFs georreferenciados (3 de 4 datas):**
   - `2026-10-21`: `Assis_2110.png` (`12897 × 11443`) tem **dimensões idênticas pixel-a-pixel** a `Assis_2110Tif.tif` / `ortofoto_final.tif` (`12897 × 11443`, `EPSG:31982`, GSD `2,61 cm/px`).
   - `2026-11-23`: `Assis_2311.png` (`13865 × 11062`) tem **dimensões idênticas pixel-a-pixel** a `Assis_2311.tif` (`13865 × 11062`, `EPSG:31982`, GSD `2,65 cm/px`).
   - `2026-11-05`: Existe `ortofoto_final.tif` (`13972 × 10940`, `EPSG:31982`, GSD `2,75 cm/px`).
5. **ALERTA DE DIVERGÊNCIA EM `2026-12-04`:**
   - `2026-12-04\Ortofoto\Assis04122026.png` possui **`13659 × 10487 px`**.
   - `2026-12-04\ortofoto_final.tif` (= `Ortofoto\assis04122026Tiff.tif`, usado no projeto QGIS `Assis0412_Localizacao.qgz`) possui **`13765 × 10625 px`** (diferença de 106 × 138 pixels, possivelmente gerados em exportações distintas de `Assis0412.psx` vs. `Assis04122026.psx`).
   - **Regra técnica aplicada:** **NÃO** associar o World File do GeoTIFF ao `Assis04122026.png` por cópia direta (causaria deslocamento espacial). Para a publicação georreferenciada, utilizar `2026-12-04\ortofoto_final.tif` como fonte georreferenciada validada (ou gerar PNG + PGW diretamente no QGIS/GDAL a partir desse GeoTIFF), preservando o PNG original intacto no Google Drive.
6. **Peso proibitivo dos PNGs brutos para navegador:** Os ortomosaicos PNG têm **175 a 202 MB** e **~143–153 megapixels** cada. Carregá-los diretamente via `<image>` no MapLibre GL JS causaria lentidão severa ou travamento em celulares/tablets. A estratégia recomendada é gerar derivados web otimizados (pirâmide de tiles XYZ/WebP/PNG + PNG georreferenciado redimensionado para preview/comparação) preservando os arquivos originais no Drive.

---

## 4. Datas de Referência, Quinzenas e Alinhamento Espacial

Todas as 4 campanhas cobrem a **mesma obra** (Projeto Assis Business, Anápolis – GO, centro aproximado `-48.942344°, -16.333814°`):

| Data de Referência | Quinzena | Intervalo | Ortomosaico Georreferenciado (Fonte Validada) | Dimensões (px) | GSD (cm/px) | BBox WGS84 `[W, S, E, N]` |
| --- | --- | --- | --- | --- | --- | --- |
| **2026-10-21** | `2026-10-Q2` | Base (D0) | `2026-10-21\ortofoto_final.tif` | `12897 × 11443` | 2,61 cm | `[-48.944044, -16.335027, -48.940867, -16.332299]` |
| **2026-11-05** | `2026-11-Q1` | +15 dias | `2026-11-05\ortofoto_final.tif` | `13972 × 10940` | 2,75 cm | `[-48.944106, -16.335136, -48.940485, -16.332384]` |
| **2026-11-23** | `2026-11-Q2` | +18 dias | `2026-11-23\Ortofoto_Assis2311\Assis_2311.tif` | `13865 × 11062` | 2,65 cm | `[-48.944003, -16.335095, -48.940531, -16.332408]` |
| **2026-12-04** | `2026-12-Q1` | +11 dias | `2026-12-04\ortofoto_final.tif` | `13765 × 10625` | 2,60 cm | `[-48.943958, -16.335019, -48.940582, -16.332490]` |

- **Interseção comum validada (UTM SIRGAS 2000 22S):** `719651.666 E – 719979.213 E` × `8192897.341 N – 8193173.685 N` → **327,55 m × 276,34 m (~9,05 ha)**.
- **Conclusão espacial:** As 4 campanhas sobrepõem-se na mesma área geográfica e **podem ser comparadas diretamente** após reprojeção padronizada (EPSG:31982 → EPSG:3857/4326). Pequenas diferenças de recorte nas bordas (~6 a 40 m) são normais entre voos e são absorvidas automaticamente pelo georreferenciamento.

---

## 5. Sistema de Referência de Coordenadas (CRS) Identificado

- **CRS oficial de produção (QGIS, Metashape, GeoTIFFs e GeoPackages):** **`EPSG:31982` — SIRGAS 2000 / UTM zone 22S** (unidade: metros).
  - *Nota técnica:* Os GeoTIFFs exportados pelo Agisoft Metashape armazenam `EPSG:31982` encapsulado em `BOUNDCRS[PROJCRS["SIRGAS 2000 / UTM zone 22S", ...], TOWGS84]`. O GDAL/QGIS lê corretamente como SIRGAS 2000 / UTM 22S; no pipeline GDAL fixamos explicitamente `-s_srs EPSG:31982` para eliminar ambiguidades.
- **Exceção detectada:** `2026-12-04\Ortofoto\assis04122026.tif` (DEM Float32) está em **`EPSG:4326`** (WGS 84 geográfico), enquanto `assis04122026tifff.tif` (também DEM Float32) está em `EPSG:31982`.
- **Camadas contextuais IBGE (`uf_brasil`, `municipios_go`):** `EPSG:4674` (SIRGAS 2000 geográfico).
- **GeoJSONs em `vetores_geojson/`:** **`urn:ogc:def:crs:OGC:1.3:CRS84`** (equivalente a `EPSG:4326`, ordem `[longitude, latitude]`, conforme RFC 7946 — prontos para MapLibre GL JS).

---

## 6. Inventário Vetorial (GeoJSON, GeoPackage e Projetos QGIS)

### 6.1 Projetos QGIS encontrados (4)
1. `2026-10-21\Entrega_Assis_2110\Assis_2110_Entrega.qgz` (`EPSG:31982`, 5 camadas: Ortomosaico, MDE, Sombreamento, Declividade 1 m, Curvas de nível 1 m)
2. `2026-10-21\Entrega_Assis_2110\Assis_2110_Entrega_sem_curvas.qgz` (`EPSG:31982`, 4 camadas raster)
3. `2026-11-05\Projeto Shape_Qgis\Assis_0511.qgz` (`EPSG:31982`, 13 camadas: Ortomosaicos Total/Área 02, MDTs, Espessura de Corte, Curvas 1 m, Limite Área 02, Polígono Corte, APP Canal 30 m, APP dentro Área 02, Leito Canal 4 m, Eixo Canal)
4. `2026-12-04\QGIS_Localizacao\Assis0412_Localizacao.qgz` (`EPSG:31982`, 10 camadas: Área do levantamento, Ponto do projeto, Ortomosaico 04/12, limites IBGE GO/Anápolis, Google Satélite, OSM)

*(Obs.: `2026-11-05\Projeto Shape_Qgis\Escavacao_DWG.gpkg` foi inspecionado via `ogrinfo` e possui **0 feições geométricas** — não contém dados vetorizados utilizáveis.)*

### 6.2 Arquivos GeoJSON existentes em `vetores_geojson/` (12 arquivos — todos em WGS 84 / CRS84)

| Arquivo GeoJSON | Geometria | Feições | Atributos Reais | Mapeamento no Geoportal |
| --- | --- | --- | --- | --- |
| `Assis0412_localizacao_area_levantamento.geojson` | Polygon | 1 | `nome: "Assis 0412"`, `area_ha: 6.73` | **`limite_obra.geojson`** (perímetro de levantamento) |
| `Limite_Area_02.geojson` | Polygon | 1 | `nome: "Area 02"`, `area_m2: 13177.46`, `area_planta: 13658.52` | **`limite_obra.geojson`** (lote / Área 02) |
| `Limite_Area_Escavacao.geojson` | Polygon | 1 | `nome: "Area de escavacao - Setores 1 a 4 (Area 02)"`, `area_m2: 7196.63` | **`areas_intervencao.geojson`** |
| `Assis0511_Corte_APP_Poligono_Corte.geojson` | Polygon | 1 | `area_m2: 7776.4`, `corte_m3: 9013.0` | **`areas_intervencao.geojson`** (corte/terraplenagem) |
| `Assis0511_Corte_APP_APP_Canal_30m.geojson` | MultiPolygon | 1 | `nome`, `area_m2: 11427.7`, `obs` | Camada ambiental (APP 30 m) |
| `Assis0511_Corte_APP_APP_dentro_Area_02.geojson` | MultiPolygon | 1 | `nome`, `area_m2: 5243.5` | Camada ambiental (sobreposição APP × Área 02) |
| `Assis0511_Corte_APP_Leito_Canal_4m.geojson` | Polygon | 1 | `nome`, `area_m2: 761.8`, `obs: "canal concretado"` | Hidrografia / **`estruturas.geojson`** (canal concretado) |
| `Assis0511_Corte_APP_Eixo_Canal.geojson` | LineString | 1 | *(sem atributos)* | Hidrografia (eixo do canal) |
| `Assis0412_localizacao_ponto_projeto.geojson` | Point | 1 | *(sem atributos)* | Ponto de referência da obra |
| `Curvas_MDT_v2_1m_SIRGAS22S.geojson` | LineString | 637 | `ELEVATION`, `LAYER`, `NAME` | Topografia — curvas de nível 1 m (total) |
| `Curvas_Area_02_1m.geojson` | MultiLineString | 95 | `id`, `ELEVATION`, `LAYER`, `NAME` | Topografia — curvas 1 m (Área 02) |
| `Curvas_Area_Escavacao_1m.geojson` | MultiLineString | 12 | `id`, `ELEVATION`, `LAYER`, `NAME` | Topografia — curvas 1 m (Escavação) |

### 6.3 Lacunas de Camadas e Elementos Vetorizáveis no QGIS

Das 6 camadas-alvo da Seção 4:
- **Já existentes com dados reais:** `limite_obra`, `areas_intervencao`, além de camadas ricas de **APP / Hidrografia** e **Curvas de Nível 1 m**.
- **Ainda inexistentes como vetores (não serão inventadas):**
  - `estruturas.geojson` (além do canal concretado existente, galpões/fundações/muros podem ser vetorizados no QGIS)
  - `acessos.geojson` (vias externas, acessos de obra e pistas internas visíveis nos ortomosaicos)
  - `trechos_executados.geojson` (setores efetivamente executados por etapa)
  - `evolucao_quinzenal.geojson` (polígonos de avanço de terraplenagem/escavação comparando 21/10 → 05/11 → 23/11 → 04/12 no QGIS)

---

## 7. Problemas de Compatibilidade e Duplicidades Detectadas

1. **Duplicidade de arquivos pesados no Drive:**
   - `2026-10-21`: 3 cópias idênticas de 426,08 MB (`Assis_2110Tif.tif`, `ortofoto_final.tif`, `Entrega_Assis_2110\01_Raster\Ortomosaico_Assis_2110.tif`).
   - `2026-11-05`: 2 cópias idênticas de 408,11 MB (`ortofoto_final.tif` e `Projeto Shape_Qgis\Ortomosaico_SIRGAS22S.tif`).
   - `2026-12-04`: 2 cópias idênticas de 433,39 MB (`ortofoto_final.tif` e `Ortofoto\assis04122026Tiff.tif`).
   - O módulo de sincronização deverá usar hash/dimensão/regra de arquivo canônico para deduplicação automática.
2. **Nomenclatura heterogênea entre datas:**
   - `2026-10-21`, `2026-11-05` e `2026-12-04` possuem `ortofoto_final.tif` na raiz da data; `2026-11-23` guarda o ortomosaico em `Ortofoto_Assis2311\Assis_2311.tif`.
3. **Divergência de dimensões PNG × GeoTIFF em `2026-12-04`** (detalhada na Seção 3).
4. **Arquivos privados / brutos na mesma árvore:** Fotos brutas de drone (`539 JPGs`), vídeos (`25 MP4s`), projetos Metashape (`.psx`) e pasta `_descartar/` **não devem** ser publicados no portal público.

---

## 8. Validação Espacial Executada (Primeiro Teste Real)

Foi executado o script [`src/geoprocessing/validate_and_prepare_test.py`](file:///c:/02_GIS_Geoprocessamento/Geoportal/src/geoprocessing/validate_and_prepare_test.py) utilizando GDAL 3.x (QGIS 3.44.15):

- **Imagem gerada (a partir de `2026-12-04\ortofoto_final.tif`):** `tests/spatial_validation/data/ortomosaico_2026-12-04_web.png` (`2048 × 1599 px`, `5,26 MB`, reprojetada de `EPSG:31982` → `EPSG:3857` + World File `.wld`).
- **Coordenadas exatas de canto (WGS 84) para MapLibre GL JS:**
  - NW: `[-48.9439576, -16.3324895]` | NE: `[-48.9405819, -16.3324895]`
  - SE: `[-48.9405819, -16.3350187]` | SW: `[-48.9439576, -16.3350187]`
- **Camadas GeoJSON validadas (8 camadas reais):** `limite_levantamento`, `limite_area_02`, `limite_area_escavacao`, `poligono_corte`, `app_canal_30m`, `leito_canal_4m`, `eixo_canal`, `ponto_projeto`.
- **Visualizador de validação MapLibre GL JS:** [`tests/spatial_validation/index.html`](file:///c:/02_GIS_Geoprocessamento/Geoportal/tests/spatial_validation/index.html).
