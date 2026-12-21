# Relatório Técnico — Fases 3 e 4: Geoprocessamento de Ortomosaicos e Validação GeoJSON

**Projeto:** GEOportal de Monitoramento de Obras — Projeto Assis Business (Anápolis – GO)

---

## Fase 3 — Preparação dos Ortomosaicos Georreferenciados

Pipeline: [`src/geoprocessing/prepare_rasters.py`](../src/geoprocessing/prepare_rasters.py)  
Fonte: 4 arquivos canônicos `YYYY-MM-DD/ortofoto_final.tif` em `EPSG:31982` (preservados intactos no Google Drive).

| Data | Quinzena | Drive File ID | GSD | Web PNG (`2048 px`) | Tiles XYZ (`z15–z20`) | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `2026-10-21` | `2026-10-Q2` | `1mGeQT3G-AXA4FoeGxzlP3JBniwga4ELI` | 2,61 cm/px | 5,55 MB + `.wld` | 108 tiles | Validado |
| `2026-11-05` | `2026-11-Q1` | `1R6OZqAQ-uGo_nAG4FqggvGWKMud7HtML` | 2,75 cm/px | 4,79 MB + `.wld` | 116 tiles | Validado |
| `2026-11-23` | `2026-11-Q2` | `1bjOECVT7Oh5MmZBsOMigMxRE2LnKjFVm` | 2,65 cm/px | 4,97 MB + `.wld` | 111 tiles | Validado |
| `2026-12-04` | `2026-12-Q1` | `1G4FssXw-zWL4jTGbUHfubkI3DLnPK29G` | 2,60 cm/px | 5,26 MB + `.wld` | 110 tiles | Validado |

- **Total de derivados web:** 445 tiles XYZ + 4 Web PNGs georreferenciados (~20,6 MB total vs. ~1,77 GB dos 4 GeoTIFFs brutos).
- **Interseção comum validada (SIRGAS 2000 / UTM 22S):** `327,55 m × 276,34 m` (~`9,05 ha`).
- **Auditoria automática (9 alertas registrados no catálogo):** duplicatas de 408–433 MB ignoradas automaticamente, divergência dimensional de `Assis04122026.png` sinalizada sem sobrescrever nada, e ausência de ortomosaico PNG em `2026-11-05` documentada.

---

## Fase 4 — Geração e Validação das Camadas GeoJSON

Pipeline: [`src/geoprocessing/prepare_vectors.py`](../src/geoprocessing/prepare_vectors.py)  
Padrão de publicação: **GeoJSON RFC 7946 (`EPSG:4326`)**, preservando `crs_original: "EPSG:31982"`, todos os atributos reais do QGIS e métricas geométricas calculadas em UTM 22S.

### 12 Camadas Reais Validadas (`public/data/vectors/`)

| Camada | Geometria | Feições | Área / Extensão Real (`EPSG:31982`) |
| --- | --- | --- | --- |
| `limite_obra.geojson` | Polygon | 1 | `67.282,06 m²` (6,73 ha) |
| `limite_area_02.geojson` | Polygon | 1 | `13.177,46 m²` |
| `areas_intervencao.geojson` | Polygon | 1 | `7.196,63 m²` |
| `poligono_corte.geojson` | Polygon | 1 | `7.776,36 m²` (corte QGIS: `9.013,0 m³`) |
| `app_canal_30m.geojson` | MultiPolygon | 1 | `11.427,67 m²` *(auto-interseção corrigida via `MakeValid`)* |
| `app_dentro_area_02.geojson` | MultiPolygon | 1 | `5.243,49 m²` *(auto-interseção corrigida via `MakeValid`)* |
| `leito_canal_4m.geojson` | Polygon | 1 | `761,84 m²` (canal concretado) |
| `eixo_canal.geojson` | LineString | 1 | `190,46 m` |
| `ponto_projeto.geojson` | Point | 1 | Referência pontual da obra |
| `curvas_nivel_total_1m.geojson` | LineString | 637 | `6.871,56 m` |
| `curvas_nivel_area_02_1m.geojson` | MultiLineString | 95 | `1.570,47 m` |
| `curvas_nivel_escavacao_1m.geojson` | MultiLineString | 12 | `595,29 m` |

### 4 Camadas Templates (Sem Dados Fictícios)
- `estruturas.geojson`, `acessos.geojson`, `trechos_executados.geojson`, `evolucao_quinzenal.geojson`: criadas como `FeatureCollection` válidas com `0` feições e status `pendente_vetorizacao`, prontas para receber vetorização real no QGIS.

---

## Catálogo e Testes Executados

- Catálogo unificado: [`public/data/catalog.json`](../public/data/catalog.json) + histórico [`public/data/sync_log.json`](../public/data/sync_log.json).
- Suíte automatizada: [`tests/test_geoprocessing_integrity.py`](../tests/test_geoprocessing_integrity.py) (**5/5 testes aprovados**).
- Prévia interativa dos 4 períodos (sem Node.js):
  ```powershell
  python -m http.server 8080 --directory public
  ```
  Abrir `http://localhost:8080/preview_fase3_4.html`.
