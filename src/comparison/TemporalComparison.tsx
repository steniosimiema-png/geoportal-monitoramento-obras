import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Columns2,
  Layers,
  SlidersHorizontal,
  ArrowLeftRight,
  CheckCircle2,
  Crosshair,
  RefreshCw,
} from 'lucide-react';
import type { GeoportalCatalog, RasterPeriodItem } from '../types/catalog';
import {
  addPeriodRasterToMap,
  addVectorLayerToMap,
  createBaseStyle,
  setVectorLayerVisibility,
} from '../map/mapStyles';
import { formatAreaM2, formatDateBR, formatMeters, formatQuinzenaLabel } from '../utils/formatters';
import { getDefaultRasterMode } from '../services/catalogService';

type ComparisonMode = 'swipe' | 'side-by-side' | 'opacity' | 'vectors';

interface TemporalComparisonProps {
  catalog: GeoportalCatalog;
  initialPeriodBId?: string;
}

export const TemporalComparison: React.FC<TemporalComparisonProps> = ({
  catalog,
  initialPeriodBId,
}) => {
  const periods = catalog.periodos;
  const [mode, setMode] = useState<ComparisonMode>('swipe');
  const [periodAId, setPeriodAId] = useState<string>(periods[0]?.id ?? '');
  const [periodBId, setPeriodBId] = useState<string>(
    initialPeriodBId && initialPeriodBId !== periods[0]?.id
      ? initialPeriodBId
      : (periods[periods.length - 1]?.id ?? '')
  );
  const [opacityB, setOpacityB] = useState<number>(65);
  const [swipePercent, setSwipePercent] = useState<number>(50);
  const [draggingSwipe, setDraggingSwipe] = useState<boolean>(false);

  const [vectorVisibility, setVectorVisibility] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const l of catalog.camadas_vetoriais) {
      init[l.id] =
        l.quantidade_feicoes > 0 &&
        ['limite_area_02', 'areas_intervencao', 'app_canal_30m'].includes(l.id);
    }
    return init;
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const mapAContainerRef = useRef<HTMLDivElement | null>(null);
  const mapBContainerRef = useRef<HTMLDivElement | null>(null);
  const mapARef = useRef<maplibregl.Map | null>(null);
  const mapBRef = useRef<maplibregl.Map | null>(null);
  const syncingRef = useRef(false);

  const periodA: RasterPeriodItem =
    periods.find((p) => p.id === periodAId) ?? periods[0];
  const periodB: RasterPeriodItem =
    periods.find((p) => p.id === periodBId) ?? periods[periods.length - 1];

  const rasterMode = getDefaultRasterMode();
  const isDualMap = mode === 'swipe' || mode === 'side-by-side';

  // Mount & synchronize MapLibre instance(s) whenever mode switches between single and dual
  useEffect(() => {
    if (!mapAContainerRef.current) return;
    const [w, s, e, n] = catalog.projeto.bounds_wgs84;
    const center: [number, number] = [(w + e) / 2, (s + n) / 2];

    const mapA = new maplibregl.Map({
      container: mapAContainerRef.current,
      style: createBaseStyle('satellite'),
      center,
      zoom: 17.2,
      maxZoom: 21,
      minZoom: 12,
    });
    mapA.addControl(new maplibregl.NavigationControl(), 'top-right');
    mapA.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');

    mapA.on('load', () => {
      let firstVec: string | undefined;
      for (const lyr of catalog.camadas_vetoriais) {
        const ids = addVectorLayerToMap(mapA, lyr, Boolean(vectorVisibility[lyr.id]));
        if (!firstVec && ids.length) firstVec = ids[0];
      }
      addPeriodRasterToMap(mapA, periodA, {
        sourceId: 'cmp-ortho-a',
        layerId: 'cmp-ortho-a-layer',
        mode: rasterMode,
        visible: true,
        opacity: 1,
        beforeId: firstVec,
      });
      if (!isDualMap) {
        addPeriodRasterToMap(mapA, periodB, {
          sourceId: 'cmp-ortho-b',
          layerId: 'cmp-ortho-b-layer',
          mode: rasterMode,
          visible: true,
          opacity: mode === 'opacity' ? opacityB / 100 : 0.85,
          beforeId: firstVec,
        });
      }
      mapA.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding: 36, duration: 0 }
      );
    });
    mapARef.current = mapA;

    let mapB: maplibregl.Map | null = null;
    if (isDualMap && mapBContainerRef.current) {
      mapB = new maplibregl.Map({
        container: mapBContainerRef.current,
        style: createBaseStyle('satellite'),
        center,
        zoom: 17.2,
        maxZoom: 21,
        minZoom: 12,
      });
      if (mode === 'side-by-side') {
        mapB.addControl(new maplibregl.NavigationControl(), 'top-right');
      }

      mapB.on('load', () => {
        if (!mapB) return;
        let firstVecB: string | undefined;
        for (const lyr of catalog.camadas_vetoriais) {
          const ids = addVectorLayerToMap(mapB, lyr, Boolean(vectorVisibility[lyr.id]));
          if (!firstVecB && ids.length) firstVecB = ids[0];
        }
        addPeriodRasterToMap(mapB, periodB, {
          sourceId: 'cmp-ortho-b',
          layerId: 'cmp-ortho-b-layer',
          mode: rasterMode,
          visible: true,
          opacity: 1,
          beforeId: firstVecB,
        });
        mapB.fitBounds(
          [
            [w, s],
            [e, n],
          ],
          { padding: 36, duration: 0 }
        );
      });

      // Bidirectional camera sync without feedback loop
      const syncCameras = (src: maplibregl.Map, dst: maplibregl.Map) => {
        if (syncingRef.current) return;
        syncingRef.current = true;
        dst.jumpTo({
          center: src.getCenter(),
          zoom: src.getZoom(),
          bearing: src.getBearing(),
          pitch: src.getPitch(),
        });
        syncingRef.current = false;
      };

      mapA.on('move', () => mapB && syncCameras(mapA, mapB));
      mapB.on('move', () => syncCameras(mapB!, mapA));
      mapBRef.current = mapB;
    }

    return () => {
      mapA.remove();
      mapARef.current = null;
      if (mapB) {
        mapB.remove();
        mapBRef.current = null;
      }
    };
    // Re-create map setup when toggling between dual/single modes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Update Period A raster when selection changes
  useEffect(() => {
    const mapA = mapARef.current;
    if (!mapA || !mapA.isStyleLoaded()) return;
    const firstVec = mapA
      .getStyle()
      .layers.find((l) => l.id.startsWith('vec-'))?.id;
    addPeriodRasterToMap(mapA, periodA, {
      sourceId: 'cmp-ortho-a',
      layerId: 'cmp-ortho-a-layer',
      mode: rasterMode,
      visible: true,
      opacity: 1,
      beforeId: firstVec,
    });
  }, [periodA]);

  // Update Period B raster when selection changes
  useEffect(() => {
    const targetMap = isDualMap ? mapBRef.current : mapARef.current;
    if (!targetMap || !targetMap.isStyleLoaded()) return;
    const firstVec = targetMap
      .getStyle()
      .layers.find((l) => l.id.startsWith('vec-'))?.id;
    addPeriodRasterToMap(targetMap, periodB, {
      sourceId: 'cmp-ortho-b',
      layerId: 'cmp-ortho-b-layer',
      mode: rasterMode,
      visible: true,
      opacity: isDualMap ? 1 : mode === 'opacity' ? opacityB / 100 : 0.85,
      beforeId: firstVec,
    });
  }, [periodB, isDualMap, mode, opacityB]);

  // Update overlay opacity in opacity mode
  useEffect(() => {
    if (mode !== 'opacity') return;
    const mapA = mapARef.current;
    if (!mapA || !mapA.isStyleLoaded() || !mapA.getLayer('cmp-ortho-b-layer')) return;
    mapA.setPaintProperty('cmp-ortho-b-layer', 'raster-opacity', opacityB / 100);
  }, [opacityB, mode]);

  // Sync GeoJSON visibility across both maps
  useEffect(() => {
    for (const m of [mapARef.current, mapBRef.current]) {
      if (!m || !m.isStyleLoaded()) continue;
      for (const [id, vis] of Object.entries(vectorVisibility)) {
        setVectorLayerVisibility(m, id, vis);
      }
    }
  }, [vectorVisibility]);

  // Handle swipe drag (mouse & touch)
  useEffect(() => {
    if (!draggingSwipe) return;
    const updateFromClientX = (clientX: number) => {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setSwipePercent(Math.max(5, Math.min(95, pct)));
    };
    const onMove = (e: MouseEvent) => updateFromClientX(e.clientX);
    const onTouch = (e: TouchEvent) => {
      if (e.touches[0]) updateFromClientX(e.touches[0].clientX);
    };
    const onUp = () => setDraggingSwipe(false);

    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchmove', onTouch);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('touchmove', onTouch);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchend', onUp);
    };
  }, [draggingSwipe]);

  const handleFitBounds = () => {
    const [w, s, e, n] = catalog.projeto.bounds_wgs84;
    mapARef.current?.fitBounds(
      [
        [w, s],
        [e, n],
      ],
      { padding: 36, duration: 500 }
    );
  };

  const handleSwapPeriods = () => {
    setPeriodAId(periodBId);
    setPeriodBId(periodAId);
  };

  const realLayers = catalog.camadas_vetoriais.filter((l) => l.quantidade_feicoes > 0);
  const alignment = catalog.projeto.intersecao_comum_utm22s;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Top toolbar */}
      <div className="border-b border-gis-border bg-gis-panel px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 4 comparison mode tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'swipe', label: 'Divisor Deslizante', icon: ArrowLeftRight },
                { id: 'side-by-side', label: 'Lado a Lado', icon: Columns2 },
                { id: 'opacity', label: 'Transparência', icon: SlidersHorizontal },
                { id: 'vectors', label: 'Camadas GeoJSON', icon: Layers },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-gis-border bg-gis-surface text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-sky-400" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Period A & B selectors */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                PERÍODO A
              </span>
              <select
                value={periodAId}
                onChange={(e) => setPeriodAId(e.target.value)}
                className="rounded-md border border-gis-border bg-gis-surface px-2.5 py-1 text-xs text-white"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatDateBR(p.data_referencia)} ({p.quinzena})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwapPeriods}
              className="rounded-md border border-gis-border bg-gis-surface p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Inverter Período A e Período B"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>

            <div className="flex items-center gap-1.5">
              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                PERÍODO B
              </span>
              <select
                value={periodBId}
                onChange={(e) => setPeriodBId(e.target.value)}
                className="rounded-md border border-gis-border bg-gis-surface px-2.5 py-1 text-xs text-white"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {formatDateBR(p.data_referencia)} ({p.quinzena})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleFitBounds}
              className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-950/80 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-900"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>Enquadrar</span>
            </button>
          </div>
        </div>

        {/* Sub-bar: spatial alignment badge + opacity control */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          {alignment && (
            <div className="inline-flex items-center gap-1.5 text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                Alinhamento validado ({catalog.projeto.crs_original}): interseção comum de{' '}
                <strong>
                  {alignment.largura_m} m × {alignment.altura_m} m
                </strong>{' '}
                (~{alignment.area_aprox_ha} ha)
              </span>
            </div>
          )}

          {mode === 'opacity' && (
            <div className="flex items-center gap-3">
              <span className="text-slate-400">
                Opacidade do Período B ({formatDateBR(periodB.data_referencia)}):
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={opacityB}
                onChange={(e) => setOpacityB(Number(e.target.value))}
                className="w-40 accent-sky-400"
              />
              <span className="w-10 font-mono font-semibold text-sky-300">{opacityB}%</span>
              <button
                type="button"
                onClick={() => setOpacityB((v) => (v > 50 ? 0 : 100))}
                className="rounded border border-gis-border bg-gis-surface px-2 py-0.5 text-[11px] text-slate-200 hover:bg-slate-800"
              >
                Alternar A/B
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main comparison stage */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Vector comparison sidebar (always accessible in 'vectors' mode) */}
        {mode === 'vectors' && (
          <aside className="z-20 w-80 shrink-0 overflow-y-auto border-r border-gis-border bg-gis-panel p-3.5">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Camadas GeoJSON Sobrepostas
            </h3>
            <p className="mb-3 text-[11px] text-slate-400">
              Compare limites, escavação, polígono de corte, APP e curvas de nível sobre os ortomosaicos de{' '}
              <strong>{formatDateBR(periodA.data_referencia)}</strong> e{' '}
              <strong>{formatDateBR(periodB.data_referencia)}</strong>.
            </p>
            <div className="space-y-1.5">
              {realLayers.map((lyr) => {
                const on = Boolean(vectorVisibility[lyr.id]);
                const metric = lyr.area_total_m2_calc
                  ? formatAreaM2(lyr.area_total_m2_calc)
                  : lyr.extensao_total_m_calc
                    ? formatMeters(lyr.extensao_total_m_calc)
                    : `${lyr.quantidade_feicoes} feição`;
                return (
                  <label
                    key={lyr.id}
                    className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-xs transition ${
                      on
                        ? 'border-sky-500/50 bg-sky-950/30 text-white'
                        : 'border-gis-border bg-gis-surface/40 text-slate-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        setVectorVisibility((prev) => ({ ...prev, [lyr.id]: !prev[lyr.id] }))
                      }
                      className="mt-0.5 accent-sky-400"
                    />
                    <span
                      className="mt-1 h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: lyr.cor_sugerida }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{lyr.nome}</div>
                      <div className="text-[10px] text-slate-400">
                        {metric} • Ref: {formatDateBR(lyr.data_referencia)}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </aside>
        )}

        {/* Map container area */}
        <div ref={stageRef} className="relative flex flex-1 overflow-hidden">
          {mode === 'side-by-side' ? (
            <div className="grid h-full w-full grid-cols-1 gap-0.5 bg-slate-800 md:grid-cols-2">
              <div className="relative h-full w-full">
                <div ref={mapAContainerRef} className="h-full w-full" />
                <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md border border-amber-500/40 bg-slate-950/85 px-2.5 py-1 text-xs font-semibold text-amber-300 shadow">
                  A: {formatDateBR(periodA.data_referencia)} • {formatQuinzenaLabel(periodA.quinzena)}
                </div>
              </div>
              <div className="relative h-full w-full">
                <div ref={mapBContainerRef} className="h-full w-full" />
                <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md border border-sky-500/40 bg-slate-950/85 px-2.5 py-1 text-xs font-semibold text-sky-300 shadow">
                  B: {formatDateBR(periodB.data_referencia)} • {formatQuinzenaLabel(periodB.quinzena)}
                </div>
              </div>
            </div>
          ) : mode === 'swipe' ? (
            <div className="relative h-full w-full select-none">
              {/* Base map = Period A (left side visible) */}
              <div ref={mapAContainerRef} className="absolute inset-0 h-full w-full" />
              {/* Overlay map = Period B (clipped to right side of swipe divider) */}
              <div
                className="pointer-events-none absolute inset-0 h-full w-full"
                style={{ clipPath: `inset(0 0 0 ${swipePercent}%)` }}
              >
                <div ref={mapBContainerRef} className="h-full w-full" />
              </div>

              {/* Labels */}
              <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md border border-amber-500/40 bg-slate-950/85 px-2.5 py-1 text-xs font-semibold text-amber-300 shadow">
                A: {formatDateBR(periodA.data_referencia)} ({periodA.quinzena})
              </div>
              <div className="pointer-events-none absolute right-14 top-3 z-10 rounded-md border border-sky-500/40 bg-slate-950/85 px-2.5 py-1 text-xs font-semibold text-sky-300 shadow">
                B: {formatDateBR(periodB.data_referencia)} ({periodB.quinzena})
              </div>

              {/* Draggable vertical divider */}
              <div
                className="absolute bottom-0 top-0 z-20 w-0.5 cursor-ew-resize bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.8)]"
                style={{ left: `${swipePercent}%` }}
                onMouseDown={() => setDraggingSwipe(true)}
                onTouchStart={() => setDraggingSwipe(true)}
              >
                <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-sky-300 bg-slate-950 text-sky-300 shadow-xl">
                  <ArrowLeftRight className="h-4 w-4" />
                </div>
              </div>
            </div>
          ) : (
            <div className="relative h-full w-full">
              <div ref={mapAContainerRef} className="h-full w-full" />
              <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md border border-slate-700 bg-slate-950/85 px-3 py-1.5 text-xs text-slate-200 shadow">
                Base: <strong className="text-amber-300">{formatDateBR(periodA.data_referencia)}</strong>{' '}
                | Sobreposto:{' '}
                <strong className="text-sky-300">{formatDateBR(periodB.data_referencia)}</strong>
                {mode === 'opacity' ? ` (${opacityB}%)` : ''}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
