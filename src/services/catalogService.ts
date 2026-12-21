import type { GeoportalCatalog } from '../types/catalog';

export interface SyncLogEntry {
  timestamp: string;
  status: string;
  periodos_validados: number;
  camadas_reais: number;
  camadas_templates: number;
  total_alertas: number;
  origem: string;
}

/**
 * Base URL configurável para distribuição pública de dados (ex.: Cloudflare R2,
 * GCS Bucket público ou pasta local ./data em desenvolvimento).
 */
const RAW_DATA_BASE = (import.meta.env.VITE_PUBLIC_DATA_BASE_URL || '').trim().replace(/\/+$/, '');
const CUSTOM_CATALOG_URL = (import.meta.env.VITE_CATALOG_URL || '').trim();

export function resolvePublicAssetUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }
  const clean = relativePath.replace(/^\.?\//, '');

  // Se houver base externa configurada (ex.: https://pub-xxx.r2.dev ou https://cdn.exemplo.com/data)
  if (RAW_DATA_BASE && /^https?:\/\//i.test(RAW_DATA_BASE)) {
    const subPath = clean.replace(/^data\//, '');
    return `${RAW_DATA_BASE}/${subPath}`;
  }

  return new URL(`./${clean}`, window.location.href).toString();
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
  const base = new URL('./', window.location.href).toString().replace(/\/+$/, '');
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
