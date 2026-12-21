import type { GeoportalCatalog, RasterPeriodItem } from '../types/catalog';

export interface SyncLogEntry {
  timestamp: string;
  status: string;
  periodos_validados: number;
  camadas_reais: number;
  camadas_templates: number;
  total_alertas: number;
  origem: string;
}

const RAW_DATA_BASE = (import.meta.env.VITE_PUBLIC_DATA_BASE_URL || '').trim().replace(/\/+$/, '');
const CUSTOM_CATALOG_URL = (import.meta.env.VITE_CATALOG_URL || '').trim();
const DEFAULT_RASTER_ENV = (import.meta.env.VITE_DEFAULT_RASTER_MODE || '').trim().toLowerCase();

function getAppBaseUrl(): URL {
  const base = import.meta.env.BASE_URL || './';
  if (base.startsWith('/')) {
    const normalized = base.endsWith('/') ? base : `${base}/`;
    return new URL(normalized, window.location.origin);
  }
  const href = window.location.href.split(/[?#]/)[0];
  const withSlash = href.endsWith('/') || /\.[a-z0-9]+$/i.test(href) ? href : `${href}/`;
  return new URL('./', withSlash);
}

export function getDefaultRasterMode(): 'tiles' | 'preview' {
  if (DEFAULT_RASTER_ENV === 'preview') return 'preview';
  if (DEFAULT_RASTER_ENV === 'tiles') return 'tiles';
  return 'tiles';
}

export function getBestPreviewPath(period: RasterPeriodItem): string | null {
  return period.web_preview_webp_url || period.web_preview_url || null;
}

export function resolvePublicAssetUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }
  const clean = relativePath.replace(/^\.?\//, '');

  if (RAW_DATA_BASE && /^https?:\/\//i.test(RAW_DATA_BASE)) {
    const subPath = clean.replace(/^data\//, '');
    return `${RAW_DATA_BASE}/${subPath}`;
  }

  return new URL(clean, getAppBaseUrl()).toString();
}

export function resolveTileTemplateUrl(templatePath: string | null): string | null {
  if (!templatePath) return null;
  if (/^https?:\/\//i.test(templatePath)) {
    return templatePath;
  }
  const clean = templatePath.replace(/^\.?\//, '');
  if (RAW_DATA_BASE && /^https?:\/\//i.test(RAW_DATA_BASE)) {
    const subPath = clean.replace(/^data\//, '');
    return `${RAW_DATA_BASE}/${subPath}`;
  }
  const base = getAppBaseUrl().toString().replace(/\/+$/, '');
  return `${base}/${clean}`;
}

export function validateCatalogPayload(raw: unknown): GeoportalCatalog {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Catálogo JSON inválido: objeto raiz ausente.');
  }
  const obj = raw as Record<string, unknown>;
  if (!obj.projeto || !Array.isArray(obj.periodos) || !Array.isArray(obj.camadas_vetoriais)) {
    throw new Error('Catálogo JSON inválido: faltam blocos projeto, periodos ou camadas_vetoriais.');
  }
  return obj as unknown as GeoportalCatalog;
}

export async function fetchCatalog(): Promise<GeoportalCatalog> {
  const url = CUSTOM_CATALOG_URL || resolvePublicAssetUrl('data/catalog.json');
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Falha ao carregar catálogo (${res.status}): ${url}`);
  }
  const json = await res.json();
  return validateCatalogPayload(json);
}

export async function fetchSyncLog(): Promise<SyncLogEntry[]> {
  try {
    const url = resolvePublicAssetUrl('data/sync_log.json');
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json) ? (json as SyncLogEntry[]) : [];
  } catch {
    return [];
  }
}
