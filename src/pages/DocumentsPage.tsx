import React from 'react';
import { FileText, Compass, ShieldCheck, Layers } from 'lucide-react';
import type { GeoportalCatalog } from '../types/catalog';
import { formatDateBR } from '../utils/formatters';

interface DocumentsPageProps {
  catalog: GeoportalCatalog;
}

export const DocumentsPage: React.FC<DocumentsPageProps> = ({ catalog }) => {
  const deliverables = [
    {
      date: '2026-10-21',
      qgis: 'Assis_2110_Entrega.qgz',
      produtos: 'Ortomosaico (GSD 2,61 cm), MDE, Sombreamento, Declividade, Curvas 1 m e Plantas A3 (01, 02 e 03).',
    },
    {
      date: '2026-11-05',
      qgis: 'Assis_0511.qgz',
      produtos: 'Ortomosaico Total/Área 02, MDT Ground v2, Espessura de Corte (9.013 m³), APP Canal 30 m, Leito 4 m, Curvas 1 m e Planta A3.',
    },
    {
      date: '2026-11-23',
      qgis: 'Projeto Metashape Assis_2311.psx',
      produtos: 'Ortomosaico (GSD 2,65 cm) e DEM em EPSG:31982.',
    },
    {
      date: '2026-12-04',
      qgis: 'Assis0412_Localizacao.qgz',
      produtos: 'Ortomosaico (GSD 2,60 cm), Mapa de Localização A3/A4, Área do Levantamento (6,73 ha) e Ponto do Projeto.',
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h2 className="text-xl font-bold text-white">Documentos e Referência Cartográfica</h2>
          <p className="mt-1 text-sm text-slate-400">
            Rastreabilidade dos projetos QGIS, entregáveis técnicos e padrões cartográficos do{' '}
            {catalog.projeto.nome}.
          </p>
        </div>

        {/* Technical specs */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
              <Compass className="h-4 w-4 text-sky-400" />
              <span>Parâmetros Geodésicos Oficiais</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300">
              <li>
                <strong>CRS de Produção (QGIS / Metashape):</strong>{' '}
                <code>EPSG:31982</code> — SIRGAS 2000 / UTM zone 22S
              </li>
              <li>
                <strong>CRS de Publicação Web (GeoJSON):</strong>{' '}
                <code>EPSG:4326</code> (WGS 84, RFC 7946)
              </li>
              <li>
                <strong>Projeção Raster Web (Tiles XYZ):</strong>{' '}
                <code>EPSG:3857</code> (Web Mercator, níveis z15–z20)
              </li>
              <li>
                <strong>Abrangência validada (WGS 84):</strong>{' '}
                <code className="text-[11px]">
                  [{catalog.projeto.bounds_wgs84.map((v) => v.toFixed(5)).join(', ')}]
                </code>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>Política Público × Privado</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              O repositório original no Google Drive (<code>04_Projeto Assis_Business</code>) permanece
              privado. Este portal público disponibiliza exclusivamente derivados cartográficos
              autorizados (tiles XYZ, previews otimizados, camadas GeoJSON validadas e catálogo de
              metadados), mantendo fotos brutas de drone, vídeos e projetos internos restritos.
            </p>
          </div>
        </div>

        {/* Deliverables table */}
        <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
            <FileText className="h-4 w-4 text-sky-400" />
            <span>Entregáveis Cartográficos por Campanha</span>
          </div>
          <div className="space-y-3">
            {deliverables.map((d) => (
              <div
                key={d.date}
                className="rounded-lg border border-gis-border bg-gis-surface/60 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">{formatDateBR(d.date)}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                    {d.qgis}
                  </span>
                </div>
                <p className="mt-1.5 text-slate-300">{d.produtos}</p>
              </div>
            ))}
          </div>
        </div>

        {/* QGIS vectorization guide */}
        <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
            <Layers className="h-4 w-4 text-amber-400" />
            <span>Procedimento para Novas Camadas Vetoriais (QGIS → Portal)</span>
          </div>
          <ol className="list-decimal space-y-1.5 pl-5 text-xs text-slate-300">
            <li>
              Digitalize feições reais no QGIS sobre o ortomosaico da quinzena em{' '}
              <code>EPSG:31982</code> (ex.: <code>estruturas</code>, <code>acessos</code>,{' '}
              <code>trechos_executados</code> ou <code>evolucao_quinzenal</code>).
            </li>
            <li>
              Preencha atributos reais (<code>nome</code>, <code>categoria</code>,{' '}
              <code>data_referencia</code>, <code>quinzena</code>, <code>status</code>,{' '}
              <code>descricao</code>, <code>observacoes</code>).
            </li>
            <li>
              Exporte como GeoJSON (<code>EPSG:4326</code>) para a pasta{' '}
              <code>vetores_geojson/</code> no Google Drive e execute{' '}
              <code>python src/integrations/sync_google_drive.py</code>.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};
