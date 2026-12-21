import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Map as MapIcon,
  GitCompare,
  Layers,
  HardDrive,
} from 'lucide-react';
import type { GeoportalCatalog, RasterPeriodItem } from '../types/catalog';
import {
  buildFortnightSlots,
  formatBytes,
  formatDateBR,
  formatQuinzenaLabel,
} from '../utils/formatters';
import { getBestPreviewPath, resolvePublicAssetUrl } from '../services/catalogService';

interface TimelinePageProps {
  catalog: GeoportalCatalog;
  activePeriodId: string;
  onSelectPeriod: (periodId: string) => void;
  onOpenInMap: (periodId: string) => void;
  onComparePeriod: (periodId: string) => void;
}

export const TimelinePage: React.FC<TimelinePageProps> = ({
  catalog,
  activePeriodId,
  onSelectPeriod,
  onOpenInMap,
  onComparePeriod,
}) => {
  const years = useMemo(
    () => Array.from(new Set(catalog.periodos.map((p) => p.ano))).sort(),
    [catalog.periodos]
  );
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');

  const slots = useMemo(() => {
    const all = buildFortnightSlots(catalog.periodos);
    return selectedYear === 'all' ? all : all.filter((s) => s.ano === selectedYear);
  }, [catalog.periodos, selectedYear]);

  const missingCount = slots.filter((s) => !s.periodo).length;
  const selectedPeriod: RasterPeriodItem | undefined =
    catalog.periodos.find((p) => p.id === activePeriodId) ??
    catalog.periodos[catalog.periodos.length - 1];

  const periodVectors = useMemo(() => {
    if (!selectedPeriod) return [];
    return catalog.camadas_vetoriais.filter(
      (l) => l.quantidade_feicoes > 0 && l.data_referencia === selectedPeriod.data_referencia
    );
  }, [catalog.camadas_vetoriais, selectedPeriod]);

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">Evolução Quinzenal</h2>
            <p className="mt-1 text-sm text-slate-400">
              Histórico cronológico dos levantamentos aerofotogramétricos em {catalog.projeto.nome}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Ano:</span>
            <select
              value={selectedYear}
              onChange={(e) =>
                setSelectedYear(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="rounded-lg border border-gis-border bg-gis-surface px-3 py-1.5 text-xs font-medium text-slate-100"
            >
              <option value="all">Todos ({years.join(', ')})</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-gis-border bg-gis-panel p-4">
            <div className="text-xs text-slate-400">Campanhas Validadas</div>
            <div className="mt-1 text-2xl font-bold text-sky-400">{catalog.periodos.length}</div>
            <div className="mt-0.5 text-[11px] text-slate-400">Ortomosaicos em EPSG:31982</div>
          </div>
          <div className="rounded-xl border border-gis-border bg-gis-panel p-4">
            <div className="text-xs text-slate-400">Quinzenas sem Registro no Intervalo</div>
            <div className="mt-1 text-2xl font-bold text-emerald-400">{missingCount}</div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {missingCount === 0
                ? 'Cobertura contínua entre Out/2026 e Dez/2026'
                : 'Intervalos sinalizados abaixo na linha do tempo'}
            </div>
          </div>
          <div className="rounded-xl border border-gis-border bg-gis-panel p-4">
            <div className="text-xs text-slate-400">Resolução Espacial (GSD)</div>
            <div className="mt-1 text-2xl font-bold text-white">2,60 – 2,75 cm</div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              Sobreposição comum validada: {catalog.projeto.intersecao_comum_utm22s?.area_aprox_ha ?? '—'} ha
            </div>
          </div>
        </div>

        {/* Chronological cards + detail */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {slots.map((slot) => {
              const p = slot.periodo;
              if (!p) {
                return (
                  <div
                    key={slot.quinzena}
                    className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-4 text-slate-400"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{slot.label}</span>
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">
                        Sem imagem
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Nenhum ortomosaico registrado para esta quinzena.
                    </p>
                  </div>
                );
              }

              const active = p.id === selectedPeriod?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPeriod(p.id)}
                  className={`w-full rounded-xl border p-4 text-left transition ${
                    active
                      ? 'border-sky-400 bg-sky-950/40 shadow-lg shadow-sky-950/40'
                      : 'border-gis-border bg-gis-panel hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-sky-400" />
                      <span className="text-sm font-bold text-white">
                        {formatDateBR(p.data_referencia)}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Validado
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-sky-300">
                    {formatQuinzenaLabel(p.quinzena)} ({p.quinzena})
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                    <span>GSD: {p.gsd_cm} cm/px</span>
                    <span>Tiles: {p.tiles_count}</span>
                    <span>Original: {formatBytes(p.tamanho)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected period detailed metadata */}
          {selectedPeriod && (
            <div className="rounded-xl border border-gis-border bg-gis-panel p-5 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gis-border pb-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                    {formatQuinzenaLabel(selectedPeriod.quinzena)}
                  </span>
                  <h3 className="mt-0.5 text-lg font-bold text-white">
                    Levantamento de {formatDateBR(selectedPeriod.data_referencia)}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-slate-400">
                    {selectedPeriod.caminho_arquivo}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenInMap(selectedPeriod.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                    Abrir no Mapa
                  </button>
                  <button
                    type="button"
                    onClick={() => onComparePeriod(selectedPeriod.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-gis-border bg-gis-surface px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
                  >
                    <GitCompare className="h-3.5 w-3.5 text-sky-400" />
                    Comparar Período
                  </button>
                </div>
              </div>

              {/* Preview thumbnail */}
              {getBestPreviewPath(selectedPeriod) && (
                <div className="mt-4 overflow-hidden rounded-lg border border-gis-border bg-slate-950">
                  <img
                    src={resolvePublicAssetUrl(getBestPreviewPath(selectedPeriod)!)}
                    alt={`Ortomosaico ${selectedPeriod.data_referencia}`}
                    className="max-h-64 w-full object-contain"
                    loading="lazy"
                  />
                </div>
              )}

              {/* Technical metadata grid */}
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div className="rounded-lg bg-gis-surface/60 p-2.5">
                  <div className="text-slate-400">CRS Original</div>
                  <div className="mt-0.5 font-mono font-semibold text-white">
                    {selectedPeriod.crs}
                  </div>
                </div>
                <div className="rounded-lg bg-gis-surface/60 p-2.5">
                  <div className="text-slate-400">Resolução (GSD)</div>
                  <div className="mt-0.5 font-mono font-semibold text-white">
                    {selectedPeriod.gsd_cm} cm/px
                  </div>
                </div>
                <div className="rounded-lg bg-gis-surface/60 p-2.5">
                  <div className="text-slate-400">Dimensões Originais</div>
                  <div className="mt-0.5 font-mono font-semibold text-white">
                    {selectedPeriod.dimensoes_originais_px[0]} × {selectedPeriod.dimensoes_originais_px[1]} px
                  </div>
                </div>
                <div className="rounded-lg bg-gis-surface/60 p-2.5">
                  <div className="text-slate-400">Tamanho Fonte (Drive)</div>
                  <div className="mt-0.5 font-semibold text-white">
                    {formatBytes(selectedPeriod.tamanho)}
                  </div>
                </div>
                <div className="rounded-lg bg-gis-surface/60 p-2.5">
                  <div className="text-slate-400">Derivado Web PNG</div>
                  <div className="mt-0.5 font-semibold text-white">
                    {formatBytes(selectedPeriod.tamanho_web_png_bytes)}
                  </div>
                </div>
                <div className="rounded-lg bg-gis-surface/60 p-2.5">
                  <div className="text-slate-400">Tiles XYZ (z15–z20)</div>
                  <div className="mt-0.5 font-semibold text-white">
                    {selectedPeriod.tiles_count} tiles
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-gis-border bg-gis-surface/40 p-3 text-xs">
                <div className="mb-1 flex items-center gap-1.5 font-semibold text-slate-300">
                  <HardDrive className="h-3.5 w-3.5 text-sky-400" />
                  <span>Rastreabilidade Google Drive</span>
                </div>
                <div className="font-mono text-[11px] text-slate-400">
                  drive_file_id: <span className="text-slate-200">{selectedPeriod.drive_file_id ?? '—'}</span>
                </div>
                <div className="mt-2 flex items-start gap-1.5 text-slate-300">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>{selectedPeriod.observacoes}</span>
                </div>
              </div>

              {/* Associated vector layers */}
              <div className="mt-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Layers className="h-3.5 w-3.5 text-sky-400" />
                  <span>Camadas GeoJSON Vinculadas a esta Data ({periodVectors.length})</span>
                </div>
                {periodVectors.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {periodVectors.map((v) => (
                      <span
                        key={v.id}
                        className="inline-flex items-center gap-1.5 rounded-md border border-gis-border bg-gis-surface px-2.5 py-1 text-[11px] text-slate-200"
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: v.cor_sugerida }}
                        />
                        {v.nome}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Nenhuma camada vetorial específica registrada com esta data de referência (as camadas gerais da obra permanecem disponíveis no mapa).
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
