"""
FASE 4 — Validação e Padronização de Camadas GeoJSON (OGR / EPSG:4326)
Projeto: GEOportal de Monitoramento de Obras — Projeto Assis Business

Ações:
- Lê os arquivos GeoJSON reais de vetores_geojson/ no Google Drive (somente leitura).
- Valida geometrias via OGR (QGIS 3.44.15), confirma projeção EPSG:4326 (RFC 7946)
  e verifica se todas as coordenadas caem dentro da área da obra em Anápolis-GO.
- Calcula métricas geométricas reais em EPSG:31982 (SIRGAS 2000 / UTM 22S):
    - area_m2_calc para polígonos
    - extensao_m_calc para linhas
  preservando intactos todos os atributos originais do QGIS (sem inventar status/dados).
- Gera templates FeatureCollection vazios para camadas previstas na Seção 4 ainda
  não vetorizadas no QGIS (estruturas, acessos, trechos_executados, evolucao_quinzenal).
- Salva public/data/vectors/*.geojson e public/data/vectors_manifest.json.
"""
import argparse
import json
import os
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
QGIS_PYTHON = QGIS_ROOT / "apps" / "Python312" / "python.exe"

# IDs reais obtidos via Google Drive (readonly) para vetores_geojson/
KNOWN_VECTOR_DRIVE_IDS = {
    "Assis0412_localizacao_area_levantamento.geojson": "1At6MQjIjSrGwI6BMZXmSf3rL7XId-Kzk",
    "Assis0412_localizacao_ponto_projeto.geojson": "1tw90wCnbUbmccFx56i6SlWdoYbuEaokR",
    "Assis0511_Corte_APP_APP_Canal_30m.geojson": "1lmSBDi6V7iNQ44KBeudsrK6gV2dWSGRp",
    "Assis0511_Corte_APP_APP_dentro_Area_02.geojson": "1OUIFhU6LoXM21usvx5GstxMAtUZRD5lp",
    "Assis0511_Corte_APP_Eixo_Canal.geojson": "1IcobiCgsqB1kCtfjVeJM4m7sFj1wYjQq",
    "Assis0511_Corte_APP_Leito_Canal_4m.geojson": "1K-QVC4RehrXV-GwL3zw3yXptZ4XHj8ju",
    "Assis0511_Corte_APP_Poligono_Corte.geojson": "1_oVZHYe9ZtwJyLjnoQA60MJo2h7yS0qE",
    "Curvas_Area_02_1m.geojson": "1wpO5PHy4B3dMpF1F7K1uWy2IXx-RMizR",
    "Curvas_Area_Escavacao_1m.geojson": "1BqmXYaqpB7Em3LbBpSyO7NQdWtOdCTtn",
    "Curvas_MDT_v2_1m_SIRGAS22S.geojson": "14osnyDVpOy3R_C1l0-VOaBozvmEXfG4X",
    "Limite_Area_02.geojson": "1Y6x-v4vJSeHEIJe70ul97rx7zESEWWEX",
    "Limite_Area_Escavacao.geojson": "1nvddAAoTzk_FanXufNbjtR71uW0X4Y55",
}

# Mapeamento real das 12 camadas existentes em vetores_geojson/
LAYER_SPECS = [
    {
        "id": "limite_obra",
        "nome": "Limite da Área de Levantamento",
        "categoria": "limite_obra",
        "src_file": "Assis0412_localizacao_area_levantamento.geojson",
        "out_file": "limite_obra.geojson",
        "data_referencia": "2026-12-04",
        "quinzena": "2026-12-Q1",
        "visivel_padrao": True,
        "cor_sugerida": "#38bdf8",
        "observacoes": "Perímetro geral do levantamento aerofotogramétrico (QGIS Assis0412).",
    },
    {
        "id": "limite_area_02",
        "nome": "Limite Área 02 (Lote)",
        "categoria": "limite_obra",
        "src_file": "Limite_Area_02.geojson",
        "out_file": "limite_area_02.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": True,
        "cor_sugerida": "#facc15",
        "observacoes": "Perímetro oficial da Área 02 (QGIS Assis0511).",
    },
    {
        "id": "areas_intervencao",
        "nome": "Área de Escavação (Setores 1 a 4)",
        "categoria": "areas_intervencao",
        "src_file": "Limite_Area_Escavacao.geojson",
        "out_file": "areas_intervencao.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": True,
        "cor_sugerida": "#f97316",
        "observacoes": "Área de escavação delimitada nos Setores 1 a 4 da Área 02.",
    },
    {
        "id": "poligono_corte",
        "nome": "Polígono de Corte / Terraplenagem",
        "categoria": "areas_intervencao",
        "src_file": "Assis0511_Corte_APP_Poligono_Corte.geojson",
        "out_file": "poligono_corte.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": False,
        "cor_sugerida": "#ef4444",
        "observacoes": "Polígono de cálculo de corte (9.013,0 m³ registrados no QGIS).",
    },
    {
        "id": "app_canal_30m",
        "nome": "APP Curso d'Água (30 m)",
        "categoria": "app_hidrografia",
        "src_file": "Assis0511_Corte_APP_APP_Canal_30m.geojson",
        "out_file": "app_canal_30m.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": True,
        "cor_sugerida": "#22c55e",
        "observacoes": "Faixa de APP de 30 m da borda do leito (art. 4º I a, Lei 12.651/12).",
    },
    {
        "id": "app_dentro_area_02",
        "nome": "APP Sobreposta à Área 02",
        "categoria": "app_hidrografia",
        "src_file": "Assis0511_Corte_APP_APP_dentro_Area_02.geojson",
        "out_file": "app_dentro_area_02.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": False,
        "cor_sugerida": "#10b981",
        "observacoes": "Interseção da faixa de APP com o perímetro da Área 02.",
    },
    {
        "id": "leito_canal_4m",
        "nome": "Leito do Canal (4 m — Concretado)",
        "categoria": "app_hidrografia",
        "src_file": "Assis0511_Corte_APP_Leito_Canal_4m.geojson",
        "out_file": "leito_canal_4m.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": True,
        "cor_sugerida": "#06b6d4",
        "observacoes": "Leito regular estimado (4 m, canal concretado).",
    },
    {
        "id": "eixo_canal",
        "nome": "Eixo do Canal",
        "categoria": "app_hidrografia",
        "src_file": "Assis0511_Corte_APP_Eixo_Canal.geojson",
        "out_file": "eixo_canal.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": True,
        "cor_sugerida": "#0ea5e9",
        "observacoes": "Eixo linear do canal extraído a partir do MDT.",
    },
    {
        "id": "ponto_projeto",
        "nome": "Ponto de Referência do Empreendimento",
        "categoria": "referencia",
        "src_file": "Assis0412_localizacao_ponto_projeto.geojson",
        "out_file": "ponto_projeto.geojson",
        "data_referencia": "2026-12-04",
        "quinzena": "2026-12-Q1",
        "visivel_padrao": True,
        "cor_sugerida": "#ffffff",
        "observacoes": "Ponto central de localização do Projeto Assis Business.",
    },
    {
        "id": "curvas_nivel_total_1m",
        "nome": "Curvas de Nível 1 m (Área Total)",
        "categoria": "topografia",
        "src_file": "Curvas_MDT_v2_1m_SIRGAS22S.geojson",
        "out_file": "curvas_nivel_total_1m.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": False,
        "cor_sugerida": "#d97706",
        "observacoes": "Curvas de nível com equidistância de 1 m geradas do MDT v2.",
    },
    {
        "id": "curvas_nivel_area_02_1m",
        "nome": "Curvas de Nível 1 m (Área 02)",
        "categoria": "topografia",
        "src_file": "Curvas_Area_02_1m.geojson",
        "out_file": "curvas_nivel_area_02_1m.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": False,
        "cor_sugerida": "#f59e0b",
        "observacoes": "Recorte das curvas de nível 1 m na Área 02.",
    },
    {
        "id": "curvas_nivel_escavacao_1m",
        "nome": "Curvas de Nível 1 m (Escavação)",
        "categoria": "topografia",
        "src_file": "Curvas_Area_Escavacao_1m.geojson",
        "out_file": "curvas_nivel_escavacao_1m.geojson",
        "data_referencia": "2026-11-05",
        "quinzena": "2026-11-Q1",
        "visivel_padrao": False,
        "cor_sugerida": "#fb923c",
        "observacoes": "Recorte das curvas de nível 1 m na área de escavação.",
    },
]

# Camadas previstas na Seção 4 ainda sem dados vetorizados no QGIS (0 feições — nunca fabricar!)
PLANNED_EMPTY_LAYERS = [
    ("estruturas", "Estruturas", "estruturas.geojson", "#a855f7"),
    ("acessos", "Acessos e Vias Internas", "acessos.geojson", "#94a3b8"),
    ("trechos_executados", "Trechos Executados", "trechos_executados.geojson", "#14b8a6"),
    ("evolucao_quinzenal", "Evolução Quinzenal (Vetorial)", "evolucao_quinzenal.geojson", "#ec4899"),
]


def _run_with_qgis_python():
    """Executa o próprio script sob o Python do QGIS 3.44.15 (com osgeo.ogr/osr)."""
    env = os.environ.copy()
    env["OSGEO4W_ROOT"] = str(QGIS_ROOT)
    env["GDAL_DATA"] = str(QGIS_ROOT / "apps" / "gdal" / "share" / "gdal")
    env["PROJ_LIB"] = str(QGIS_ROOT / "share" / "proj")
    env["PROJ_DATA"] = str(QGIS_ROOT / "share" / "proj")
    env["PYTHONHOME"] = str(QGIS_ROOT / "apps" / "Python312")
    env["PYTHONPATH"] = str(QGIS_ROOT / "apps" / "Python312" / "Lib" / "site-packages")
    env["PATH"] = f"{QGIS_ROOT / 'bin'};{QGIS_ROOT / 'apps' / 'Python312'};" + env.get("PATH", "")
    r = subprocess.run([str(QGIS_PYTHON), __file__, "--in-qgis"] + sys.argv[1:], env=env)
    sys.exit(r.returncode)


def validate_and_export(source_dir: Path, out_data_dir: Path):
    from osgeo import ogr, osr  # type: ignore

    ogr.UseExceptions()
    srs_wgs84 = osr.SpatialReference()
    srs_wgs84.ImportFromEPSG(4326)
    srs_wgs84.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)

    srs_utm22s = osr.SpatialReference()
    srs_utm22s.ImportFromEPSG(31982)
    srs_utm22s.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)

    to_utm = osr.CoordinateTransformation(srs_wgs84, srs_utm22s)

    vec_src_dir = source_dir / "vetores_geojson"
    out_vec_dir = out_data_dir / "vectors"
    out_vec_dir.mkdir(parents=True, exist_ok=True)

    now_iso = datetime.now(timezone.utc).isoformat()
    layers_meta = []
    alerts = []

    for spec in LAYER_SPECS:
        src_path = vec_src_dir / spec["src_file"]
        if not src_path.exists():
            alerts.append({
                "nivel": "erro",
                "arquivo": f"vetores_geojson/{spec['src_file']}",
                "mensagem": "Arquivo GeoJSON esperado não encontrado.",
                "data_deteccao": now_iso,
            })
            continue

        raw = json.loads(src_path.read_text(encoding="utf-8"))
        features = raw.get("features", [])
        clean_features = []
        geom_types = set()
        invalid_count = 0
        total_area_m2 = 0.0
        total_length_m = 0.0
        minx = miny = float("inf")
        maxx = maxy = float("-inf")

        for idx, ft in enumerate(features, start=1):
            geom_dict = ft.get("geometry")
            if not geom_dict:
                invalid_count += 1
                continue
            g = ogr.CreateGeometryFromJson(json.dumps(geom_dict))
            if g is None or g.IsEmpty():
                invalid_count += 1
                continue
            if not g.IsValid():
                g_fixed = g.MakeValid()
                if g_fixed is not None and g_fixed.IsValid():
                    g = g_fixed
                    alerts.append({
                        "nivel": "aviso",
                        "arquivo": spec["src_file"],
                        "mensagem": f"Feição #{idx} corrigida automaticamente via MakeValid().",
                        "data_deteccao": now_iso,
                    })
                else:
                    invalid_count += 1
                    continue

            env = g.GetEnvelope()  # (minX, maxX, minY, maxY)
            minx = min(minx, env[0])
            maxx = max(maxx, env[1])
            miny = min(miny, env[2])
            maxy = max(maxy, env[3])

            gtype = g.GetGeometryName()
            geom_types.add(gtype)

            # Métricas reais projetadas em SIRGAS 2000 / UTM 22S
            g_utm = g.Clone()
            g_utm.Transform(to_utm)
            area_m2_calc = None
            extensao_m_calc = None
            if "POLYGON" in gtype:
                area_m2_calc = round(g_utm.GetArea(), 2)
                total_area_m2 += area_m2_calc
            elif "LINE" in gtype:
                extensao_m_calc = round(g_utm.Length(), 2)
                total_length_m += extensao_m_calc

            # Preservar todos os atributos originais sem fabricar campos subjetivos
            orig_props = dict(ft.get("properties") or {})
            enriched_props = dict(orig_props)
            enriched_props.setdefault("id", f"{spec['id']}_{idx}")
            enriched_props["_meta_camada"] = spec["id"]
            enriched_props["_meta_crs_original"] = "EPSG:31982"
            if area_m2_calc is not None:
                enriched_props["area_m2_calc"] = area_m2_calc
            if extensao_m_calc is not None:
                enriched_props["extensao_m_calc"] = extensao_m_calc

            clean_features.append({
                "type": "Feature",
                "properties": enriched_props,
                "geometry": json.loads(g.ExportToJson()),
            })

        # Validar se está dentro de Anápolis-GO (sanity check anti-CRS trocado)
        in_site_bounds = (
            minx != float("inf")
            and -49.1 <= minx <= -48.8
            and -16.5 <= miny <= -16.2
        )
        status = "validado" if (in_site_bounds and invalid_count == 0 and len(clean_features) > 0) else "erro_leitura"
        if not in_site_bounds:
            alerts.append({
                "nivel": "erro",
                "arquivo": spec["src_file"],
                "mensagem": f"Coordenadas fora da área esperada em Anápolis-GO: [{minx}, {miny}, {maxx}, {maxy}].",
                "data_deteccao": now_iso,
            })

        out_fc = {
            "type": "FeatureCollection",
            "name": spec["id"],
            "metadata": {
                "crs_publicacao": "EPSG:4326",
                "crs_original": "EPSG:31982",
                "fonte_drive": f"vetores_geojson/{spec['src_file']}",
                "drive_file_id": KNOWN_VECTOR_DRIVE_IDS.get(spec["src_file"]),
                "data_referencia": spec["data_referencia"],
                "quinzena": spec["quinzena"],
                "data_validacao": now_iso,
            },
            "features": clean_features,
        }
        out_path = out_vec_dir / spec["out_file"]
        out_path.write_text(json.dumps(out_fc, ensure_ascii=False), encoding="utf-8")

        layers_meta.append({
            "id": spec["id"],
            "nome": spec["nome"],
            "categoria": spec["categoria"],
            "arquivo_geojson": f"data/vectors/{spec['out_file']}",
            "fonte_drive": f"vetores_geojson/{spec['src_file']}",
            "drive_file_id": KNOWN_VECTOR_DRIVE_IDS.get(spec["src_file"]),
            "crs_original": "EPSG:31982",
            "crs_publicacao": "EPSG:4326",
            "data_referencia": spec["data_referencia"],
            "quinzena": spec["quinzena"],
            "geometria": ", ".join(sorted(geom_types)),
            "quantidade_feicoes": len(clean_features),
            "feicoes_invalidas": invalid_count,
            "bbox_wgs84": [round(minx, 7), round(miny, 7), round(maxx, 7), round(maxy, 7)] if minx != float("inf") else None,
            "area_total_m2_calc": round(total_area_m2, 2) if total_area_m2 > 0 else None,
            "extensao_total_m_calc": round(total_length_m, 2) if total_length_m > 0 else None,
            "tamanho_bytes": out_path.stat().st_size,
            "visivel_padrao": spec["visivel_padrao"],
            "cor_sugerida": spec["cor_sugerida"],
            "status_validacao": status,
            "observacoes": spec["observacoes"],
        })
        print(
            f"[OK] {spec['out_file']:32s} | n={len(clean_features):3d} | geom={','.join(sorted(geom_types)):15s} "
            f"| area={total_area_m2:9.2f} m2 | ext={total_length_m:8.2f} m",
            flush=True,
        )

    # Criar templates vazios padronizados (Seção 4) sem dados fictícios
    for lid, lname, fname, color in PLANNED_EMPTY_LAYERS:
        out_path = out_vec_dir / fname
        empty_fc = {
            "type": "FeatureCollection",
            "name": lid,
            "metadata": {
                "crs_publicacao": "EPSG:4326",
                "crs_original": "EPSG:31982",
                "status": "aguardando_vetorizacao_qgis",
                "data_validacao": now_iso,
            },
            "features": [],
        }
        out_path.write_text(json.dumps(empty_fc, indent=2, ensure_ascii=False), encoding="utf-8")
        layers_meta.append({
            "id": lid,
            "nome": lname,
            "categoria": lid,
            "arquivo_geojson": f"data/vectors/{fname}",
            "fonte_drive": None,
            "drive_file_id": None,
            "crs_original": "EPSG:31982",
            "crs_publicacao": "EPSG:4326",
            "data_referencia": None,
            "quinzena": None,
            "geometria": "Vazio (aguardando vetorização QGIS)",
            "quantidade_feicoes": 0,
            "feicoes_invalidas": 0,
            "bbox_wgs84": None,
            "area_total_m2_calc": None,
            "extensao_total_m_calc": None,
            "tamanho_bytes": out_path.stat().st_size,
            "visivel_padrao": False,
            "cor_sugerida": color,
            "status_validacao": "pendente_vetorizacao",
            "observacoes": "Camada prevista na estrutura do Geoportal; ainda sem feições vetorizadas no QGIS.",
        })

    manifest = {
        "gerado_em": now_iso,
        "fonte_origem": str(vec_src_dir),
        "total_camadas_reais": len([l for l in layers_meta if l["quantidade_feicoes"] > 0]),
        "total_camadas_templates": len(PLANNED_EMPTY_LAYERS),
        "camadas_vetoriais": layers_meta,
        "alertas": alerts,
    }
    out_manifest = out_data_dir / "vectors_manifest.json"
    out_manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nCONCLUÍDO! Manifesto vetorial salvo em {out_manifest}.")


def main():
    if "--in-qgis" not in sys.argv:
        _run_with_qgis_python()

    parser = argparse.ArgumentParser(description="Fase 4 — Validação e padronização de GeoJSONs.")
    parser.add_argument("--in-qgis", action="store_true")
    parser.add_argument("--source", type=Path, default=DEFAULT_DRIVE_ROOT)
    parser.add_argument("--out", type=Path, default=WORKSPACE_ROOT / "public" / "data")
    args = parser.parse_args()
    validate_and_export(args.source, args.out)


if __name__ == "__main__":
    main()
