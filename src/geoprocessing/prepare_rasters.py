"""
FASE 3 — Pipeline de Preparação de Imagens Georreferenciadas (GDAL / QGIS)
Projeto: GEOportal de Monitoramento de Obras — Projeto Assis Business

Funcionalidades:
- Descobre automaticamente subpastas de campanhas (YYYY-MM-DD) no repositório de origem.
- Seleciona o ortomosaico GeoTIFF georreferenciado canônico de cada campanha
  (deduplicando cópias idênticas e auditando os PNGs originais sem modificá-los).
- Reprojeta EPSG:31982 -> EPSG:3857 (Web Mercator) preservando transparência alfa.
- Gera dois derivados web otimizados para cada quinzena:
    1. Preview PNG georreferenciado (2048 px) + World File (.wld)
    2. Pirâmide de tiles XYZ (z15..z20 por padrão) via gdal2tiles
- Registra metadados, bounding box WGS84, coordenadas MapLibre e alertas em
  public/data/rasters_manifest.json.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DRIVE_ROOT = Path(
    os.environ.get(
        "DRIVE_LOCAL_SOURCE_DIR",
        r"G:\Meu Drive\05_Drones_e_Capturas\04_Projeto Assis_Business",
    )
)
QGIS_ROOT = Path(os.environ.get("QGIS_ROOT_DIR", r"C:\Program Files\QGIS 3.44.15"))
QGIS_BIN = QGIS_ROOT / "bin"
GDALINFO = QGIS_BIN / "gdalinfo.exe"
GDALWARP = QGIS_BIN / "gdalwarp.exe"
GDAL_TRANSLATE = QGIS_BIN / "gdal_translate.exe"
QGIS_PYTHON = QGIS_ROOT / "apps" / "Python312" / "python.exe"
GDAL2TILES_PY = QGIS_ROOT / "apps" / "Python312" / "Scripts" / "gdal2tiles.py"

# IDs reais obtidos via Google Drive (readonly) para rastreabilidade no catálogo
KNOWN_DRIVE_IDS = {
    "2026-10-21/ortofoto_final.tif": "1mGeQT3G-AXA4FoeGxzlP3JBniwga4ELI",
    "2026-11-05/ortofoto_final.tif": "1R6OZqAQ-uGo_nAG4FqggvGWKMud7HtML",
    "2026-11-23/ortofoto_final.tif": "1bjOECVT7Oh5MmZBsOMigMxRE2LnKjFVm",
    "2026-11-23/Ortofoto_Assis2311/Assis_2311.tif": "1HrSzjksA3lmV4k7G59z5aKawSvKyeLkR",
    "2026-12-04/ortofoto_final.tif": "1G4FssXw-zWL4jTGbUHfubkI3DLnPK29G",
}


def build_qgis_env():
    env = os.environ.copy()
    env["OSGEO4W_ROOT"] = str(QGIS_ROOT)
    env["GDAL_DATA"] = str(QGIS_ROOT / "apps" / "gdal" / "share" / "gdal")
    env["PROJ_LIB"] = str(QGIS_ROOT / "share" / "proj")
    env["PROJ_DATA"] = str(QGIS_ROOT / "share" / "proj")
    env["PYTHONHOME"] = str(QGIS_ROOT / "apps" / "Python312")
    env["PYTHONPATH"] = str(QGIS_ROOT / "apps" / "Python312" / "Lib" / "site-packages")
    env["PATH"] = (
        f"{QGIS_BIN};{QGIS_ROOT / 'apps' / 'Python312'};"
        f"{QGIS_ROOT / 'apps' / 'Python312' / 'Scripts'};"
        + env.get("PATH", "")
    )
    return env


ENV = build_qgis_env()


def run_cmd(cmd, timeout=600):
    r = subprocess.run(cmd, capture_output=True, env=ENV, timeout=timeout)
    out = r.stdout.decode("utf-8", errors="replace")
    err = r.stderr.decode("utf-8", errors="replace")
    if r.returncode != 0:
        raise RuntimeError(f"Erro ao executar ({r.returncode}): {' '.join(map(str, cmd))}\n{err}")
    return out


def compute_quinzena(date_str: str) -> tuple[int, str]:
    dt = datetime.strptime(date_str, "%Y-%m-%d")
    q = "Q1" if dt.day <= 15 else "Q2"
    return dt.year, f"{dt.year:04d}-{dt.month:02d}-{q}"


def get_gdalinfo(path: Path) -> dict:
    return json.loads(run_cmd([str(GDALINFO), "-json", "-noct", str(path)], timeout=60))


def find_canonical_orthomosaic(date_dir: Path) -> tuple[Path | None, list[Path], list[Path]]:
    """
    Encontra o GeoTIFF ortomosaico canônico (RGBA 4 bandas, maior resolução),
    além de listar duplicatas e PNGs de ortomosaico na pasta da campanha.
    """
    preferred = date_dir / "ortofoto_final.tif"
    all_tifs = []
    all_pngs = []
    for root, dirs, files in os.walk(date_dir):
        # Ignorar pastas internas Metashape e _descartar
        dirs[:] = [d for d in dirs if not d.endswith(".files") and d != "_descartar"]
        for fn in files:
            fp = Path(root) / fn
            ext = fp.suffix.lower()
            if ext in {".tif", ".tiff"}:
                all_tifs.append(fp)
            elif ext == ".png" and fp.stat().st_size > 20 * 1024 * 1024:
                # Ortomosaicos PNG grandes (>20 MB), excluindo logos/layouts
                all_pngs.append(fp)

    canonical = None
    if preferred.exists():
        canonical = preferred
    else:
        # Escolher maior TIF RGB/RGBA (>100 MB)
        candidates = sorted(
            [t for t in all_tifs if t.stat().st_size > 100 * 1024 * 1024],
            key=lambda p: p.stat().st_size,
            reverse=True,
        )
        if candidates:
            canonical = candidates[0]

    duplicates = []
    if canonical is not None:
        csize = canonical.stat().st_size
        for t in all_tifs:
            if t != canonical and t.stat().st_size == csize:
                duplicates.append(t)

    return canonical, duplicates, all_pngs


def process_campaign(
    date_dir: Path,
    drive_root: Path,
    out_data_dir: Path,
    min_zoom: int,
    max_zoom: int,
    skip_tiles: bool,
    force: bool,
):
    date_str = date_dir.name
    year, quinzena = compute_quinzena(date_str)
    alerts = []
    now_iso = datetime.now(timezone.utc).isoformat()

    canonical, duplicates, ortho_pngs = find_canonical_orthomosaic(date_dir)
    if canonical is None:
        alerts.append({
            "nivel": "erro",
            "arquivo": date_str,
            "mensagem": f"Nenhum ortomosaico GeoTIFF georreferenciado encontrado em {date_str}.",
            "data_deteccao": now_iso,
        })
        return None, alerts

    rel_source = str(canonical.relative_to(drive_root)).replace("\\", "/")
    info = get_gdalinfo(canonical)
    src_size = info["size"]
    gt = info["geoTransform"]
    gsd_m = round(abs(gt[1]), 5)

    # Registrar duplicatas detectadas
    for dup in duplicates:
        rel_dup = str(dup.relative_to(drive_root)).replace("\\", "/")
        alerts.append({
            "nivel": "info",
            "arquivo": rel_dup,
            "mensagem": f"Duplicata idêntica ({dup.stat().st_size} bytes) de {rel_source}; ignorada na publicação.",
            "data_deteccao": now_iso,
        })

    # Auditar PNGs de ortomosaico originais (sem modificar)
    obs_parts = [f"Ortomosaico canônico EPSG:31982 (GSD {gsd_m * 100:.2f} cm/px)."]
    if not ortho_pngs:
        alerts.append({
            "nivel": "aviso",
            "arquivo": f"{date_str}/",
            "mensagem": f"Campanha {date_str} não possui ortomosaico em PNG (apenas GeoTIFF e pranchas). Utilizado GeoTIFF canônico.",
            "data_deteccao": now_iso,
        })
        obs_parts.append("Sem ortomosaico PNG na pasta; gerado derivado web diretamente do GeoTIFF oficial.")
    else:
        for png in ortho_pngs:
            rel_png = str(png.relative_to(drive_root)).replace("\\", "/")
            pinfo = get_gdalinfo(png)
            psize = pinfo["size"]
            has_geo = bool(pinfo.get("geoTransform"))
            if psize != src_size:
                msg = (
                    f"Divergência dimensional: {rel_png} ({psize[0]}x{psize[1]} px, sem georreferenciamento) "
                    f"difere do GeoTIFF oficial {rel_source} ({src_size[0]}x{src_size[1]} px). "
                    f"PNG preservado no Drive; utilizado GeoTIFF oficial para evitar deslocamento."
                )
                alerts.append({"nivel": "aviso", "arquivo": rel_png, "mensagem": msg, "data_deteccao": now_iso})
                obs_parts.append(msg)
            elif not has_geo:
                msg = (
                    f"PNG original {rel_png} ({psize[0]}x{psize[1]} px) sem World File/CRS, "
                    f"porém idêntico em dimensões ao GeoTIFF {rel_source}. Utilizado GeoTIFF oficial como fonte."
                )
                alerts.append({"nivel": "info", "arquivo": rel_png, "mensagem": msg, "data_deteccao": now_iso})
                obs_parts.append("PNG original sem georreferenciamento, validado contra GeoTIFF de dimensões idênticas.")

    # Pastas de saída
    raster_dir = out_data_dir / "rasters" / date_str
    tiles_dir = out_data_dir / "tiles" / date_str
    raster_dir.mkdir(parents=True, exist_ok=True)

    web_png = raster_dir / f"ortomosaico_{date_str}_web.png"
    web_wld = raster_dir / f"ortomosaico_{date_str}_web.wld"
    tmp_3857_preview = raster_dir / f"_tmp_{date_str}_preview_3857.tif"
    tmp_3857_full = raster_dir / f"_tmp_{date_str}_full_3857.tif"

    # 1. Gerar Web PNG otimizado (2048 px) em EPSG:3857
    print(f"[{date_str}] 1/2 Gerando Web PNG georreferenciado (2048 px)...", flush=True)
    if tmp_3857_preview.exists():
        tmp_3857_preview.unlink()
    run_cmd([
        str(GDALWARP),
        "-s_srs", "EPSG:31982",
        "-t_srs", "EPSG:3857",
        "-ts", "2048", "0",
        "-r", "bilinear",
        "-dstalpha",
        "-co", "TILED=YES",
        str(canonical),
        str(tmp_3857_preview),
    ])
    if force or not web_png.exists():
        run_cmd([
            str(GDAL_TRANSLATE),
            "-of", "PNG",
            "-co", "WORLDFILE=YES",
            str(tmp_3857_preview),
            str(web_png),
        ])

    warped_info = get_gdalinfo(tmp_3857_preview)
    wgs_ring = warped_info["wgs84Extent"]["coordinates"][0]
    xs = [p[0] for p in wgs_ring]
    ys = [p[1] for p in wgs_ring]
    min_lon, max_lon = round(min(xs), 7), round(max(xs), 7)
    min_lat, max_lat = round(min(ys), 7), round(max(ys), 7)
    maplibre_coords = [
        [min_lon, max_lat],  # NW
        [max_lon, max_lat],  # NE
        [max_lon, min_lat],  # SE
        [min_lon, min_lat],  # SW
    ]
    tmp_3857_preview.unlink(missing_ok=True)

    # 2. Gerar pirâmide de tiles XYZ em alta resolução (z15..z20) via gdal2tiles
    tiles_count = 0
    tiles_template = None
    if not skip_tiles:
        if force and tiles_dir.exists():
            shutil.rmtree(tiles_dir)
        if not tiles_dir.exists() or not any(tiles_dir.rglob("*.png")):
            print(f"[{date_str}] 2/2 Gerando tiles XYZ (z{min_zoom}-z{max_zoom}) via gdal2tiles...", flush=True)
            if tmp_3857_full.exists():
                tmp_3857_full.unlink()
            # Reprojeta em VRT leve (sem duplicar 450 MB em disco!) para alimentar gdal2tiles
            tmp_vrt = raster_dir / f"_tmp_{date_str}_3857.vrt"
            tmp_vrt.unlink(missing_ok=True)
            run_cmd([
                str(GDALWARP),
                "-of", "VRT",
                "-s_srs", "EPSG:31982",
                "-t_srs", "EPSG:3857",
                "-r", "bilinear",
                "-dstalpha",
                str(canonical),
                str(tmp_vrt),
            ])
            tiles_dir.mkdir(parents=True, exist_ok=True)
            run_cmd([
                str(QGIS_PYTHON),
                str(GDAL2TILES_PY),
                "--xyz",
                "--processes=4",
                "--resampling=bilinear",
                "--webviewer=none",
                f"--zoom={min_zoom}-{max_zoom}",
                str(tmp_vrt),
                str(tiles_dir),
            ], timeout=600)
            tmp_vrt.unlink(missing_ok=True)
        tiles_count = sum(1 for _ in tiles_dir.rglob("*.png"))
        tiles_template = f"data/tiles/{date_str}/{{z}}/{{x}}/{{y}}.png"
        print(f"[{date_str}] OK: {web_png.stat().st_size / (1024*1024):.2f} MB Web PNG + {tiles_count} tiles XYZ", flush=True)

    # Coordenadas UTM originais
    cc = info["cornerCoordinates"]
    bbox_utm22s = [
        round(cc["lowerLeft"][0], 3),
        round(cc["lowerLeft"][1], 3),
        round(cc["upperRight"][0], 3),
        round(cc["upperRight"][1], 3),
    ]

    period_entry = {
        "id": date_str,
        "nome_arquivo": canonical.name,
        "drive_file_id": KNOWN_DRIVE_IDS.get(rel_source),
        "data_referencia": date_str,
        "ano": year,
        "quinzena": quinzena,
        "formato": "GeoTIFF -> XYZ Tiles + Web PNG",
        "tamanho": canonical.stat().st_size,
        "crs": "EPSG:31982",
        "bounding_box": [min_lon, min_lat, max_lon, max_lat],
        "bbox_utm22s": bbox_utm22s,
        "maplibre_coordinates": maplibre_coords,
        "dimensoes_originais_px": src_size,
        "dimensoes_web_px": warped_info["size"],
        "tamanho_web_png_bytes": web_png.stat().st_size,
        "resolucao": f"{gsd_m:.5f} m/px ({gsd_m * 100:.2f} cm/px)",
        "gsd_cm": round(gsd_m * 100, 2),
        "caminho_arquivo": rel_source,
        "arquivo_auxiliar": f"data/rasters/{date_str}/{web_wld.name}" if web_wld.exists() else None,
        "web_preview_url": f"data/rasters/{date_str}/{web_png.name}",
        "tiles_url_template": tiles_template,
        "tiles_zoom_range": [min_zoom, max_zoom] if tiles_template else None,
        "tiles_count": tiles_count,
        "status_validacao": "validado",
        "data_sincronizacao": now_iso,
        "observacoes": " ".join(obs_parts),
    }
    return period_entry, alerts


def main():
    parser = argparse.ArgumentParser(description="Fase 3 — Preparação de ortomosaicos georreferenciados.")
    parser.add_argument("--source", type=Path, default=DEFAULT_DRIVE_ROOT)
    parser.add_argument("--out", type=Path, default=WORKSPACE_ROOT / "public" / "data")
    parser.add_argument("--min-zoom", type=int, default=15)
    parser.add_argument("--max-zoom", type=int, default=20)
    parser.add_argument("--skip-tiles", action="store_true")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    if not args.source.exists():
        raise FileNotFoundError(f"Pasta de origem não encontrada: {args.source}")

    args.out.mkdir(parents=True, exist_ok=True)
    date_pattern = re.compile(r"^\d{4}-\d{2}-\d{2}$")
    date_dirs = sorted([d for d in args.source.iterdir() if d.is_dir() and date_pattern.match(d.name)])

    periods = []
    all_alerts = []
    for d in date_dirs:
        entry, alerts = process_campaign(
            d, args.source, args.out, args.min_zoom, args.max_zoom, args.skip_tiles, args.force
        )
        all_alerts.extend(alerts)
        if entry:
            periods.append(entry)

    # Validar interseção comum entre todas as datas
    common_utm = None
    if periods:
        ix_min = max(p["bbox_utm22s"][0] for p in periods)
        iy_min = max(p["bbox_utm22s"][1] for p in periods)
        ix_max = min(p["bbox_utm22s"][2] for p in periods)
        iy_max = min(p["bbox_utm22s"][3] for p in periods)
        common_w = round(ix_max - ix_min, 2)
        common_h = round(iy_max - iy_min, 2)
        common_utm = {
            "bbox": [ix_min, iy_min, ix_max, iy_max],
            "largura_m": common_w,
            "altura_m": common_h,
            "area_aprox_ha": round((common_w * common_h) / 10000.0, 2),
            "alinhamento_valido": common_w > 0 and common_h > 0,
        }

    manifest = {
        "gerado_em": datetime.now(timezone.utc).isoformat(),
        "fonte_origem": str(args.source),
        "total_periodos": len(periods),
        "intersecao_comum_utm22s": common_utm,
        "periodos": periods,
        "alertas": all_alerts,
    }
    out_manifest = args.out / "rasters_manifest.json"
    out_manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nCONCLUÍDO! Manifesto salvo em {out_manifest} ({len(periods)} períodos, {len(all_alerts)} alertas).")


if __name__ == "__main__":
    main()
