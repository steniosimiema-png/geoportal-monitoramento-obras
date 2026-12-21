"""
Gera versões WebP leves (~500-900 KB) dos ortomosaicos web (2048 px, RGBA)
em public/data/previews/ para publicação direta no GitHub Pages com
carregamento rápido, mantendo os GeoTIFFs e tiles XYZ fora do Git.
"""
import json
import os
import subprocess
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = WORKSPACE_ROOT / "public" / "data"
PREVIEWS_DIR = DATA_DIR / "previews"
QGIS_BIN = Path(r"C:\Program Files\QGIS 3.44.15\bin")
GDAL_TRANSLATE = QGIS_BIN / "gdal_translate.exe"

ENV = os.environ.copy()
ENV["PATH"] = str(QGIS_BIN) + os.pathsep + ENV.get("PATH", "")


def main():
    PREVIEWS_DIR.mkdir(parents=True, exist_ok=True)
    manifest_path = DATA_DIR / "rasters_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    total_bytes = 0
    for period in manifest["periodos"]:
        pid = period["id"]
        src_png = WORKSPACE_ROOT / "public" / period["web_preview_url"]
        out_webp = PREVIEWS_DIR / f"ortomosaico_{pid}.webp"
        r = subprocess.run(
            [
                str(GDAL_TRANSLATE),
                "-of", "WEBP",
                "-co", "QUALITY=80",
                str(src_png),
                str(out_webp),
            ],
            capture_output=True,
            env=ENV,
            timeout=60,
        )
        if r.returncode != 0:
            raise RuntimeError(r.stderr.decode("utf-8", errors="replace"))
        # Remover .aux.xml auxiliar se criado
        aux = Path(str(out_webp) + ".aux.xml")
        aux.unlink(missing_ok=True)

        sz = out_webp.stat().st_size
        total_bytes += sz
        period["web_preview_webp_url"] = f"data/previews/{out_webp.name}"
        period["tamanho_web_webp_bytes"] = sz
        print(f"[WEBP] {out_webp.name}: {sz / 1024:.1f} KB (redução vs PNG: {(1 - sz / src_png.stat().st_size) * 100:.1f}%)")

    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Total 4 WebP georreferenciados: {total_bytes / (1024 * 1024):.2f} MB")


if __name__ == "__main__":
    main()
