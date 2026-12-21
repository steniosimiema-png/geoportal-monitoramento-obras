export type ValidationStatus =
  | 'validado'
  | 'pendente_georreferenciamento'
  | 'pendente_vetorizacao'
  | 'incompativel_crs'
  | 'erro_leitura';

export type LayerCategory =
  | 'limite_obra'
  | 'areas_intervencao'
  | 'estruturas'
  | 'acessos'
  | 'trechos_executados'
  | 'evolucao_quinzenal'
  | 'app_hidrografia'
  | 'topografia'
  | 'referencia';

export interface RasterPeriodItem {
  id: string;
  nome_arquivo: string;
  drive_file_id: string | null;
  data_referencia: string; // YYYY-MM-DD
  ano: number;
  quinzena: string; // YYYY-MM-Q1 | YYYY-MM-Q2
  formato: string;
  tamanho: number;
  crs: string; // EPSG:31982
  bounding_box: [number, number, number, number]; // [W, S, E, N] EPSG:4326
  bbox_utm22s: [number, number, number, number];
  maplibre_coordinates: [
    [number, number],
    [number, number],
    [number, number],
    [number, number]
  ];
  dimensoes_originais_px: [number, number];
  dimensoes_web_px: [number, number];
  tamanho_web_png_bytes: number;
  resolucao: string;
  gsd_cm: number;
  caminho_arquivo: string;
  arquivo_auxiliar: string | null;
  web_preview_url: string | null;
  web_preview_webp_url?: string | null;
  tamanho_web_webp_bytes?: number;
  tiles_url_template: string | null;
  tiles_zoom_range: [number, number] | null;
  tiles_count: number;
  status_validacao: ValidationStatus;
  data_sincronizacao: string;
  observacoes: string;
}

export interface VectorLayerItem {
  id: string;
  nome: string;
  categoria: LayerCategory;
  arquivo_geojson: string;
  fonte_drive: string | null;
  drive_file_id: string | null;
  crs_original: string;
  crs_publicacao: 'EPSG:4326';
  data_referencia: string | null;
  quinzena: string | null;
  geometria: string;
  quantidade_feicoes: number;
  feicoes_invalidas: number;
  bbox_wgs84: [number, number, number, number] | null;
  area_total_m2_calc: number | null;
  extensao_total_m_calc: number | null;
  tamanho_bytes: number;
  visivel_padrao: boolean;
  cor_sugerida: string;
  status_validacao: ValidationStatus;
  observacoes: string;
}

export interface SyncAlert {
  nivel: 'info' | 'aviso' | 'erro';
  arquivo: string;
  mensagem: string;
  data_deteccao: string;
}

export interface GeometryIndicators {
  area_levantamento_m2: number | null;
  area_lote_02_m2: number | null;
  area_escavacao_m2: number | null;
  area_poligono_corte_m2: number | null;
  area_app_canal_30m_m2: number | null;
  area_app_dentro_area_02_m2: number | null;
  area_leito_canal_4m_m2: number | null;
  extensao_eixo_canal_m: number | null;
}

export interface GeoportalCatalog {
  schema_version: string;
  projeto: {
    nome: string;
    municipio: string;
    drive_root_folder_id: string;
    crs_original: string;
    crs_publicacao: 'EPSG:4326';
    bounds_wgs84: [number, number, number, number];
    intersecao_comum_utm22s: {
      bbox: [number, number, number, number];
      largura_m: number;
      altura_m: number;
      area_aprox_ha: number;
      alinhamento_valido: boolean;
    } | null;
    ultima_sincronizacao: string;
    indicadores_geometria: GeometryIndicators;
  };
  periodos: RasterPeriodItem[];
  camadas_vetoriais: VectorLayerItem[];
  alertas_sincronizacao: SyncAlert[];
}
