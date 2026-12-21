"""
FASE 9 — Serviço de Sincronização com o Google Drive
Projeto: GEOportal de Monitoramento de Obras — Projeto Assis Business

Fluxo seguro (somente leitura na fonte, zero credenciais no frontend):
1. Opcionalmente consulta a API do Google Drive via CLI `gdrive readonly`
   (quando autenticado) para atualizar os `drive_file_id` reais das novas
   pastas YYYY-MM-DD e arquivos em vetores_geojson/.
2. Executa o pipeline raster (prepare_rasters.py) sobre novas quinzenas,
   gerando tiles XYZ e Web PNGs otimizados sem modificar os arquivos do Drive.
3. Executa o pipeline vetorial (prepare_vectors.py), validando geometrias e
   exportando GeoJSONs padronizados em EPSG:4326.
4. Reconstrói public/data/catalog.json e registra a execução em sync_log.json.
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
GEOPROC_DIR = WORKSPACE_ROOT / "src" / "geoprocessing"
DEFAULT_DRIVE_ROOT_ID = os.environ.get(
    "GOOGLE_DRIVE_FOLDER_ID", "1ay7HctbiYdj0VpjZjYUIF-m7gLVYVsW7"
)
DEFAULT_DRIVE_LOCAL = Path(
    os.environ.get(
        "DRIVE_LOCAL_SOURCE_DIR",
        r"G:\Meu Drive\05_Drones_e_Capturas\04_Projeto Assis_Business",
    )
)


def discover_drive_ids_via_cli(root_folder_id: str) -> dict[str, str]:
    """
    Consulta `gdrive readonly` (somente leitura) para mapear caminhos relativos
    para seus respectivos Google Drive file IDs reais.
    """
    if not shutil.which("gdrive"):
        return {}
    mapping: dict[str, str] = {}
    try:
        r = subprocess.run(
            ["gdrive", "readonly", "ls", root_folder_id, "--json"],
            capture_output=True,
            text=True,
            timeout=30,
        )
        if r.returncode != 0:
            return {}
        top_items = json.loads(r.stdout)
        date_re = re.compile(r"^\d{4}-\d{2}-\d{2}$")
        for item in top_items:
            name = item.get("name", "")
            fid = item.get("id")
            if not fid:
                continue
            if date_re.match(name):
                r2 = subprocess.run(
                    [
                        "gdrive",
                        "readonly",
                        "search",
                        "--parent-id",
                        fid,
                        "--name-contains",
                        "ortofoto_final",
                        "--json",
                    ],
                    capture_output=True,
                    text=True,
                    timeout=30,
                )
                if r2.returncode == 0:
                    for f in json.loads(r2.stdout):
                        if f.get("name") == "ortofoto_final.tif":
                            mapping[f"{name}/ortofoto_final.tif"] = f["id"]
            elif name == "vetores_geojson":
                r3 = subprocess.run(
                    ["gdrive", "readonly", "ls", fid, "--json"],
                    capture_output=True,
                    text=True,
                    timeout=30,
                )
                if r3.returncode == 0:
                    for f in json.loads(r3.stdout):
                        if f.get("name", "").endswith(".geojson"):
                            mapping[f"vetores_geojson/{f['name']}"] = f["id"]
    except Exception as exc:
        print(f"[AVISO] Falha ao consultar gdrive CLI (usando cache local): {exc}")
    return mapping


def apply_drive_ids(data_dir: Path, id_map: dict[str, str]):
    if not id_map:
        return
    catalog_path = data_dir / "catalog.json"
    if not catalog_path.exists():
        return
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    updated = 0
    for p in catalog.get("periodos", []):
        key = p.get("caminho_arquivo")
        if key in id_map and p.get("drive_file_id") != id_map[key]:
            p["drive_file_id"] = id_map[key]
            updated += 1
    for lyr in catalog.get("camadas_vetoriais", []):
        key = lyr.get("fonte_drive")
        if key in id_map and lyr.get("drive_file_id") != id_map[key]:
            lyr["drive_file_id"] = id_map[key]
            updated += 1
    if updated > 0:
        catalog_path.write_text(json.dumps(catalog, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"[SYNC] {updated} drive_file_id(s) atualizados via Google Drive API.")


def main():
    parser = argparse.ArgumentParser(description="Sincroniza Google Drive -> GEOportal (Fases 3, 4 e 9).")
    parser.add_argument("--source", type=Path, default=DEFAULT_DRIVE_LOCAL)
    parser.add_argument("--out", type=Path, default=WORKSPACE_ROOT / "public" / "data")
    parser.add_argument("--drive-folder-id", type=str, default=DEFAULT_DRIVE_ROOT_ID)
    parser.add_argument("--max-zoom", type=int, default=20)
    parser.add_argument("--force", action="store_true", help="Reprocessa todos os tiles/rasters mesmo se já existentes.")
    parser.add_argument("--skip-drive-cli", action="store_true")
    args = parser.parse_args()

    print(f"=== Sincronização GEOportal ({datetime.now(timezone.utc).isoformat()}) ===")
    print(f"Origem local Drive: {args.source}")
    print(f"Saída pública:      {args.out}")

    raster_cmd = [
        sys.executable,
        str(GEOPROC_DIR / "prepare_rasters.py"),
        "--source",
        str(args.source),
        "--out",
        str(args.out),
        "--max-zoom",
        str(args.max_zoom),
    ]
    if args.force:
        raster_cmd.append("--force")

    vector_cmd = [
        sys.executable,
        str(GEOPROC_DIR / "prepare_vectors.py"),
        "--source",
        str(args.source),
        "--out",
        str(args.out),
    ]
    webp_cmd = [
        sys.executable,
        str(GEOPROC_DIR / "generate_webp_previews.py"),
    ]
    catalog_cmd = [
        sys.executable,
        str(GEOPROC_DIR / "build_catalog.py"),
        "--data-dir",
        str(args.out),
    ]

    for label, cmd in [
        ("1/5 Processamento Raster (GDAL)", raster_cmd),
        ("2/5 Geração de Overlays WebP (GitHub Pages)", webp_cmd),
        ("3/5 Validação Vetorial GeoJSON (OGR)", vector_cmd),
        ("4/5 Reconstrução do Catálogo", catalog_cmd),
    ]:
        print(f"\n--- {label} ---")
        res = subprocess.run(cmd)
        if res.returncode != 0:
            raise SystemExit(f"Falha na etapa '{label}' (exit {res.returncode}).")

    if not args.skip_drive_cli:
        print("\n--- 4/4 Atualização de IDs via Google Drive CLI (readonly) ---")
        id_map = discover_drive_ids_via_cli(args.drive_folder_id)
        apply_drive_ids(args.out, id_map)

    print("\nSincronização concluída com sucesso!")


if __name__ == "__main__":
    main()
