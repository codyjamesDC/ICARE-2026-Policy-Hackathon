"""Build the simplified, PSGC-keyed map geometry for EDU-MONEYTOR (PRD v1.2 §7.1).

Inputs:  data/External/boundaries/ (from pipeline.fetch_boundaries)
Outputs: outputs/geo_regions.json  (18 regions, feature id = 2-digit PSGC region code)
         outputs/geo_lgu.json      (cities and municipalities, feature id = 10-digit PSGC)
         outputs/geo_coverage.json (shape match counts against the LGU table)

Coordinates are rounded to 3 decimals (~100 m) to keep the files small for the browser.
Province governments get no shape: their area overlaps their towns (PRD §4).
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
BOUNDARIES = ROOT / "data" / "External" / "boundaries"
OUTPUT_DIR = ROOT / "outputs"
SOURCE = "faeldon/philippines-json-maps (PSGC 3Q 2026, MIT licence), low resolution"


def _round(coords: Any, nd: int = 3) -> Any:
    if isinstance(coords, (int, float)):
        return round(float(coords), nd)
    return [_round(c, nd) for c in coords]


def _feature(fid: str, geom: dict[str, Any], props: dict[str, Any]) -> dict[str, Any]:
    return {"type": "Feature", "id": fid, "properties": props,
            "geometry": {"type": geom["type"], "coordinates": _round(geom["coordinates"])}}


def build_geometry(output_dir: Path = OUTPUT_DIR) -> dict[str, Any]:
    if not (BOUNDARIES / "regions.0.001.json").exists():
        raise FileNotFoundError(
            f"{BOUNDARIES} is missing. Download it first: .venv/bin/python -m pipeline.fetch_boundaries"
        )
    output_dir.mkdir(parents=True, exist_ok=True)

    regions = json.loads((BOUNDARIES / "regions.0.001.json").read_text(encoding="utf-8"))
    reg_feats = []
    for ft in regions["features"]:
        code = str(int(ft["properties"]["adm1_psgc"])).zfill(10)[:2]
        reg_feats.append(_feature(code, ft["geometry"], {"name": ft["properties"].get("adm1_en", "")}))

    lgu_feats, seen = [], set()
    for f in sorted((BOUNDARIES / "provdists").glob("*.json")):
        for ft in json.loads(f.read_text(encoding="utf-8"))["features"]:
            if not ft.get("geometry"):
                continue
            code = str(int(ft["properties"]["adm3_psgc"])).zfill(10)
            if code in seen:
                continue
            seen.add(code)
            lgu_feats.append(_feature(code, ft["geometry"], {
                "name": ft["properties"].get("adm3_en", ""),
                "region_code": code[:2],
            }))

    for name, feats in (("geo_regions.json", reg_feats), ("geo_lgu.json", lgu_feats)):
        (output_dir / name).write_text(
            json.dumps({"type": "FeatureCollection", "source": SOURCE, "features": feats}, separators=(",", ":")),
            encoding="utf-8",
        )

    cov: dict[str, Any] = {"source": SOURCE, "region_shapes": len(reg_feats), "lgu_shapes": len(lgu_feats)}
    dim_path = output_dir / "lgu_dim.parquet"
    if dim_path.exists():
        dim = pd.read_parquet(dim_path)
        dim["psgc10"] = dim["psgc10"].astype(str)
        cm = dim[dim["lgu_type"] != "province_government"]
        missing = cm[~cm["psgc10"].isin(seen)]
        cov.update({
            "city_municipality_lgus": int(len(cm)),
            "with_shape": int(len(cm) - len(missing)),
            "without_shape": missing[["psgc10", "name"]].to_dict("records"),
            "province_governments_not_shaded": int((dim["lgu_type"] == "province_government").sum()),
        })
    (output_dir / "geo_coverage.json").write_text(json.dumps(cov, indent=2), encoding="utf-8")
    return cov


if __name__ == "__main__":
    print(json.dumps({k: v for k, v in build_geometry().items() if k != "without_shape"}, indent=2))
