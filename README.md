# GEOportal de Monitoramento de Obras — Projeto Assis Business

Geoportal Web público para acompanhamento quinzenal da evolução física e territorial da obra **Projeto Assis Business (Anápolis – GO)**, desenvolvido em **React + TypeScript + Vite + Tailwind CSS + MapLibre GL JS**, com pipeline geoespacial **Python + GDAL/OGR (QGIS)** e sincronização a partir do **Google Drive**.

## Documentação Técnica

- **Fase 1 — Diagnóstico Técnico:** [`docs/FASE1_DIAGNOSTICO.md`](docs/FASE1_DIAGNOSTICO.md)
- **Fase 2 — Arquitetura Definitiva:** [`docs/FASE2_ARQUITETURA.md`](docs/FASE2_ARQUITETURA.md)
- **Fases 3 e 4 — Geoprocessamento e Validação GeoJSON:** [`docs/FASE3_4_GEOPROCESSAMENTO.md`](docs/FASE3_4_GEOPROCESSAMENTO.md)

## Funcionalidades Implementadas

1. **Visão Geral / Dashboard Gerencial:** KPIs reais (4 períodos monitorados, 445 tiles XYZ, 12 camadas GeoJSON validadas + 4 templates), áreas/extensões calculadas em `EPSG:31982` e aviso metodológico separando cobertura cartográfica de execução física.
2. **Mapa Interativo (MapLibre GL JS):** Satélite/Ruas, ortomosaicos quinzenais via tiles XYZ (`z15–z20`) ou Web PNG (`2048 px`), transparência, enquadramento automático, escala métrica, tela cheia, coordenadas dinâmicas, 12 camadas GeoJSON e pop-ups com atributos reais do QGIS.
3. **Evolução Quinzenal:** Linha do tempo cronológica, filtro por ano, reprodução automática, detecção de períodos sem registro e metadados técnicos completos.
4. **Comparação Temporal (4 modos):** Divisor Deslizante (Swipe), Lado a Lado sincronizado, Transparência sobreposta e Comparação de Camadas GeoJSON.
5. **Camadas Geográficas, Documentos, Histórico de Atualizações e Configurações:** Download de GeoJSON, auditoria de integridade (`sync_log.json` e alertas), além de importação manual alternativa de `catalog.json`.

## Execução Local

### 1. Instalar dependências e iniciar o portal em desenvolvimento
```powershell
npm install
npm run dev
```

### 2. Validar tipos, testes e build de produção
```powershell
npm run typecheck
npm test
npm run build
python tests/test_geoprocessing_integrity.py
```

### 3. Sincronizar novas quinzenas a partir do Google Drive (Python + QGIS/GDAL)
```powershell
python src/integrations/sync_google_drive.py
```

## Segurança e Versionamento

- O repositório GitHub armazena exclusivamente código-fonte, documentação, metadados leves e camadas GeoJSON validadas.
- Rasters pesados (`.tif`, ortomosaicos `.png`, tiles `public/data/tiles/` e `public/data/rasters/`), fotos/vídeos brutos de drone e credenciais (`.env`, Service Accounts) são bloqueados via `.gitignore`.
- Nenhum token ou credencial do Google Drive é exposto no frontend.
