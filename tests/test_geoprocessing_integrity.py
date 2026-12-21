"""
Testes automatizados de integridade espacial, schema e catálogo (Fases 3 e 4).
Executa sem dependências externas (apenas stdlib Python).
"""
import json
import unittest
from pathlib import Path

WORKSPACE_ROOT = Path(__file__).resolve().parents[1]
PUBLIC_DIR = WORKSPACE_ROOT / "public"
DATA_DIR = PUBLIC_DIR / "data"

REQUIRED_PERIOD_FIELDS = {
    "id",
    "nome_arquivo",
    "drive_file_id",
    "data_referencia",
    "ano",
    "quinzena",
    "formato",
    "tamanho",
    "crs",
    "bounding_box",
    "resolucao",
    "caminho_arquivo",
    "arquivo_auxiliar",
    "status_validacao",
    "data_sincronizacao",
    "observacoes",
}


class TestGeoprocessingIntegrity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.catalog = json.loads((DATA_DIR / "catalog.json").read_text(encoding="utf-8"))

    def test_catalog_structure_and_chronology(self):
        periods = self.catalog["periodos"]
        self.assertEqual(len(periods), 4, "Devem existir exatamente 4 campanhas reais")
        dates = [p["data_referencia"] for p in periods]
        self.assertEqual(dates, sorted(dates), "Períodos devem estar em ordem cronológica")
        self.assertEqual(dates, ["2026-10-21", "2026-11-05", "2026-11-23", "2026-12-04"])

    def test_period_required_fields_and_files(self):
        for p in self.catalog["periodos"]:
            missing = REQUIRED_PERIOD_FIELDS - set(p.keys())
            self.assertFalse(missing, f"Campos ausentes em {p['id']}: {missing}")
            self.assertEqual(p["status_validacao"], "validado")
            self.assertEqual(p["crs"], "EPSG:31982")
            self.assertTrue(p["drive_file_id"], f"drive_file_id ausente em {p['id']}")

            # Web PNG e World File devem existir
            web_png = PUBLIC_DIR / p["web_preview_url"]
            wld_file = PUBLIC_DIR / p["arquivo_auxiliar"]
            self.assertTrue(web_png.exists() and web_png.stat().st_size > 100_000, f"PNG inválido: {web_png}")
            self.assertTrue(wld_file.exists(), f"World File ausente: {wld_file}")

            # Pirâmide de tiles XYZ deve existir
            self.assertGreater(p["tiles_count"], 50, f"Poucos tiles gerados em {p['id']}")
            tiles_dir = DATA_DIR / "tiles" / p["id"]
            self.assertTrue(tiles_dir.exists())

            # Coordenadas WGS84 válidas em Anápolis-GO
            w, s, e, n = p["bounding_box"]
            self.assertTrue(-49.0 < w < e < -48.9)
            self.assertTrue(-16.4 < s < n < -16.3)

    def test_common_spatial_alignment(self):
        inter = self.catalog["projeto"]["intersecao_comum_utm22s"]
        self.assertTrue(inter["alinhamento_valido"])
        self.assertGreater(inter["largura_m"], 300)
        self.assertGreater(inter["altura_m"], 250)

    def test_vector_layers_geojson_validity(self):
        layers = self.catalog["camadas_vetoriais"]
        real_layers = [l for l in layers if l["quantidade_feicoes"] > 0]
        template_layers = [l for l in layers if l["quantidade_feicoes"] == 0]
        self.assertEqual(len(real_layers), 12)
        self.assertEqual(len(template_layers), 4)

        for lyr in layers:
            self.assertEqual(lyr["crs_publicacao"], "EPSG:4326")
            self.assertEqual(lyr["crs_original"], "EPSG:31982")
            gj_path = PUBLIC_DIR / lyr["arquivo_geojson"]
            self.assertTrue(gj_path.exists(), f"GeoJSON não encontrado: {gj_path}")
            gj = json.loads(gj_path.read_text(encoding="utf-8"))
            self.assertEqual(gj["type"], "FeatureCollection")
            self.assertEqual(len(gj["features"]), lyr["quantidade_feicoes"])
            if lyr["quantidade_feicoes"] > 0:
                self.assertEqual(lyr["status_validacao"], "validado")
                self.assertEqual(lyr["feicoes_invalidas"], 0)
                self.assertTrue(lyr["drive_file_id"])

    def test_sync_log_exists(self):
        log_path = DATA_DIR / "sync_log.json"
        self.assertTrue(log_path.exists())
        entries = json.loads(log_path.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(entries), 1)
        self.assertEqual(entries[0]["status"], "sucesso")


if __name__ == "__main__":
    unittest.main(verbosity=2)
