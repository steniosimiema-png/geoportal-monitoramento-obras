import React, { useState } from 'react';
import { Download, CheckCircle2, Clock, Layers } from 'lucide-react';
import type { GeoportalCatalog } from '../types/catalog';
import { formatAreaM2, formatBytes, formatDateBR, formatMeters } from '../utils/formatters';
import { resolvePublicAssetUrl } from '../services/catalogService';

interface LayersCatalogPageProps {
  catalog: GeoportalCatalog;
}

export const LayersCatalogPage: React.FC<LayersCatalogPageProps> = ({ catalog }) => {
  const [filter, setFilter] = useState<'all' | 'real' | 'pending'>('all');

  const items = catalog.camadas_vetoriais.filter((l) => {
    if (filter === 'real') return l.quantidade_feicoes > 0;
    if (filter === 'pending') return l.quantidade_feicoes === 0;
    return true;
  });

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white">Camadas Geográficas (GeoJSON)</h2>
            <p className="mt-1 text-sm text-slate-400">
              Inventário completo das camadas vetoriais publicadas em <code>EPSG:4326</code> com
              CRS original <code>EPSG:31982</code> preservado nos metadados.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Todas (${catalog.camadas_vetoriais.length})` },
                {
                  id: 'real',
                  label: `Publicadas (${catalog.camadas_vetoriais.filter((l) => l.quantidade_feicoes > 0).length})`,
                },
                {
                  id: 'pending',
                  label: `Templates QGIS (${catalog.camadas_vetoriais.filter((l) => l.quantidade_feicoes === 0).length})`,
                },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilter(btn.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  filter === btn.id
                    ? 'border-sky-400 bg-sky-500/20 text-white'
                    : 'border-gis-border bg-gis-panel text-slate-400 hover:text-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gis-border bg-gis-panel">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gis-border bg-gis-surface/80 text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Camada</th>
                <th className="px-4 py-3">Geometria / Feições</th>
                <th className="px-4 py-3">Área / Extensão (UTM 22S)</th>
                <th className="px-4 py-3">Referência</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gis-border">
              {items.map((l) => (
                <tr key={l.id} className="hover:bg-gis-surface/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-sm border border-white/30"
                        style={{ backgroundColor: l.cor_sugerida }}
                      />
                      <div>
                        <div className="font-semibold text-white">{l.nome}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {l.arquivo_geojson} ({formatBytes(l.tamanho_bytes)})
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    <div>{l.geometria}</div>
                    <div className="text-[11px] text-slate-400">{l.quantidade_feicoes} feições</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-200">
                    {l.area_total_m2_calc
                      ? formatAreaM2(l.area_total_m2_calc)
                      : l.extensao_total_m_calc
                        ? formatMeters(l.extensao_total_m_calc)
                        : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    <div>{formatDateBR(l.data_referencia)}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {l.crs_original} → {l.crs_publicacao}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {l.quantidade_feicoes > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Validado
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                        <Clock className="h-3 w-3" />
                        Aguardando QGIS
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <a
                      href={resolvePublicAssetUrl(l.arquivo_geojson)}
                      download={`${l.id}.geojson`}
                      className="inline-flex items-center gap-1 rounded-md border border-gis-border bg-gis-surface px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-800"
                    >
                      <Download className="h-3 w-3" />
                      GeoJSON
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-gis-border bg-gis-surface/40 p-3.5 text-xs text-slate-400">
          <Layers className="h-4 w-4 shrink-0 text-sky-400" />
          <span>
            As 4 camadas template (<code>estruturas.geojson</code>, <code>acessos.geojson</code>,{' '}
            <code>trechos_executados.geojson</code> e <code>evolucao_quinzenal.geojson</code>) não
            contêm geometrias fictícias e serão populadas automaticamente assim que forem exportadas
            do QGIS para <code>vetores_geojson/</code>.
          </span>
        </div>
      </div>
    </div>
  );
};
