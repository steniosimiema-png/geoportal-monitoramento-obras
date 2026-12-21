"""
FASE 10 — Publicador Seguro de Ativos Públicos (Allowlist + SHA-256)
Projeto: GEOportal de Monitoramento de Obras — Projeto Assis Business

Separa estritamente dados privados (Google Drive) de ativos públicos autorizados:
- Copia SOMENTE arquivos na allowlist pública (catalog.json, sync_log.json,
  vectors/*.geojson, rasters/*/*_web.png, rasters/*/*.wld, tiles/*/*/*/*.png)
  para um diretório de staging limpo (`release_public/`).
- Bloqueia qualquer arquivo bruto (.tif, .gpkg, .psx, .jpg, .mp4, .pdf, .env).
- Calcula hashes SHA-256 de integridade em `release_public/publish_manifest.json`.
- Opcionalmente sincroniza com Cloudflare R2 / S3 (`--target s3`) ou
  Google Cloud Storage (`--target gcs`).
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DATA_DIR = WORKSPACE_ROOT / "public" / "data"
DEFAULT_STAGING_DIR = WORKSPACE_ROOT / "release_public"

BLOCKED_EXTENSIONS = {
    ".tif", ".tiff", ".geotiff", ".gpkg", ".shp", ".dbf", ".shx",
    ".psx", ".qgz", ".qgs", ".jpg", ".jpeg", ".mp4", ".lrf", ".srt",
    ".pdf", ".env", ".pem", ".key",
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def collect_authorized_files(data_dir: Path) -> list[Path]:
    authorized: list[Path] = []

    for root_file in ["catalog.json", "sync_log.json"]:
        p = data_dir / root_file
        if p.exists():
            authorized.append(p)

    vec_dir = data_dir / "vectors"
    if vec_dir.exists():
        for p in sorted(vec_dir.glob("*.geojson")):
            authorized.append(p)

    rasters_dir = data_dir / "rasters"
    if rasters_dir.exists():
        for p in sorted(rasters_dir.rglob("*")):
            if p.is_file() and (p.name.endswith("_web.png") or p.suffix.lower() == ".wld"):
                authorized.append(p)

    tiles_dir = data_dir / "tiles"
    if tiles_dir.exists():
        for p in sorted(tiles_dir.rglob("*.png")):
            if p.is_file():
                authorized.append(p)

    # Double-check blocklist safety guard
    for p in authorized:
        if p.suffix.lower() in BLOCKED_EXTENSIONS:
            raise ValueError(f"Arquivo bloqueado detectado na fila de publicação: {p}")

    return authorized


def stage_release(data_dir: Path, staging_dir: Path) -> dict:
    if staging_dir.exists():
        shutil.rmtree(staging_dir)
    staging_dir.mkdir(parents=True, exist_ok=True)

    files = collect_authorized_files(data_dir)
    manifest_entries = []
    total_bytes = 0

    for src in files:
        rel = src.relative_to(data_dir)
        dst = staging_dir / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        size = dst.stat().st_size
        total_bytes += size
        manifest_entries.append({
            "path": str(rel).replace("\\", "/"),
            "size_bytes": size,
            "sha256": sha256_file(dst),
        })

    manifest = {
        "gerado_em": datetime.now(timezone.utc).isoformat(),
        "total_arquivos": len(manifest_entries),
        "tamanho_total_bytes": total_bytes,
        "tamanho_total_mb": round(total_bytes / (1024 * 1024), 2),
        "politica": "allowlist_publica_estrita",
        "arquivos": manifest_entries,
    }
    (staging_dir / "publish_manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return manifest


def sync_to_remote(staging_dir: Path, target: str, bucket: str, endpoint_url: str | None, dry_run: bool):
    if target == "s3":
        cmd = ["aws", "s3", "sync", str(staging_dir), f"s3://{bucket}", "--delete"]
        if endpoint_url:
            cmd.extend(["--endpoint-url", endpoint_url])
        if dry_run:
            cmd.append("--dryrun")
    elif target == "gcs":
        cmd = ["gcloud", "storage", "rsync", "-r", str(staging_dir), f"gs://{bucket}"]
        if dry_run:
            cmd.append("--dry-run")
    else:
        raise ValueError(f"Target não suportado: {target}")

    print("Executando:", " ".join(cmd))
    r = subprocess.run(cmd)
    if r.returncode != 0:
        raise SystemExit(f"Falha na sincronização remota ({r.returncode}).")


def main():
    parser = argparse.ArgumentParser(description="Empacota e publica ativos públicos autorizados do GEOportal.")
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR)
    parser.add_argument("--staging-dir", type=Path, default=DEFAULT_STAGING_DIR)
    parser.add_argument("--target", choices=["local", "s3", "gcs"], default="local")
    parser.add_argument("--bucket", type=str, default=os.environ.get("PUBLIC_STORAGE_BUCKET", ""))
    parser.add_argument("--endpoint-url", type=str, default=os.environ.get("R2_ENDPOINT_URL"))
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    manifest = stage_release(args.data_dir, args.staging_dir)
    print(
        f"[OK] Pacote público preparado em {args.staging_dir}: "
        f"{manifest['total_arquivos']} arquivos ({manifest['tamanho_total_mb']} MB)."
    )

    if args.target != "local":
        if not args.bucket:
            raise SystemExit("Informe --bucket ou defina PUBLIC_STORAGE_BUCKET no ambiente.")
        sync_to_remote(args.staging_dir, args.target, args.bucket, args.endpoint_url, args.dry_run)


if __name__ == "__main__":
    main()
