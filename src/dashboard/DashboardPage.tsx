import React from 'react';
import {
  CalendarCheck,
  Image as ImageIcon,
  Layers,
  AlertCircle,
  Clock,
  MapPin,
  Ruler,
  Info,
  Map as MapIcon,
  GitCompare,
} from 'lucide-react';
import type { GeoportalCatalog } from '../types/catalog';
import {
  buildFortnightSlots,
  formatAreaHa,
  formatAreaM2,
  formatDateBR,
  formatDateTimeBR,
  formatMeters,
  formatQuinzenaLabel,
} from '../utils/formatters';

interface DashboardPageProps {
  catalog: GeoportalCatalog;
  onNavigate: (tab: 'map' | 'timeline' | 'comparison' | 'layers' | 'history') => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ catalog, onNavigate }) => {
  const realLayers = catalog.camadas_vetoriais.filter((l) => l.quantidade_feicoes > 0);
  const templateLayers = catalog.camadas_vetoriais.filter((l) => l.quantidade_feicoes === 0);
  const slots = buildFortnightSlots(catalog.periodos);
  const missingSlots = slots.filter((s) => !s.periodo).length;
  const totalTiles = catalog.periodos.reduce((acc, p) => acc + (p.tiles_count || 0), 0);
  const ind = catalog.projeto.indicadores_geometria;

  const areaBase = ind.area_levantamento_m2 || 67282.06;
  const geometryBars = [
    {
      label: 'Área Total do Levantamento',
      value: formatAreaM2(ind.area_levantamento_m2),
      sub: formatAreaHa(ind.area_levantamento_m2),
      pct: 100,
      color: 'bg-sky-400',
    },
    {
      label: 'Limite Área 02 (Lote)',
      value: formatAreaM2(ind.area_lote_02_m2),
      sub: formatAreaHa(ind.area_lote_02_m2),
      pct: ind.area_lote_02_m2 ? Math.round((ind.area_lote_02_m2 / areaBase) * 100) : 0,
      color: 'bg-yellow-400',
    },
    {
      label: 'APP Curso d’Água (30 m)',
      value: formatAreaM2(ind.area_app_canal_30m_m2),
      sub: formatAreaHa(ind.area_app_canal_30m_m2),
      pct: ind.area_app_canal_30m_m2 ? Math.round((ind.area_app_canal_30m_m2 / areaBase) * 100) : 0,
      color: 'bg-emerald-400',
    },
    {
      label: 'Polígono de Corte (Volume QGIS: 9.013,0 m³)',
      value: formatAreaM2(ind.area_poligono_corte_m2),
      sub: formatAreaHa(ind.area_poligono_corte_m2),
      pct: ind.area_poligono_corte_m2
        ? Math.round((ind.area_poligono_corte_m2 / areaBase) * 100)
        : 0,
      color: 'bg-red-400',
    },
    {
      label: 'Área de Escavação (Setores 1 a 4)',
      value: formatAreaM2(ind.area_escavacao_m2),
      sub: formatAreaHa(ind.area_escavacao_m2),
      pct: ind.area_escavacao_m2 ? Math.round((ind.area_escavacao_m2 / areaBase) * 100) : 0,
      color: 'bg-orange-400',
    },
    {
      label: 'APP Sobreposta à Área 02',
      value: formatAreaM2(ind.area_app_dentro_area_02_m2),
      sub: formatAreaHa(ind.area_app_dentro_area_02_m2),
      pct: ind.area_app_dentro_area_02_m2
        ? Math.round((ind.area_app_dentro_area_02_m2 / areaBase) * 100)
        : 0,
      color: 'bg-teal-400',
    },
    {
      label: 'Leito do Canal (4 m — Concretado)',
      value: formatAreaM2(ind.area_leito_canal_4m_m2),
      sub: `Eixo: ${formatMeters(ind.extensao_eixo_canal_m)}`,
      pct: ind.area_leito_canal_4m_m2
        ? Math.max(2, Math.round((ind.area_leito_canal_4m_m2 / areaBase) * 100))
        : 0,
      color: 'bg-cyan-400',
    },
  ];

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Hero banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gis-border bg-gradient-to-r from-slate-900 via-gis-surface to-sky-950/40 p-5">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
              <MapPin className="h-3 w-3" />
              <span>{catalog.projeto.municipio} • Portal Público GIS</span>
            </div>
            <h2 className="mt-2 text-2xl font-bold text-white">{catalog.projeto.nome}</h2>
            <p className="mt-1 text-xs text-slate-400">
              Produção cartográfica em <strong>{catalog.projeto.crs_original}</strong> • Publicação
              Web em <strong>{catalog.projeto.crs_publicacao}</strong> • Última sincronização:{' '}
              <strong className="text-slate-200">
                {formatDateTimeBR(catalog.projeto.ultima_sincronizacao)}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow hover:bg-sky-500"
            >
              <MapIcon className="h-4 w-4" />
              Abrir Mapa Interativo
            </button>
            <button
              type="button"
              onClick={() => onNavigate('comparison')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gis-border bg-gis-panel px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <GitCompare className="h-4 w-4 text-sky-400" />
              Comparar Quinzenas
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-gis-border bg-gis-panel p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Períodos Monitorados</span>
              <CalendarCheck className="h-4 w-4 text-sky-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">{catalog.periodos.length}</div>
            <div className="mt-1 text-[11px] text-slate-400">
              {formatDateBR(catalog.periodos[0]?.data_referencia)} a{' '}
              {formatDateBR(catalog.periodos[catalog.periodos.length - 1]?.data_referencia)}
            </div>
          </div>

          <div className="rounded-xl border border-gis-border bg-gis-panel p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Ortomosaicos & Tiles</span>
              <ImageIcon className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">{catalog.periodos.length}</div>
            <div className="mt-1 text-[11px] text-slate-400">
              {totalTiles} tiles XYZ (z15–z20) + 4 Web PNGs
            </div>
          </div>

          <div className="rounded-xl border border-gis-border bg-gis-panel p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Camadas GeoJSON</span>
              <Layers className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">{realLayers.length}</div>
            <div className="mt-1 text-[11px] text-slate-400">
              Validadas em EPSG:4326 (+ {templateLayers.length} templates QGIS)
            </div>
          </div>

          <div className="rounded-xl border border-gis-border bg-gis-panel p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Períodos sem Registros</span>
              <Clock className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-white">{missingSlots}</div>
            <div className="mt-1 text-[11px] text-slate-400">
              {catalog.alertas_sincronizacao.length} registros de auditoria no catálogo
            </div>
          </div>
        </div>

        {/* Methodological guardrail */}
        <div className="flex items-start gap-3 rounded-xl border border-sky-500/30 bg-sky-950/20 p-3.5 text-xs text-sky-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div>
            <strong>Nota Metodológica:</strong> Os indicadores abaixo representam exclusivamente{' '}
            <strong>cobertura cartográfica e medições geométricas reais</strong> calculadas em{' '}
            <code>EPSG:31982</code> a partir das camadas GeoJSON validadas do QGIS. A existência de
            ortomosaicos quinzenais não representa percentual de execução física da obra.
          </div>
        </div>

        {/* Geometry metrics + monitoring history */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Geometric areas & lengths */}
          <div className="rounded-xl border border-gis-border bg-gis-panel p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 text-sky-400" />
                <h3 className="text-sm font-bold text-white">
                  Áreas e Extensões Calculadas de Geometrias Válidas
                </h3>
              </div>
              <span className="font-mono text-[11px] text-slate-400">SIRGAS 2000 / UTM 22S</span>
            </div>
            <div className="space-y-3">
              {geometryBars.map((item) => (
                <div key={item.label}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-200">{item.label}</span>
                    <span className="font-mono text-slate-100">
                      {item.value}{' '}
                      <span className="text-[11px] text-slate-400">({item.sub})</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${Math.min(100, item.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Monitoring history & audit alerts */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Histórico de Campanhas</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('timeline')}
                  className="text-xs font-medium text-sky-400 hover:underline"
                >
                  Ver linha do tempo
                </button>
              </div>
              <div className="space-y-2">
                {catalog.periodos.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-gis-border bg-gis-surface/60 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {formatDateBR(p.data_referencia)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatQuinzenaLabel(p.quinzena)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sky-300">{p.gsd_cm} cm/px</div>
                      <div className="text-[10px] text-emerald-400">{p.tiles_count} tiles</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-gis-border bg-gis-panel p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 text-amber-400" />
                  <h3 className="text-sm font-bold text-white">
                    Auditoria de Integridade ({catalog.alertas_sincronizacao.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="text-xs font-medium text-sky-400 hover:underline"
                >
                  Detalhes
                </button>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                {catalog.alertas_sincronizacao.slice(0, 3).map((a, idx) => (
                  <li
                    key={`${a.arquivo}-${idx}`}
                    className="rounded-lg bg-gis-surface/50 p-2.5 text-[11px]"
                  >
                    <span
                      className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        a.nivel === 'aviso'
                          ? 'bg-amber-500/20 text-amber-300'
                          : a.nivel === 'erro'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-sky-500/20 text-sky-300'
                      }`}
                    >
                      {a.nivel}
                    </span>
                    <span className="text-slate-300">{a.mensagem}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
