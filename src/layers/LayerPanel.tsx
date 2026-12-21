import React from 'react';
import { Eye, EyeOff, Layers, Info } from 'lucide-react';
import type { LayerCategory, VectorLayerItem } from '../types/catalog';
import { formatAreaM2, formatMeters } from '../utils/formatters';

interface LayerPanelProps {
  layers: VectorLayerItem[];
  visibility: Record<string, boolean>;
  onToggleLayer: (layerId: string) => void;
  onSetAllVisible: (visible: boolean) => void;
}

const CATEGORY_LABELS: Record<LayerCategory, string> = {
  limite_obra: 'Limites da Obra',
  areas_intervencao: 'Áreas de Intervenção',
  app_hidrografia: 'APP e Hidrografia',
  topografia: 'Topografia (Curvas 1 m)',
  referencia: 'Referência',
  estruturas: 'Estruturas (QGIS)',
  acessos: 'Acessos (QGIS)',
  trechos_executados: 'Trechos Executados (QGIS)',
  evolucao_quinzenal: 'Evolução Vetorial (QGIS)',
};

const CATEGORY_ORDER: LayerCategory[] = [
  'limite_obra',
  'areas_intervencao',
  'app_hidrografia',
  'topografia',
  'referencia',
];

export const LayerPanel: React.FC<LayerPanelProps> = ({
  layers,
  visibility,
  onToggleLayer,
  onSetAllVisible,
}) => {
  const realLayers = layers.filter((l) => l.quantidade_feicoes > 0);
  const pendingLayers = layers.filter((l) => l.quantidade_feicoes === 0);

  const grouped = CATEGORY_ORDER.map((cat) => ({
    cat,
    label: CATEGORY_LABELS[cat],
    items: realLayers.filter((l) => l.categoria === cat),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <Layers className="h-3.5 w-3.5 text-sky-400" />
          <span>Camadas GeoJSON ({realLayers.length})</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSetAllVisible(true)}
            className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            title="Ativar todas as camadas reais"
          >
            Todas
          </button>
          <button
            type="button"
            onClick={() => onSetAllVisible(false)}
            className="rounded px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            title="Ocultar todas as camadas"
          >
            Limpar
          </button>
        </div>
      </div>

      {grouped.map((group) => (
        <div key={group.cat} className="rounded-lg border border-gis-border bg-gis-surface/60 p-2.5">
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            {group.label}
          </div>
          <div className="space-y-1">
            {group.items.map((layer) => {
              const checked = Boolean(visibility[layer.id]);
              const metric = layer.area_total_m2_calc
                ? formatAreaM2(layer.area_total_m2_calc)
                : layer.extensao_total_m_calc
                  ? formatMeters(layer.extensao_total_m_calc)
                  : `${layer.quantidade_feicoes} feição`;

              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onToggleLayer(layer.id)}
                  className={`flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left transition ${
                    checked
                      ? 'bg-slate-800/90 text-slate-100'
                      : 'text-slate-400 hover:bg-slate-800/40 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="mt-1 h-2.5 w-2.5 shrink-0 rounded-sm border border-white/40"
                    style={{ backgroundColor: layer.cor_sugerida, opacity: checked ? 1 : 0.35 }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium">{layer.nome}</div>
                    <div className="text-[10px] text-slate-400">
                      {metric} • {layer.quantidade_feicoes}{' '}
                      {layer.quantidade_feicoes === 1 ? 'feição' : 'feições'}
                    </div>
                  </div>
                  {checked ? (
                    <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                  ) : (
                    <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {pendingLayers.length > 0 && (
        <div className="rounded-lg border border-dashed border-slate-700/80 bg-slate-900/40 p-2.5">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
            <Info className="h-3.5 w-3.5 text-amber-400" />
            <span>Aguardando Vetorização no QGIS ({pendingLayers.length})</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {pendingLayers.map((l) => (
              <span
                key={l.id}
                className="rounded bg-slate-800/90 px-2 py-0.5 text-[10px] text-slate-400"
              >
                {l.nome}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
