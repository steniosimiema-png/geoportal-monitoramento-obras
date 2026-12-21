import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Pause, Calendar } from 'lucide-react';
import type { RasterPeriodItem } from '../types/catalog';
import { buildFortnightSlots, formatDateBR, formatQuinzenaLabel } from '../utils/formatters';

interface TimelineBarProps {
  periods: RasterPeriodItem[];
  activePeriodId: string;
  onSelectPeriod: (periodId: string) => void;
}

export const TimelineBar: React.FC<TimelineBarProps> = ({
  periods,
  activePeriodId,
  onSelectPeriod,
}) => {
  const [playing, setPlaying] = useState(false);
  const slots = buildFortnightSlots(periods);
  const activeIdx = periods.findIndex((p) => p.id === activePeriodId);

  useEffect(() => {
    if (!playing || periods.length < 2) return;
    const timer = window.setInterval(() => {
      const nextIdx = (activeIdx + 1) % periods.length;
      onSelectPeriod(periods[nextIdx].id);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [playing, activeIdx, periods, onSelectPeriod]);

  const handlePrev = () => {
    if (activeIdx > 0) onSelectPeriod(periods[activeIdx - 1].id);
  };

  const handleNext = () => {
    if (activeIdx >= 0 && activeIdx < periods.length - 1) {
      onSelectPeriod(periods[activeIdx + 1].id);
    }
  };

  const activePeriod = periods[activeIdx] ?? periods[periods.length - 1];

  return (
    <div className="border-t border-gis-border bg-gis-panel/95 px-3 py-2.5 backdrop-blur">
      <div className="flex flex-wrap items-center gap-3">
        {/* Playback controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrev}
            disabled={activeIdx <= 0}
            className="rounded-md border border-gis-border bg-gis-surface p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-35"
            title="Período anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
              playing
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                : 'border-sky-500/50 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
            }`}
            title={playing ? 'Pausar evolução' : 'Reproduzir evolução quinzenal'}
          >
            <span className="flex items-center gap-1">
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{playing ? 'Pausar' : 'Evolução'}</span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={activeIdx < 0 || activeIdx >= periods.length - 1}
            className="rounded-md border border-gis-border bg-gis-surface p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-35"
            title="Próximo período"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Fortnight slots */}
        <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
          {slots.map((slot) => {
            if (!slot.periodo) {
              return (
                <div
                  key={slot.quinzena}
                  className="shrink-0 rounded-md border border-dashed border-slate-700 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-500"
                  title="Período sem levantamento registrado"
                >
                  <div className="font-medium">{slot.label}</div>
                  <div className="text-[10px]">Sem registro</div>
                </div>
              );
            }
            const isSelected = slot.periodo.id === activePeriodId;
            return (
              <button
                key={slot.quinzena}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  onSelectPeriod(slot.periodo!.id);
                }}
                className={`shrink-0 rounded-md border px-3 py-1 text-left transition ${
                  isSelected
                    ? 'border-sky-400 bg-sky-500/20 text-white shadow-sm shadow-sky-500/20'
                    : 'border-gis-border bg-gis-surface text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Calendar className="h-3 w-3 text-sky-400" />
                  <span>{formatDateBR(slot.periodo.data_referencia)}</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  {formatQuinzenaLabel(slot.periodo.quinzena)} • {slot.periodo.gsd_cm} cm/px
                </div>
              </button>
            );
          })}
        </div>

        {/* Active period quick badge */}
        {activePeriod && (
          <div className="hidden xl:flex flex-col items-end text-[11px] text-slate-400">
            <span className="font-semibold text-slate-200">
              {formatQuinzenaLabel(activePeriod.quinzena)}
            </span>
            <span>
              CRS {activePeriod.crs} • {activePeriod.tiles_count} tiles XYZ
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
