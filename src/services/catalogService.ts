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

const CATALOG_URL = import.meta.env.VITE_CATALOG_URL || './data/catalog.json';
const SYNC_LOG_URL = './data/sync_log.json';

export function resolvePublicAssetUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath;
  }
  const clean = relativePath.replace(/^\/+/, '');
  return new URL(`./${clean}`, window.location.href).toString();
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
  const res = await fetch(CATALOG_URL, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Falha ao carregar catálogo (${res.status}): ${CATALOG_URL}`);
  }
  const json = await res.json();
  return validateCatalogPayload(json);
}

export async function fetchSyncLog(): Promise<SyncLogEntry[]> {
  try {
    const res = await fetch(SYNC_LOG_URL, { cache: 'no-store' });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json) ? (json as SyncLogEntry[]) : [];
  } catch {
    return [];
  }
}
