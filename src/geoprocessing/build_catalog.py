"""
Construtor do Catálogo Oficial do Geoportal (catalog.json + sync_log.json)
Combina os manifestos validados da Fase 3 (rasters) e Fase 4 (vetores GeoJSON).
"""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parents[2]


def build_catalog(data_dir: Path):
    rasters_path = data_dir / "rasters_manifest.json"
    vectors_path = data_dir / "vectors_manifest.json"

    rasters = json.loads(rasters_path.read_text(encoding="utf-8"))
    vectors = json.loads(vectors_path.read_text(encoding="utf-8"))

    periods = sorted(rasters["periodos"], key=lambda p: p["data_referencia"])
    layers = vectors["camadas_vetoriais"]
    alerts = rasters.get("alertas", []) + vectors.get("alertas", [])

    # Bounding box global real da obra (união dos rasters validados)
    all_min_lon = min(p["bounding_box"][0] for p in periods)
    all_min_lat = min(p["bounding_box"][1] for p in periods)
    all_max_lon = max(p["bounding_box"][2] for p in periods)
    all_max_lat = max(p["bounding_box"][3] for p in periods)

    now_iso = datetime.now(timezone.utc).isoformat()

    # Métricas reais agregadas a partir das camadas validadas (sem inventar progresso físico)
    by_id = {l["id"]: l for l in layers}
    indicadores_geometria = {
        "area_levantamento_m2": by_id.get("limite_obra", {}).get("area_total_m2_calc"),
        "area_lote_02_m2": by_id.get("limite_area_02", {}).get("area_total_m2_calc"),
        "area_escavacao_m2": by_id.get("areas_intervencao", {}).get("area_total_m2_calc"),
        "area_poligono_corte_m2": by_id.get("poligono_corte", {}).get("area_total_m2_calc"),
        "area_app_canal_30m_m2": by_id.get("app_canal_30m", {}).get("area_total_m2_calc"),
        "area_app_dentro_area_02_m2": by_id.get("app_dentro_area_02", {}).get("area_total_m2_calc"),
        "area_leito_canal_4m_m2": by_id.get("leito_canal_4m", {}).get("area_total_m2_calc"),
        "extensao_eixo_canal_m": by_id.get("eixo_canal", {}).get("extensao_total_m_calc"),
    }

    catalog = {
        "schema_version": "2.0.0",
        "projeto": {
            "nome": "Projeto Assis Business",
            "municipio": "Anápolis - GO",
            "drive_root_folder_id": "1ay7HctbiYdj0VpjZjYUIF-m7gLVYVsW7",
            "crs_original": "EPSG:31982",
            "crs_publicacao": "EPSG:4326",
            "bounds_wgs84": [all_min_lon, all_min_lat, all_max_lon, all_max_lat],
            "intersecao_comum_utm22s": rasters.get("intersecao_comum_utm22s"),
            "ultima_sincronizacao": now_iso,
            "indicadores_geometria": indicadores_geometria,
        },
        "periodos": periods,
        "camadas_vetoriais": layers,
        "alertas_sincronizacao": alerts,
    }

    catalog_path = data_dir / "catalog.json"
    catalog_path.write_text(json.dumps(catalog, indent=2, ensure_ascii=False), encoding="utf-8")

    # Registrar histórico de sincronização
    sync_log_path = data_dir / "sync_log.json"
    history = []
    if sync_log_path.exists():
        try:
            history = json.loads(sync_log_path.read_text(encoding="utf-8"))
        except Exception:
            history = []

    history.insert(0, {
        "timestamp": now_iso,
        "status": "sucesso",
        "periodos_validados": len(periods),
        "camadas_reais": vectors["total_camadas_reais"],
        "camadas_templates": vectors["total_camadas_templates"],
        "total_alertas": len(alerts),
        "origem": rasters.get("fonte_origem"),
    })
    sync_log_path.write_text(json.dumps(history[:50], indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Catálogo oficial gerado em {catalog_path}")
    print(f"Histórico de sincronização atualizado em {sync_log_path}")


def main():
    parser = argparse.ArgumentParser(description="Constrói catalog.json e sync_log.json.")
    parser.add_argument("--data-dir", type=Path, default=WORKSPACE_ROOT / "public" / "data")
    args = parser.parse_args()
    build_catalog(args.data_dir)


if __name__ == "__main__":
    main()
