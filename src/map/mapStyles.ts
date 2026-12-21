import type { StyleSpecification } from 'maplibre-gl';
import type { RasterPeriodItem, VectorLayerItem } from '../types/catalog';
import { resolvePublicAssetUrl } from '../services/catalogService';

export type BasemapId = 'satellite' | 'streets';
export type RasterRenderMode = 'tiles' | 'preview';

export function createBaseStyle(initialBasemap: BasemapId = 'satellite'): StyleSpecification {
  return {
    version: 8,
    sources: {
      'basemap-satellite': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Esri World Imagery',
      },
      'basemap-streets': {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [
      {
        id: 'basemap-satellite-layer',
        type: 'raster',
        source: 'basemap-satellite',
        layout: { visibility: initialBasemap === 'satellite' ? 'visible' : 'none' },
      },
      {
        id: 'basemap-streets-layer',
        type: 'raster',
        source: 'basemap-streets',
        layout: { visibility: initialBasemap === 'streets' ? 'visible' : 'none' },
      },
    ],
  };
}

export function buildTileTemplateUrl(period: RasterPeriodItem): string | null {
  if (!period.tiles_url_template) return null;
  const base = new URL('./', window.location.href).toString().replace(/\/+$/, '');
  const clean = period.tiles_url_template.replace(/^\/+/, '');
  return `${base}/${clean}`;
}

export function addPeriodRasterToMap(
  map: maplibregl.Map,
  period: RasterPeriodItem,
  options: {
    sourceId: string;
    layerId: string;
    mode: RasterRenderMode;
    visible: boolean;
    opacity: number;
    beforeId?: string;
  }
) {
  const { sourceId, layerId, mode, visible, opacity, beforeId } = options;
  if (map.getLayer(layerId)) map.removeLayer(layerId);
  if (map.getSource(sourceId)) map.removeSource(sourceId);

  const tileUrl = buildTileTemplateUrl(period);
  if (mode === 'tiles' && tileUrl && period.tiles_zoom_range) {
    map.addSource(sourceId, {
      type: 'raster',
      tiles: [tileUrl],
      tileSize: 256,
      bounds: period.bounding_box,
      minzoom: period.tiles_zoom_range[0],
      maxzoom: period.tiles_zoom_range[1],
    });
  } else if (period.web_preview_url) {
    map.addSource(sourceId, {
      type: 'image',
      url: resolvePublicAssetUrl(period.web_preview_url),
      coordinates: period.maplibre_coordinates,
    });
  } else {
    return;
  }

  map.addLayer(
    {
      id: layerId,
      type: 'raster',
      source: sourceId,
      layout: { visibility: visible ? 'visible' : 'none' },
      paint: {
        'raster-opacity': opacity,
        'raster-fade-duration': 0,
      },
    },
    beforeId
  );
}

export function addVectorLayerToMap(
  map: maplibregl.Map,
  layer: VectorLayerItem,
  visible: boolean
): string[] {
  if (layer.quantidade_feicoes === 0) return [];
  const sourceId = `vec-${layer.id}`;
  if (!map.getSource(sourceId)) {
    map.addSource(sourceId, {
      type: 'geojson',
      data: resolvePublicAssetUrl(layer.arquivo_geojson),
    });
  }

  const vis = visible ? 'visible' : 'none';
  const geom = layer.geometria.toUpperCase();
  const clickable: string[] = [];

  if (geom.includes('POLYGON')) {
    const fillId = `${sourceId}-fill`;
    const lineId = `${sourceId}-line`;
    if (!map.getLayer(fillId)) {
      map.addLayer({
        id: fillId,
        type: 'fill',
        source: sourceId,
        layout: { visibility: vis },
        paint: {
          'fill-color': layer.cor_sugerida,
          'fill-opacity': layer.id === 'limite_obra' ? 0.06 : 0.18,
        },
      });
    }
    if (!map.getLayer(lineId)) {
      map.addLayer({
        id: lineId,
        type: 'line',
        source: sourceId,
        layout: { visibility: vis },
        paint: {
          'line-color': layer.cor_sugerida,
          'line-width': layer.categoria === 'limite_obra' ? 2.5 : 2,
          ...(layer.id === 'limite_obra' ? { 'line-dasharray': [4, 2] } : {}),
        },
      });
    }
    clickable.push(fillId);
  } else if (geom.includes('LINE')) {
    const lineId = `${sourceId}-line`;
    if (!map.getLayer(lineId)) {
      map.addLayer({
        id: lineId,
        type: 'line',
        source: sourceId,
        layout: { visibility: vis },
        paint: {
          'line-color': layer.cor_sugerida,
          'line-width': layer.categoria === 'topografia' ? 1.1 : 2.6,
          'line-opacity': layer.categoria === 'topografia' ? 0.85 : 1,
        },
      });
    }
    clickable.push(lineId);
  } else if (geom.includes('POINT')) {
    const pointId = `${sourceId}-point`;
    if (!map.getLayer(pointId)) {
      map.addLayer({
        id: pointId,
        type: 'circle',
        source: sourceId,
        layout: { visibility: vis },
        paint: {
          'circle-radius': 6,
          'circle-color': '#ef4444',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        },
      });
    }
    clickable.push(pointId);
  }

  return clickable;
}

export function setVectorLayerVisibility(map: maplibregl.Map, layerId: string, visible: boolean) {
  const vis = visible ? 'visible' : 'none';
  const sourceId = `vec-${layerId}`;
  for (const suffix of ['-fill', '-line', '-point']) {
    const id = `${sourceId}${suffix}`;
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', vis);
    }
  }
}
