import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Crosshair, Map as MapIcon, SlidersHorizontal, Eye, EyeOff } from 'lucide-react';
import type { GeoportalCatalog, RasterPeriodItem } from '../types/catalog';
import {
  addPeriodRasterToMap,
  addVectorLayerToMap,
  createBaseStyle,
  setVectorLayerVisibility,
  type BasemapId,
  type RasterRenderMode,
} from './mapStyles';
import { LayerPanel } from '../layers/LayerPanel';
import { TimelineBar } from '../timeline/TimelineBar';
import { formatDateBR, formatQuinzenaLabel } from '../utils/formatters';
import { getDefaultRasterMode } from '../services/catalogService';

interface InteractiveMapProps {
  catalog: GeoportalCatalog;
  activePeriodId: string;
  onSelectPeriod: (periodId: string) => void;
}

export const InteractiveMap: React.FC<InteractiveMapProps> = ({
  catalog,
  activePeriodId,
  onSelectPeriod,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const loadedRef = useRef(false);
  const clickableLayersRef = useRef<string[]>([]);

  const [basemap, setBasemap] = useState<BasemapId>('satellite');
  const [renderMode, setRenderMode] = useState<RasterRenderMode>(() => getDefaultRasterMode());
  const [orthoVisible, setOrthoVisible] = useState(true);
  const [orthoOpacity, setOrthoOpacity] = useState(95);
  const [panelOpen, setPanelOpen] = useState(true);
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [layerVisibility, setLayerVisibility] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const l of catalog.camadas_vetoriais) {
      initial[l.id] = Boolean(l.visivel_padrao && l.quantidade_feicoes > 0);
    }
    return initial;
  });

  const activePeriod: RasterPeriodItem =
    catalog.periodos.find((p) => p.id === activePeriodId) ??
    catalog.periodos[catalog.periodos.length - 1];

  const fitSiteBounds = () => {
    const map = mapRef.current;
    if (!map) return;
    const [w, s, e, n] = catalog.projeto.bounds_wgs84;
    map.fitBounds(
      [
        [w, s],
        [e, n],
      ],
      { padding: 48, duration: 600 }
    );
  };

  // Initialize MapLibre once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const [w, s, e, n] = catalog.projeto.bounds_wgs84;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: createBaseStyle(basemap),
      center: [(w + e) / 2, (s + n) / 2],
      zoom: 17,
      maxZoom: 21,
      minZoom: 10,
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    map.addControl(new maplibregl.FullscreenControl(), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 140, unit: 'metric' }), 'bottom-left');

    map.on('mousemove', (ev) => {
      setCursorCoords({ lat: ev.lngLat.lat, lng: ev.lngLat.lng });
    });

    map.on('load', () => {
      loadedRef.current = true;

      // Add vector layers first, then place orthomosaic right below the first vector layer
      const clickable: string[] = [];
      let firstVectorLayerId: string | undefined;

      for (const lyr of catalog.camadas_vetoriais) {
        const ids = addVectorLayerToMap(map, lyr, Boolean(layerVisibility[lyr.id]));
        if (!firstVectorLayerId && ids.length > 0) {
          firstVectorLayerId = ids[0];
        }
        clickable.push(...ids);
      }
      clickableLayersRef.current = clickable;

      // Add active orthomosaic under vectors
      addPeriodRasterToMap(map, activePeriod, {
        sourceId: 'active-ortho',
        layerId: 'active-ortho-layer',
        mode: renderMode,
        visible: orthoVisible,
        opacity: orthoOpacity / 100,
        beforeId: firstVectorLayerId,
      });

      map.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding: 48, duration: 500 }
      );

      // Click popup showing real QGIS attributes + calculated UTM metrics
      map.on('click', (ev) => {
        const activeClickable = clickableLayersRef.current.filter((id) => map.getLayer(id));
        const feats = map.queryRenderedFeatures(ev.point, { layers: activeClickable });
        if (!feats.length) return;
        const feat = feats[0];
        const props = feat.properties || {};
        const layerId = String(props._meta_camada || feat.source.replace(/^vec-/, ''));
        const layerMeta = catalog.camadas_vetoriais.find((l) => l.id === layerId);

        const entries = Object.entries(props).filter(([k]) => !k.startsWith('_meta_'));
        const rowsHtml =
          entries.length > 0
            ? entries
                .map(
                  ([k, v]) =>
                    `<div style="display:flex;justify-content:space-between;gap:10px;padding:2px 0;border-bottom:1px solid #1e293b;"><span style="color:#94a3b8">${k}</span><strong style="color:#f8fafc;text-align:right">${v}</strong></div>`
                )
                .join('')
            : '<div style="color:#94a3b8;font-style:italic">Sem atributos adicionais</div>';

        const title = layerMeta ? layerMeta.nome : layerId;
        const crsNote = `<div style="margin-top:6px;font-size:10px;color:#64748b">CRS original: ${layerMeta?.crs_original ?? 'EPSG:31982'} • Publicação: EPSG:4326</div>`;

        new maplibregl.Popup({ maxWidth: '310px' })
          .setLngLat(ev.lngLat)
          .setHTML(
            `<div style="font-weight:700;color:#38bdf8;margin-bottom:6px;font-size:13px">${title}</div>${rowsHtml}${crsNote}`
          )
          .addTo(map);
      });

      // Pointer cursor on hover over clickable vector layers
      map.on('mousemove', (ev) => {
        const activeClickable = clickableLayersRef.current.filter((id) => map.getLayer(id));
        const feats = map.queryRenderedFeatures(ev.point, { layers: activeClickable });
        map.getCanvas().style.cursor = feats.length > 0 ? 'pointer' : '';
      });
    });

    mapRef.current = map;
    return () => {
      loadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update active period raster or render mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const firstVec = clickableLayersRef.current.find((id) => map.getLayer(id));
    addPeriodRasterToMap(map, activePeriod, {
      sourceId: 'active-ortho',
      layerId: 'active-ortho-layer',
      mode: renderMode,
      visible: orthoVisible,
      opacity: orthoOpacity / 100,
      beforeId: firstVec,
    });
  }, [activePeriod, renderMode]);

  // Update orthomosaic visibility & opacity
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !map.getLayer('active-ortho-layer')) return;
    map.setLayoutProperty('active-ortho-layer', 'visibility', orthoVisible ? 'visible' : 'none');
    map.setPaintProperty('active-ortho-layer', 'raster-opacity', orthoOpacity / 100);
  }, [orthoVisible, orthoOpacity]);

  // Update basemap
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    map.setLayoutProperty(
      'basemap-satellite-layer',
      'visibility',
      basemap === 'satellite' ? 'visible' : 'none'
    );
    map.setLayoutProperty(
      'basemap-streets-layer',
      'visibility',
      basemap === 'streets' ? 'visible' : 'none'
    );
  }, [basemap]);

  // Sync vector layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    for (const [id, vis] of Object.entries(layerVisibility)) {
      setVectorLayerVisibility(map, id, vis);
    }
  }, [layerVisibility]);

  const handleToggleLayer = (layerId: string) => {
    setLayerVisibility((prev) => ({ ...prev, [layerId]: !prev[layerId] }));
  };

  const handleSetAllVisible = (visible: boolean) => {
    setLayerVisibility((prev) => {
      const next = { ...prev };
      for (const l of catalog.camadas_vetoriais) {
        if (l.quantidade_feicoes > 0) next[l.id] = visible;
      }
      return next;
    });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="relative flex flex-1 overflow-hidden">
        {/* Left GIS control drawer */}
        {panelOpen && (
          <aside className="z-20 flex w-80 shrink-0 flex-col gap-3 overflow-y-auto border-r border-gis-border bg-gis-panel p-3.5 max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:shadow-2xl">
            {/* Active orthomosaic card */}
            <div className="rounded-lg border border-gis-border bg-gis-surface/80 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Ortomosaico Ativo
                </span>
                <button
                  type="button"
                  onClick={() => setOrthoVisible((v) => !v)}
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-sky-400 hover:bg-slate-800"
                >
                  {orthoVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>{orthoVisible ? 'Visível' : 'Oculto'}</span>
                </button>
              </div>
              <div className="text-sm font-semibold text-white">
                {formatDateBR(activePeriod.data_referencia)} — {formatQuinzenaLabel(activePeriod.quinzena)}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                GSD {activePeriod.gsd_cm} cm/px • {activePeriod.crs} • {activePeriod.tiles_count} tiles
              </div>

              <div className="mt-3">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-400">Transparência / Opacidade</span>
                  <span className="font-mono font-semibold text-sky-300">{orthoOpacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={orthoOpacity}
                  onChange={(e) => setOrthoOpacity(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRenderMode('tiles')}
                  className={`rounded border px-2 py-1 text-[11px] font-medium ${
                    renderMode === 'tiles'
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-gis-border bg-gis-bg text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Tiles XYZ (z15–z20)
                </button>
                <button
                  type="button"
                  onClick={() => setRenderMode('preview')}
                  className={`rounded border px-2 py-1 text-[11px] font-medium ${
                    renderMode === 'preview'
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-gis-border bg-gis-bg text-slate-400 hover:text-slate-200'
                  }`}
                >
                  WebP / PNG (2048px)
                </button>
              </div>
            </div>

            {/* Basemap selector */}
            <div className="rounded-lg border border-gis-border bg-gis-surface/60 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <MapIcon className="h-3.5 w-3.5 text-sky-400" />
                <span>Mapa Base</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setBasemap('satellite')}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                    basemap === 'satellite'
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-gis-border bg-gis-bg text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Satélite
                </button>
                <button
                  type="button"
                  onClick={() => setBasemap('streets')}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                    basemap === 'streets'
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-gis-border bg-gis-bg text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Ruas (OSM)
                </button>
              </div>
            </div>

            {/* Vector layers & legend */}
            <LayerPanel
              layers={catalog.camadas_vetoriais}
              visibility={layerVisibility}
              onToggleLayer={handleToggleLayer}
              onSetAllVisible={handleSetAllVisible}
            />
          </aside>
        )}

        {/* Map viewport */}
        <div className="relative flex-1">
          <div ref={containerRef} className="h-full w-full" />

          {/* Floating top-left controls */}
          <div className="absolute left-3 top-3 z-10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPanelOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg backdrop-blur hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
              <span>{panelOpen ? 'Ocultar Camadas' : 'Camadas & Controles'}</span>
            </button>
            <button
              type="button"
              onClick={fitSiteBounds}
              className="flex items-center gap-1.5 rounded-lg border border-sky-500/50 bg-sky-950/90 px-3 py-1.5 text-xs font-medium text-sky-200 shadow-lg backdrop-blur hover:bg-sky-900"
              title="Enquadrar automaticamente a área da obra"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>Enquadrar Obra</span>
            </button>
          </div>

          {/* Cursor coordinates overlay */}
          <div className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-md border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 font-mono text-[11px] text-slate-200 shadow">
            {cursorCoords
              ? `WGS 84: ${cursorCoords.lat.toFixed(6)}°, ${cursorCoords.lng.toFixed(6)}° | Ref: ${catalog.projeto.crs_original}`
              : `CRS Produção: ${catalog.projeto.crs_original} • Publicação: EPSG:4326`}
          </div>
        </div>
      </div>

      {/* Bottom fortnightly timeline */}
      <TimelineBar
        periods={catalog.periodos}
        activePeriodId={activePeriodId}
        onSelectPeriod={onSelectPeriod}
      />
    </div>
  );
};
