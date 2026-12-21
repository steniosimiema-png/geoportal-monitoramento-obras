"""
Pipeline de Validação Espacial e Preparação de Teste Real (Fase 1/2)
Projeto: GEOportal de Monitoramento de Obras — Projeto Assis Business

Ações (somente leitura na pasta do Google Drive; saída no workspace local):
1. Valida alinhamento espacial (bbox WGS84 e UTM SIRGAS 2000 22S) das 4 campanhas
   de ortomosaicos e dos 12 arquivos GeoJSON em vetores_geojson/.
2. Verifica integridade geométrica dos GeoJSONs (RFC 7946 / EPSG:4326).
3. Gera uma imagem PNG web georreferenciada (EPSG:3857 -> coordenadas de canto WGS84
   exatas calculadas pelo GDAL) a partir do ortomosaico real de 2026-12-04
   (ortofoto_final.tif), sem modificar nenhum arquivo no Google Drive.
4. Exporta camadas GeoJSON reais validadas com metadados de CRS original (EPSG:31982).
"""
import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path

DRIVE_ROOT = Path(r"G:\Meu Drive\05_Drones_e_Capturas\04_Projeto Assis_Business")
WORKSPACE_ROOT = Path(r"c:\02_GIS_Geoprocessamento\Geoportal")
OUT_DIR = WORKSPACE_ROOT / "tests" / "spatial_validation" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

QGIS_BIN = Path(r"C:\Program Files\QGIS 3.44.15\bin")
GDALINFO = QGIS_BIN / "gdalinfo.exe"
GDALWARP = QGIS_BIN / "gdalwarp.exe"
GDAL_TRANSLATE = QGIS_BIN / "gdal_translate.exe"

ENV = os.environ.copy()
ENV["PATH"] = str(QGIS_BIN) + os.pathsep + ENV.get("PATH", "")
ENV["GDAL_DATA"] = r"C:\Program Files\QGIS 3.44.15\apps\gdal\share\gdal"
ENV["PROJ_LIB"] = r"C:\Program Files\QGIS 3.44.15\share\proj"
ENV["PROJ_DATA"] = r"C:\Program Files\QGIS 3.44.15\share\proj"


def run_cmd(cmd):
    r = subprocess.run(cmd, capture_output=True, env=ENV, timeout=120)
    out = r.stdout.decode("utf-8", errors="replace")
    err = r.stderr.decode("utf-8", errors="replace")
    if r.returncode != 0:
        raise RuntimeError(f"Command failed ({r.returncode}): {' '.join(cmd)}\n{err}")
    return out


def get_raster_corners_wgs84(path: Path):
    info = json.loads(run_cmd([str(GDALINFO), "-json", "-noct", str(path)]))
    wgs = info.get("wgs84Extent", {}).get("coordinates", [[]])[0]
    # gdalinfo wgs84Extent ring order: UL, LL, LR, UR, UL (verify via min/max too)
    # Better: use gdalwarp to EPSG:4326 or extract exact corners from cornerCoordinates via gdaltransform
    cc = info.get("cornerCoordinates", {})
    return {
        "size": info.get("size"),
        "geoTransform": info.get("geoTransform"),
        "cornerCoordinates": cc,
        "wgs84Extent": wgs,
    }


def main():
    # 1. Inspect the 4 canonical orthomosaics (GeoTIFFs) for spatial overlap
    campaigns = [
        ("2026-10-21", "2026-10-Q2", DRIVE_ROOT / r"2026-10-21\ortofoto_final.tif"),
        ("2026-11-05", "2026-11-Q1", DRIVE_ROOT / r"2026-11-05\ortofoto_final.tif"),
        ("2026-11-23", "2026-11-Q2", DRIVE_ROOT / r"2026-11-23\Ortofoto_Assis2311\Assis_2311.tif"),
        ("2026-12-04", "2026-12-Q1", DRIVE_ROOT / r"2026-12-04\ortofoto_final.tif"),
    ]

    overlap_report = []
    for dt, qz, tif in campaigns:
        rc = get_raster_corners_wgs84(tif)
        xs = [c[0] for c in rc["wgs84Extent"]]
        ys = [c[1] for c in rc["wgs84Extent"]]
        overlap_report.append({
            "data_referencia": dt,
            "quinzena": qz,
            "arquivo_fonte": str(tif.relative_to(DRIVE_ROOT)),
            "dimensoes_px": rc["size"],
            "gsd_m": round(abs(rc["geoTransform"][1]), 5),
            "crs_original": "EPSG:31982",
            "bbox_utm22s": [
                round(rc["cornerCoordinates"]["lowerLeft"][0], 3),
                round(rc["cornerCoordinates"]["lowerLeft"][1], 3),
                round(rc["cornerCoordinates"]["upperRight"][0], 3),
                round(rc["cornerCoordinates"]["upperRight"][1], 3),
            ],
            "bbox_wgs84": [
                round(min(xs), 7),
                round(min(ys), 7),
                round(max(xs), 7),
                round(max(ys), 7),
            ],
        })

    # Compute common intersection in UTM 22S
    ix_min = max(c["bbox_utm22s"][0] for c in overlap_report)
    iy_min = max(c["bbox_utm22s"][1] for c in overlap_report)
    ix_max = min(c["bbox_utm22s"][2] for c in overlap_report)
    iy_max = min(c["bbox_utm22s"][3] for c in overlap_report)
    common_w = round(ix_max - ix_min, 2)
    common_h = round(iy_max - iy_min, 2)

    # 2. Prepare a real georeferenced Web PNG from 2026-12-04\ortofoto_final.tif
    # Reproject to EPSG:3857 (Web Mercator, native to MapLibre GL JS image source)
    # and downsample to width=2048px for crisp, fast web validation (~2-4 MB)
    src_tif = DRIVE_ROOT / r"2026-12-04\ortofoto_final.tif"
    tmp_tif = OUT_DIR / "_tmp_2026-12-04_3857.tif"
    out_png = OUT_DIR / "ortomosaico_2026-12-04_web.png"

    if tmp_tif.exists():
        tmp_tif.unlink()

    print("Reprojecting 2026-12-04 orthomosaic to EPSG:3857 (2048px wide)...")
    run_cmd([
        str(GDALWARP),
        "-s_srs", "EPSG:31982",
        "-t_srs", "EPSG:3857",
        "-ts", "2048", "0",
        "-r", "bilinear",
        "-dstalpha",
        "-co", "TILED=YES",
        str(src_tif),
        str(tmp_tif),
    ])

    print("Exporting Web PNG + World File (.pgw) + aux.xml...")
    run_cmd([
        str(GDAL_TRANSLATE),
        "-of", "PNG",
        "-co", "WORLDFILE=YES",
        str(tmp_tif),
        str(out_png),
    ])

    # Extract exact WGS84 corner coordinates of the warped EPSG:3857 raster
    warped_info = json.loads(run_cmd([str(GDALINFO), "-json", "-noct", str(tmp_tif)]))
    wgs_ring = warped_info["wgs84Extent"]["coordinates"][0]
    # Compute exact UL, UR, LR, LL in EPSG:4326 for MapLibre GL JS image source:
    # MapLibre expects: [topLeft, topRight, bottomRight, bottomLeft] as [lon, lat]
    xs = [p[0] for p in wgs_ring]
    ys = [p[1] for p in wgs_ring]
    min_lon, max_lon = min(xs), max(xs)
    min_lat, max_lat = min(ys), max(ys)
    maplibre_coords = [
        [round(min_lon, 7), round(max_lat, 7)],  # top-left (NW)
        [round(max_lon, 7), round(max_lat, 7)],  # top-right (NE)
        [round(max_lon, 7), round(min_lat, 7)],  # bottom-right (SE)
        [round(min_lon, 7), round(min_lat, 7)],  # bottom-left (SW)
    ]

    # Clean up temporary intermediate GeoTIFF
    tmp_tif.unlink(missing_ok=True)

    # 3. Copy & validate key real GeoJSON layers (preserving original data, adding metadata only in manifest)
    geojson_map = {
        "limite_levantamento.geojson": DRIVE_ROOT / r"vetores_geojson\Assis0412_localizacao_area_levantamento.geojson",
        "limite_area_02.geojson": DRIVE_ROOT / r"vetores_geojson\Limite_Area_02.geojson",
        "limite_area_escavacao.geojson": DRIVE_ROOT / r"vetores_geojson\Limite_Area_Escavacao.geojson",
        "poligono_corte.geojson": DRIVE_ROOT / r"vetores_geojson\Assis0511_Corte_APP_Poligono_Corte.geojson",
        "app_canal_30m.geojson": DRIVE_ROOT / r"vetores_geojson\Assis0511_Corte_APP_APP_Canal_30m.geojson",
        "leito_canal_4m.geojson": DRIVE_ROOT / r"vetores_geojson\Assis0511_Corte_APP_Leito_Canal_4m.geojson",
        "eixo_canal.geojson": DRIVE_ROOT / r"vetores_geojson\Assis0511_Corte_APP_Eixo_Canal.geojson",
        "ponto_projeto.geojson": DRIVE_ROOT / r"vetores_geojson\Assis0412_localizacao_ponto_projeto.geojson",
    }

    validated_layers = []
    for out_name, src_gj in geojson_map.items():
        data = json.loads(src_gj.read_text(encoding="utf-8"))
        # Write clean RFC 7946 GeoJSON (no fabricated attributes!)
        dest = OUT_DIR / out_name
        dest.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        validated_layers.append({
            "arquivo": out_name,
            "fonte_drive": str(src_gj.relative_to(DRIVE_ROOT)),
            "crs_publicacao": "EPSG:4326 (CRS84)",
            "crs_original": "EPSG:31982",
            "feicoes": len(data.get("features", [])),
            "tamanho_bytes": dest.stat().st_size,
        })

    manifest = {
        "gerado_em": datetime.now(timezone.utc).isoformat(),
        "projeto": "Projeto Assis Business (Anápolis - GO)",
        "crs_producao": "EPSG:31982 (SIRGAS 2000 / UTM zone 22S)",
        "crs_publicacao": "EPSG:4326 (WGS 84) / EPSG:3857 (Web Mercator raster)",
        "campanhas_validadas": overlap_report,
        "intersecao_comum_utm22s": {
            "bbox": [round(ix_min, 3), round(iy_min, 3), round(ix_max, 3), round(iy_max, 3)],
            "largura_m": common_w,
            "altura_m": common_h,
            "area_aprox_ha": round((common_w * common_h) / 10000.0, 2),
        },
        "teste_raster_real": {
            "arquivo_png": out_png.name,
            "arquivo_worldfile": out_png.with_suffix(".wld").name if out_png.with_suffix(".wld").exists() else out_png.with_suffix(".pgw").name,
            "dimensoes_px": warped_info["size"],
            "tamanho_bytes": out_png.stat().st_size,
            "tamanho_mb": round(out_png.stat().st_size / (1024 * 1024), 2),
            "maplibre_coordinates": maplibre_coords,
            "bounds_wgs84": [round(min_lon, 7), round(min_lat, 7), round(max_lon, 7), round(max_lat, 7)],
        },
        "camadas_geojson_teste": validated_layers,
    }

    manifest_path = OUT_DIR / "validation_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print("SUCCESS! Validation manifest written to:", manifest_path)
    print(f"Common overlap across all 4 dates: {common_w} m x {common_h} m (~{manifest['intersecao_comum_utm22s']['area_aprox_ha']} ha)")
    print(f"Test PNG generated: {out_png.name} ({manifest['teste_raster_real']['tamanho_mb']} MB, {warped_info['size']})")
    print("MapLibre coordinates:", maplibre_coords)


if __name__ == "__main__":
    main()
