"""Validate SEF Watch map shapes against the supplied 3Q 2026 PSGC workbook.

Only the country (region features) and provdists (city/municipality features)
layers are needed. The many municities files contain barangay-level children.
"""

import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

from xlsx_reader import read_sheet


ROOT = Path(__file__).resolve().parent.parent
BOUNDARIES = ROOT / "data/Boundaries/geojson-medres/geojson"
PSGC = ROOT / "data/External/PSGC-3Q-2026-Publication-Datafile.xlsx"
MANIFEST = ROOT / "config/boundaries.v1.json"
LAYERS = {
    "regions": (BOUNDARIES / "country/medres", {"Reg"}, "adm1_psgc"),
    "cities_municipalities": (
        BOUNDARIES / "provdists/medres", {"City", "Mun"}, "adm3_psgc"
    ),
}


def psgc10(value):
    """Keep PSGC identity as a ten-character string, including leading zeroes."""
    raw = str(value).strip()
    if not raw.isdigit() or len(raw) > 10:
        raise ValueError(f"Invalid PSGC code: {value!r}")
    return raw.zfill(10)


def load_psgc():
    rows = read_sheet(str(PSGC), "PSGC")
    header = rows[0]
    code_col = header.index("10-digit PSGC")
    level_col = header.index("Geographic Level")
    return {
        psgc10(row[code_col]): row[level_col]
        for row in rows[1:]
        if len(row) > max(code_col, level_col) and row[code_col].strip().isdigit()
    }


def check_package():
    """Check that all extracted files still match the verified release snapshot."""
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    root = BOUNDARIES.parent
    files = sorted(path for path in root.rglob("*") if path.is_file())
    digest = hashlib.sha256()
    for path in files:
        digest.update(path.relative_to(root).as_posix().encode("utf-8"))
        digest.update(path.read_bytes())
    issues = []
    if len(files) != manifest["extracted_file_count"]:
        issues.append("Extracted file count differs from verified release")
    if digest.hexdigest() != manifest["extracted_content_sha256"]:
        issues.append("Extracted content differs from verified release")
    return {
        "manifest": str(MANIFEST.relative_to(ROOT)),
        "release": manifest["release"],
        "psgc_vintage": manifest["psgc_vintage"],
        "archive_sha256": manifest["archive_sha256"],
        "file_count": len(files),
        "content_sha256": digest.hexdigest(),
        "issues": issues,
    }


def check_layer(directory, expected_levels, property_key, official):
    files = sorted(directory.glob("*.json"))
    issues = []
    codes = []
    feature_levels = Counter()
    digest = hashlib.sha256()

    if not files:
        issues.append(f"No GeoJSON files in {directory.relative_to(ROOT)}")

    for path in files:
        payload = path.read_bytes()
        digest.update(path.name.encode("utf-8"))
        digest.update(payload)
        data = json.loads(payload)
        if data.get("type") != "FeatureCollection":
            issues.append(f"{path.name}: expected FeatureCollection")
            continue
        for feature in data.get("features", []):
            props = feature.get("properties") or {}
            try:
                code = psgc10(feature.get("id"))
                prop_code = psgc10(props.get(property_key))
            except ValueError as exc:
                issues.append(f"{path.name}: {exc}")
                continue
            codes.append(code)
            level = props.get("geo_level")
            feature_levels[str(level)] += 1
            if code != prop_code:
                issues.append(f"{path.name}: feature {code} differs from {property_key} {prop_code}")
            if official.get(code) not in expected_levels:
                issues.append(f"{path.name}: {code} is absent or at the wrong PSGC level")
            geometry = feature.get("geometry") or {}
            if geometry.get("type") not in {"Polygon", "MultiPolygon"} or not geometry.get("coordinates"):
                issues.append(f"{path.name}: {code} has no polygon geometry")

    observed = set(codes)
    wanted = {code for code, level in official.items() if level in expected_levels}
    duplicate_codes = sorted(code for code, count in Counter(codes).items() if count > 1)
    missing_codes = sorted(wanted - observed)
    extra_codes = sorted(observed - wanted)
    if duplicate_codes:
        issues.append(f"Duplicate feature PSGC codes: {len(duplicate_codes)}")
    if missing_codes:
        issues.append(f"Official PSGC units without shapes: {len(missing_codes)}")
    if extra_codes:
        issues.append(f"Shapes without matching official PSGC units: {len(extra_codes)}")

    return {
        "directory": str(directory.relative_to(ROOT)),
        "file_count": len(files),
        "feature_count": len(codes),
        "unique_psgc_count": len(observed),
        "official_psgc_count": len(wanted),
        "feature_levels": dict(sorted(feature_levels.items())),
        "duplicate_psgc": duplicate_codes,
        "missing_psgc": missing_codes,
        "extra_psgc": extra_codes,
        "content_sha256": digest.hexdigest(),
        "issues": issues,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Write the JSON report to this path")
    args = parser.parse_args()

    official = load_psgc()
    package = check_package()
    layers = {
        name: check_layer(directory, levels, prop, official)
        for name, (directory, levels, prop) in LAYERS.items()
    }
    report = {
        "psgc_file": str(PSGC.relative_to(ROOT)),
        "psgc_sha256": hashlib.sha256(PSGC.read_bytes()).hexdigest(),
        "boundary_package": str(BOUNDARIES.relative_to(ROOT)),
        "release_provenance": package,
        "layers": layers,
        "passed": not package["issues"] and all(not layer["issues"] for layer in layers.values()),
    }
    serialized = json.dumps(report, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(serialized, encoding="utf-8")
        print(f"Wrote {args.output}")
    else:
        print(serialized, end="")
    raise SystemExit(0 if report["passed"] else 1)


if __name__ == "__main__":
    main()
