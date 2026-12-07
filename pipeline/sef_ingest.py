"""Stage 1-5 ingestion, geography resolution, and validation for EDU-MONEYTOR.

Reads the BLGF SEF panel (`data/LGF/SEF/lgu_sef_2009_2025.csv`) without modifying
any raw source files, verifies keys and units, resolves PSGC 10-digit geography,
income class (PSGC 3Q 2026 with ARI fallback), and current 18-region mapping
(including NIR), builds the canonical `lgu_dim` and `sef_annual` tables, and
reconciles expenditure categories and SRE collection cross-checks.
"""

from __future__ import annotations

import csv
import hashlib
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

try:
    from pipeline.build_sef_psgc_crosswalk import (
        auto_match,
        build_alias_index,
        clean,
        norm,
        resolve_provinces,
    )
    from pipeline.xlsx_reader import read_sheet
except ImportError:  # pragma: no cover - direct script execution fallback
    from build_sef_psgc_crosswalk import (  # type: ignore[no-redef]
        auto_match,
        build_alias_index,
        clean,
        norm,
        resolve_provinces,
    )
    from xlsx_reader import read_sheet  # type: ignore[no-redef]

PIPELINE_VERSION = "1.0.0"
GEOGRAPHY_VERSION = "PSGC-3Q-2026"
EXPECTED_FISCAL_YEARS = set(range(2009, 2026))
VALID_SOURCE_SHEETS = {"Income", "Expenditures"}
VALID_INCOME_CLASSES = ("1st", "2nd", "3rd", "4th", "5th", "6th")

EXP_PREFIX = (
    "Expenditures | Expenditures on Education, Culture & Sports/Manpower "
    "Development from the Special Education Fund by Office | "
)

COLLECTIONS_COL = "Income | RPT Collections (SEF)"
TOTAL_EXPENDITURE_COL = f"{EXP_PREFIX}Total Expenditures"

EXPENDITURE_CATEGORY_MAP: dict[str, str] = {
    f"{EXP_PREFIX}General Administration": "general_admin_php",
    f"{EXP_PREFIX}Education Subsidiary Services": "education_subsidiary_services_php",
    f"{EXP_PREFIX}Elementary School": "elementary_php",
    f"{EXP_PREFIX}Secondary School": "secondary_php",
    f"{EXP_PREFIX}Vocational/Technical School": "vocational_technical_php",
    f"{EXP_PREFIX}University/College Education School": "university_college_php",
    f"{EXP_PREFIX}Adult Education": "adult_education_php",
    f"{EXP_PREFIX}Maintenance Of Sports Center, Athletic Fields, Playground": "sports_maintenance_php",
    f"{EXP_PREFIX}Manpower Development Management Tool": "manpower_dev_tool_php",
    f"{EXP_PREFIX}Others": "others_php",
    f"{EXP_PREFIX}Loan Amortization-Domestic(Debt Service-Principal)": "loan_amortization_php",
    f"{EXP_PREFIX}Interest Payment-Domestic(Debt Service-Interest)": "interest_payment_php",
}

OTHER_CATEGORY_OUTPUT_COLS = [
    "education_subsidiary_services_php",
    "vocational_technical_php",
    "university_college_php",
    "adult_education_php",
    "sports_maintenance_php",
    "manpower_dev_tool_php",
    "loan_amortization_php",
    "interest_payment_php",
]

REQUIRED_SEF_COLUMNS = [
    "fiscal_year",
    "source_file",
    "source_sheet",
    "source_units",
    "Region",
    "Province",
    "LGU Name",
    "LGU Type",
    COLLECTIONS_COL,
    TOTAL_EXPENDITURE_COL,
    *EXPENDITURE_CATEGORY_MAP.keys(),
]

SRE_SEF_COL = (
    "CURRENT OPERATING INCOME | LOCAL SOURCES | TAX REVENUE | "
    "Real Property Tax | Special Education Fund"
)

RECONCILE_TOL_ABS_PHP = 1.0
RECONCILE_TOL_REL = 1e-4
SRE_AGREE_TOL_REL = 0.01
SRE_AGREE_TOL_ABS_PHP = 1000.0


def _compute_sha256(path: Path) -> str:
    """Return hex SHA-256 checksum of a file without modifying it."""
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _parse_float(raw: str | None) -> tuple[float | None, bool]:
    """Parse a numeric string, returning (value, is_nonnumeric)."""
    text = (raw or "").strip()
    if text == "":
        return None, False
    try:
        return float(text), False
    except ValueError:
        return None, True


def _normalize_income_class(raw: str | None) -> str | None:
    """Normalize PSGC or ARI income class strings to 1st..6th, or None if unavailable."""
    if not raw:
        return None
    cleaned = re.sub(r"\s+", " ", raw.strip()).rstrip("*")
    match = re.match(r"^(1st|2nd|3rd|4th|5th|6th)\b", cleaned, flags=re.IGNORECASE)
    if not match:
        return None
    return match.group(1).lower()


def _map_lgu_type(psgc_level: str, city_class: str) -> str:
    """Map PSGC geographic level and city class to canonical EDU-MONEYTOR lgu_type."""
    if psgc_level == "Prov":
        return "province_government"
    if psgc_level == "Mun":
        return "municipality"
    if psgc_level == "City":
        return "highly_urbanized_city" if city_class == "HUC" else "component_city"
    raise ValueError(f"Unexpected PSGC geographic level for SEF unit: {psgc_level!r}")


def _read_optional_csv(path: Path) -> list[dict[str, str]]:
    """Read non-empty rows from a CSV file if it exists."""
    if not path.exists():
        return []
    with path.open(newline="", encoding="utf-8") as fh:
        return [
            row
            for row in csv.DictReader(fh)
            if any((val or "").strip() for val in row.values())
        ]


# ------------------------------------------------------------------ Stage 1
def profile_sef_source(sef_path: Path) -> tuple[dict[str, Any], list[tuple[int, dict[str, str]]]]:
    """Stage 1: Snapshot, validate schema/units, and profile the raw SEF CSV."""
    if not sef_path.exists():
        raise FileNotFoundError(f"SEF source CSV not found: {sef_path}")

    sha256 = _compute_sha256(sef_path)
    extracted_at = datetime.now(timezone.utc).isoformat()

    with sef_path.open(newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        fieldnames = list(reader.fieldnames or [])
        missing_cols = [col for col in REQUIRED_SEF_COLUMNS if col not in fieldnames]
        if missing_cols:
            raise ValueError(f"SEF CSV is missing required columns: {missing_cols}")

        indexed_rows: list[tuple[int, dict[str, str]]] = []
        sheet_counts: Counter[str] = Counter()
        unit_counts: Counter[str] = Counter()
        years: set[int] = set()
        grouped_counts: Counter[tuple[int, str, str]] = Counter()

        for csv_row_num, row in enumerate(reader, start=2):
            sheet = (row.get("source_sheet") or "").strip()
            units = (row.get("source_units") or "").strip()
            fy_raw = (row.get("fiscal_year") or "").strip()
            lgu_type = (row.get("LGU Type") or "").strip()

            if sheet not in VALID_SOURCE_SHEETS:
                raise ValueError(
                    f"Unexpected source_sheet {sheet!r} at CSV row {csv_row_num}"
                )
            if units != "PHP":
                raise ValueError(
                    f"Unexpected source_units {units!r} at CSV row {csv_row_num}; expected 'PHP'"
                )
            try:
                fy = int(fy_raw)
            except ValueError as exc:
                raise ValueError(
                    f"Non-integer fiscal_year {fy_raw!r} at CSV row {csv_row_num}"
                ) from exc

            sheet_counts[sheet] += 1
            unit_counts[units] += 1
            years.add(fy)
            grouped_counts[(fy, lgu_type, sheet)] += 1
            indexed_rows.append((csv_row_num, row))

    if not indexed_rows:
        raise ValueError(f"SEF source CSV contains 0 data rows: {sef_path}")

    breakdown = [
        {
            "fiscal_year": fy,
            "lgu_type": lgu_type,
            "source_sheet": sheet,
            "row_count": count,
        }
        for (fy, lgu_type, sheet), count in sorted(grouped_counts.items())
    ]

    field_types = {
        col: (
            "int"
            if col == "fiscal_year"
            else "float"
            if col == COLLECTIONS_COL or col.startswith("Expenditures | Expenditures on Education")
            else "str"
        )
        for col in fieldnames
    }

    profile: dict[str, Any] = {
        "source_path": str(sef_path),
        "sha256": sha256,
        "total_csv_rows": len(indexed_rows),
        "total_csv_lines": len(indexed_rows) + 1,
        "extraction_timestamp": extracted_at,
        "pipeline_version": PIPELINE_VERSION,
        "fiscal_year_min": min(years),
        "fiscal_year_max": max(years),
        "fiscal_years": sorted(years),
        "unexpected_fiscal_years": sorted(years - EXPECTED_FISCAL_YEARS),
        "source_sheets": dict(sorted(sheet_counts.items())),
        "source_units": dict(sorted(unit_counts.items())),
        "units_verified_nominal_php": True,
        "columns": fieldnames,
        "field_types": field_types,
        "row_counts_by_year_type_sheet": breakdown,
    }
    return profile, indexed_rows


# ------------------------------------------------------------------ Stage 2
def audit_sef_keys(indexed_rows: list[tuple[int, dict[str, str]]]) -> dict[str, Any]:
    """Stage 2: Audit SEF key uniqueness with and without LGU Type; block conflicts."""
    full_groups: dict[tuple[str, str, str, str, str, str], list[int]] = defaultdict(list)
    join_groups: dict[tuple[str, str, str, str, str], list[int]] = defaultdict(list)
    no_type_groups: dict[
        tuple[str, str, str, str, str], list[tuple[int, str]]
    ] = defaultdict(list)

    for csv_row, row in indexed_rows:
        fy = row["fiscal_year"].strip()
        reg = row["Region"].strip()
        prov = row["Province"].strip()
        name = row["LGU Name"].strip()
        ltype = row["LGU Type"].strip()
        sheet = row["source_sheet"].strip()

        full_groups[(fy, reg, prov, name, ltype, sheet)].append(csv_row)
        join_groups[(fy, prov, name, ltype, sheet)].append(csv_row)
        no_type_groups[(fy, reg, prov, name, sheet)].append((csv_row, ltype))

    full_dups = {k: v for k, v in full_groups.items() if len(v) > 1}
    join_dups = {k: v for k, v in join_groups.items() if len(v) > 1}
    apparent_dups = {k: v for k, v in no_type_groups.items() if len(v) > 1}

    by_sheet: Counter[str] = Counter()
    all_distinct_types = True
    apparent_samples: list[dict[str, Any]] = []
    for key, entries in sorted(apparent_dups.items()):
        fy, reg, prov, name, sheet = key
        by_sheet[sheet] += 1
        types = [t for _, t in entries]
        if len(set(types)) != len(types):
            all_distinct_types = False
        apparent_samples.append(
            {
                "fiscal_year": int(fy),
                "region": reg,
                "province": prov,
                "lgu_name": name,
                "source_sheet": sheet,
                "lgu_types": sorted(types),
                "csv_rows": [r for r, _ in entries],
            }
        )

    if full_dups or join_dups:
        sample = list(full_dups.items())[:5] or list(join_dups.items())[:5]
        raise ValueError(
            f"Unresolved conflicting/duplicate SEF keys detected "
            f"(full_key={len(full_dups)}, join_key={len(join_dups)}): {sample}"
        )

    return {
        "full_key_columns": [
            "fiscal_year",
            "Region",
            "Province",
            "LGU Name",
            "LGU Type",
            "source_sheet",
        ],
        "join_key_columns": [
            "fiscal_year",
            "Province",
            "LGU Name",
            "LGU Type",
            "source_sheet",
        ],
        "full_key_duplicate_count": len(full_dups),
        "join_key_duplicate_count": len(join_dups),
        "conflicting_keys_count": len(full_dups) + len(join_dups),
        "apparent_duplicates_without_lgu_type_count": len(apparent_dups),
        "apparent_duplicates_by_sheet": dict(sorted(by_sheet.items())),
        "apparent_duplicates_distinct_types_verified": all_distinct_types,
        "dropped_for_apparent_duplication": 0,
        "apparent_duplicates_detail": apparent_samples,
    }


# ------------------------------------------------------------------ Stage 3
def load_psgc_catalog(
    psgc_path: Path,
) -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]], dict[str, str]]:
    """Load LGU units, provinces, and canonical 18 region names from PSGC workbook."""
    if not psgc_path.exists():
        raise FileNotFoundError(f"PSGC workbook not found: {psgc_path}")

    regions: dict[str, str] = {}
    try:
        ns_rows = read_sheet(str(psgc_path), "National Summary")
        for row in ns_rows:
            if row and re.fullmatch(r"\d{10}", (row[0] or "").strip()):
                code2 = row[0].strip()[:2]
                rname = clean(row[2]) if len(row) > 2 else ""
                if rname:
                    regions[code2] = rname
    except KeyError:
        pass

    psgc_rows = read_sheet(str(psgc_path), "PSGC")
    if not psgc_rows:
        raise ValueError(f"PSGC sheet is empty in {psgc_path}")
    header = [h.strip() for h in psgc_rows[0]]

    def _find_col(prefix: str) -> int:
        for idx, col_name in enumerate(header):
            if col_name == prefix or col_name.startswith(prefix):
                return idx
        raise KeyError(f"Required PSGC column starting with {prefix!r} not found in {header}")

    col_code = _find_col("10-digit PSGC")
    col_name = _find_col("Name")
    col_level = _find_col("Geographic Level")
    col_old = _find_col("Old names")
    col_city_class = _find_col("City Class")
    col_income = _find_col("Income")

    units: dict[str, dict[str, Any]] = {}
    for raw in psgc_rows[1:]:
        row = raw + [""] * (len(header) - len(raw))
        code = row[col_code].strip()
        level = row[col_level].strip()
        if not re.fullmatch(r"\d{10}", code):
            continue
        if level == "Reg":
            code2 = code[:2]
            if code2 not in regions:
                regions[code2] = clean(row[col_name])
            continue
        if level not in ("Prov", "City", "Mun"):
            continue
        raw_inc = row[col_income].strip()
        units[code] = {
            "psgc10": code,
            "name": clean(row[col_name]),
            "level": level,
            "city_class": row[col_city_class].strip(),
            "income_class_raw": raw_inc,
            "income_class": _normalize_income_class(raw_inc),
            "old_names": [clean(x) for x in re.split(r"[,;]", row[col_old]) if x.strip()],
            "prov5": code[:5],
            "region_code": code[:2],
        }

    provinces = {u["prov5"]: u for u in units.values() if u["level"] == "Prov"}
    for u in units.values():
        u["has_province"] = u["prov5"] in provinces

    if len(regions) < 18:
        raise ValueError(f"Expected 18 PSGC regions including NIR; found {len(regions)}: {regions}")

    return units, provinces, regions


def _make_psgc_resolver(
    cw_lookup: dict[tuple[str, str, str], dict[str, str]],
    units: dict[str, dict[str, Any]],
    provinces: dict[str, dict[str, Any]],
    alias_index: dict[str, list[tuple[dict[str, Any], bool]]],
    province_fixes: dict[str, str],
    name_fixes: dict[tuple[str, str, str], dict[str, str]],
):
    """Return a cached resolver mapping (province, lgu_name, lgu_type) -> psgc10."""
    prov_fixes_norm = {norm(k): v for k, v in province_fixes.items()}
    name_fixes_norm = {(norm(k[0]), norm(k[1]), k[2]): v for k, v in name_fixes.items()}
    cache: dict[tuple[str, str, str], str] = {}

    def _resolve(province: str, lgu_name: str, lgu_type: str) -> str:
        key = (province, lgu_name, lgu_type)
        if key in cache:
            return cache[key]

        if key in cw_lookup:
            res = cw_lookup[key].get("psgc10", "").strip()
            cache[key] = res
            return res

        nf = name_fixes.get(key) or name_fixes_norm.get(
            (norm(province), norm(lgu_name), lgu_type)
        )
        if nf:
            res = nf["psgc10"].strip() if nf["action"].strip() == "map" else ""
            cache[key] = res
            return res

        if province in province_fixes:
            prov_codes = resolve_provinces(province, provinces, province_fixes)
        elif norm(province) in prov_fixes_norm:
            names = [n.strip() for n in prov_fixes_norm[norm(province)].split(";") if n.strip()]
            wanted = {norm(n) for n in names}
            prov_codes = {p5 for p5, u in provinces.items() if norm(u["name"]) in wanted}
        else:
            prov_codes = resolve_provinces(province, provinces, province_fixes)

        unit, _ = auto_match(key, prov_codes, alias_index, provinces)
        res = unit["psgc10"] if unit else ""
        cache[key] = res
        return res

    return _resolve


def load_ari_income_classes(
    ari_path: Path,
    cw_lookup: dict[tuple[str, str, str], dict[str, str]],
    units: dict[str, dict[str, Any]],
    provinces: dict[str, dict[str, Any]],
    alias_index: dict[str, list[tuple[dict[str, Any], bool]]],
    province_fixes: dict[str, str],
    name_fixes: dict[tuple[str, str, str], dict[str, str]],
) -> dict[str, str]:
    """Build latest valid normalized income class per PSGC10 from ARI as fallback."""
    if not ari_path.exists():
        return {}

    resolve_psgc = _make_psgc_resolver(
        cw_lookup, units, provinces, alias_index, province_fixes, name_fixes
    )
    latest_by_psgc: dict[str, tuple[int, str]] = {}
    with ari_path.open(newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            inc = _normalize_income_class(row.get("INCOME CLASS"))
            if not inc:
                continue
            ltype = (row.get("LGU TYPE") or "").strip()
            if not ltype:
                continue
            try:
                fy = int((row.get("fiscal_year") or "").strip())
            except ValueError:
                continue
            prov = (row.get("PROVINCE") or "").strip()
            name = (row.get("LGU NAME") or "").strip()
            psgc10 = resolve_psgc(prov, name, ltype)
            if not psgc10:
                continue
            prev = latest_by_psgc.get(psgc10)
            if prev is None or fy >= prev[0]:
                latest_by_psgc[psgc10] = (fy, inc)

    return {code: inc for code, (_, inc) in latest_by_psgc.items()}


def _classify_crosswalk_status(cw_row: dict[str, str] | None, units: dict[str, dict[str, Any]]) -> str:
    """Classify a crosswalk row into matched / excluded / ambiguous / unmatched."""
    if cw_row is None:
        return "unmatched"
    method = (cw_row.get("match_method") or "").strip()
    psgc10 = (cw_row.get("psgc10") or "").strip()
    if method == "excluded":
        return "excluded"
    if method == "ambiguous":
        return "ambiguous"
    if psgc10 and psgc10 in units:
        return "matched"
    return "unmatched"


def resolve_geography(
    indexed_rows: list[tuple[int, dict[str, str]]],
    crosswalk_path: Path,
    psgc_path: Path,
    ari_path: Path,
    province_fixes_path: Path,
    name_fixes_path: Path,
) -> tuple[dict[str, Any], pd.DataFrame, dict[tuple[str, str, str], dict[str, str]], dict[str, dict[str, Any]], dict[str, dict[str, Any]], dict[str, str], dict[str, str], dict[tuple[str, str, str], dict[str, str]]]:
    """Stage 3: Resolve SEF geography via crosswalk, PSGC 3Q 2026, and ARI fallback."""
    if not crosswalk_path.exists():
        raise FileNotFoundError(f"SEF-PSGC crosswalk not found: {crosswalk_path}")

    units, provinces, regions = load_psgc_catalog(psgc_path)
    alias_index = build_alias_index(units)
    province_fixes = {
        r["sef_province"].strip(): r["psgc_provinces"]
        for r in _read_optional_csv(province_fixes_path)
    }
    name_fixes = {
        (r["sef_province"].strip(), r["sef_lgu_name"].strip(), r["sef_lgu_type"].strip()): r
        for r in _read_optional_csv(name_fixes_path)
    }

    cw_lookup: dict[tuple[str, str, str], dict[str, str]] = {}
    method_counts: Counter[str] = Counter()
    with crosswalk_path.open(newline="", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            key = (
                row["sef_province"].strip(),
                row["sef_lgu_name"].strip(),
                row["sef_lgu_type"].strip(),
            )
            cw_lookup[key] = row
            method_counts[(row.get("match_method") or "").strip() or "blank"] += 1

    # Inspect unique LGU-year keys present in SEF (across both sheets)
    lgu_year_keys: dict[tuple[int, str, str, str], set[str]] = defaultdict(set)
    latest_sef_prov: dict[str, tuple[int, str]] = {}
    for _, row in indexed_rows:
        fy = int(row["fiscal_year"].strip())
        key3 = (row["Province"].strip(), row["LGU Name"].strip(), row["LGU Type"].strip())
        lgu_year_keys[(fy, *key3)].add(row["source_sheet"].strip())
        cw_row = cw_lookup.get(key3)
        if cw_row and _classify_crosswalk_status(cw_row, units) == "matched":
            psgc10 = cw_row["psgc10"].strip()
            prev = latest_sef_prov.get(psgc10)
            if prev is None or fy >= prev[0]:
                latest_sef_prov[psgc10] = (fy, key3[0])

    # Check same-year PSGC overlaps across all SEF rows
    psgc_year_names: dict[tuple[str, int, str], list[tuple[str, str, str]]] = defaultdict(list)
    by_year_counts: dict[int, Counter[str]] = defaultdict(Counter)
    overall_counts: Counter[str] = Counter()
    for (fy, prov, name, ltype), sheets in sorted(lgu_year_keys.items()):
        cw_row = cw_lookup.get((prov, name, ltype))
        status = _classify_crosswalk_status(cw_row, units)
        overall_counts[status] += 1
        by_year_counts[fy][status] += 1
        by_year_counts[fy]["total"] += 1
        if status == "matched":
            psgc10 = cw_row["psgc10"].strip()
            for sheet in sheets:
                psgc_year_names[(psgc10, fy, sheet)].append((prov, name, ltype))

    same_year_overlaps = {k: v for k, v in psgc_year_names.items() if len(v) > 1}
    if same_year_overlaps:
        sample = list(same_year_overlaps.items())[:5]
        raise ValueError(f"Same-year PSGC overlap detected in SEF rows: {sample}")

    unique_psgc = sorted({
        cw_lookup[k]["psgc10"].strip()
        for k in cw_lookup
        if _classify_crosswalk_status(cw_lookup[k], units) == "matched"
        and k in {(prov, name, ltype) for _, prov, name, ltype in lgu_year_keys}
    })

    # Load ARI fallback only if any matched PSGC lacks a valid PSGC income class
    needs_ari = any(units[code]["income_class"] is None for code in unique_psgc)
    ari_income_map = (
        load_ari_income_classes(
            ari_path, cw_lookup, units, provinces, alias_index, province_fixes, name_fixes
        )
        if needs_ari
        else {}
    )

    lgu_rows: list[dict[str, Any]] = []
    inc_source_counts: Counter[str] = Counter()
    for code in unique_psgc:
        u = units[code]
        reg_code = u["region_code"]
        if reg_code not in regions:
            raise ValueError(f"PSGC code {code} has unknown region_code {reg_code!r}")

        if u["income_class"] is not None:
            inc_class = u["income_class"]
            inc_source = "psgc_3q_2026"
        elif code in ari_income_map:
            inc_class = ari_income_map[code]
            inc_source = "ari_fallback"
        else:
            inc_class = None
            inc_source = "missing"
        inc_source_counts[inc_source] += 1

        if u["level"] == "Prov":
            prov_name = u["name"]
        elif u["has_province"]:
            prov_name = provinces[u["prov5"]]["name"]
        else:
            prov_name = latest_sef_prov.get(code, (0, ""))[1]

        lgu_rows.append(
            {
                "psgc10": code,
                "name": u["name"],
                "province_name": prov_name,
                "region_code": reg_code,
                "region_name": regions[reg_code],
                "lgu_type": _map_lgu_type(u["level"], u["city_class"]),
                "income_class": inc_class,
                "income_class_source": inc_source,
                "city_class": u["city_class"],
                "geography_version": GEOGRAPHY_VERSION,
            }
        )

    lgu_dim = pd.DataFrame(lgu_rows)

    psgc_key_counts: Counter[str] = Counter()
    for (prov, name, ltype) in {(p, n, t) for _, p, n, t in lgu_year_keys}:
        cw_row = cw_lookup.get((prov, name, ltype))
        if cw_row and _classify_crosswalk_status(cw_row, units) == "matched":
            psgc_key_counts[cw_row["psgc10"].strip()] += 1

    crosswalk_stats = {
        "total_crosswalk_keys": len(cw_lookup),
        "by_match_method": dict(sorted(method_counts.items())),
        "unique_psgc_count": len(unique_psgc),
        "psgc_shared_across_years_count": sum(1 for c in psgc_key_counts.values() if c > 1),
        "same_year_psgc_overlap_count": len(same_year_overlaps),
        "income_class_sources": dict(sorted(inc_source_counts.items())),
        "ari_fallback_count": inc_source_counts.get("ari_fallback", 0),
        "annual_counts": {
            "matched": overall_counts.get("matched", 0),
            "excluded": overall_counts.get("excluded", 0),
            "ambiguous": overall_counts.get("ambiguous", 0),
            "unmatched": overall_counts.get("unmatched", 0),
        },
        "by_year": [
            {
                "fiscal_year": fy,
                "total": cnts.get("total", 0),
                "matched": cnts.get("matched", 0),
                "excluded": cnts.get("excluded", 0),
                "ambiguous": cnts.get("ambiguous", 0),
                "unmatched": cnts.get("unmatched", 0),
            }
            for fy, cnts in sorted(by_year_counts.items())
        ],
    }

    return (
        crosswalk_stats,
        lgu_dim,
        cw_lookup,
        units,
        provinces,
        regions,
        province_fixes,
        name_fixes,
    )


# ------------------------------------------------------------------ Stage 4
def build_sef_annual(
    indexed_rows: list[tuple[int, dict[str, str]]],
    cw_lookup: dict[tuple[str, str, str], dict[str, str]],
    lgu_dim: pd.DataFrame,
    units: dict[str, dict[str, Any]],
) -> tuple[pd.DataFrame, list[dict[str, Any]]]:
    """Stage 4: Split Income/Expenditures, outer-join on full LGU-year key, attach PSGC."""
    income_rows: dict[tuple[int, str, str, str], tuple[int, dict[str, str]]] = {}
    exp_rows: dict[tuple[int, str, str, str], tuple[int, dict[str, str]]] = {}

    for csv_row, row in indexed_rows:
        fy = int(row["fiscal_year"].strip())
        key = (fy, row["Province"].strip(), row["LGU Name"].strip(), row["LGU Type"].strip())
        if row["source_sheet"].strip() == "Income":
            income_rows[key] = (csv_row, row)
        else:
            exp_rows[key] = (csv_row, row)

    lgu_meta = lgu_dim.set_index("psgc10").to_dict(orient="index")
    all_keys = sorted(set(income_rows) | set(exp_rows))

    annual_records: list[dict[str, Any]] = []
    exceptions: list[dict[str, Any]] = []

    for fy, prov, name, ltype in all_keys:
        inc_entry = income_rows.get((fy, prov, name, ltype))
        exp_entry = exp_rows.get((fy, prov, name, ltype))
        inc_csv_row = inc_entry[0] if inc_entry else pd.NA
        exp_csv_row = exp_entry[0] if exp_entry else pd.NA
        inc_raw = inc_entry[1] if inc_entry else None
        exp_raw = exp_entry[1] if exp_entry else None

        sef_region = (
            inc_raw["Region"].strip()
            if inc_raw is not None
            else exp_raw["Region"].strip()
        )

        cw_row = cw_lookup.get((prov, name, ltype))
        cw_status = _classify_crosswalk_status(cw_row, units)
        if cw_status != "matched":
            exc_type = f"{cw_status}_psgc"
            note = (cw_row or {}).get("note", "") or f"Crosswalk status: {cw_status}"
            exceptions.append(
                {
                    "stage": "crosswalk",
                    "exception_type": exc_type,
                    "severity": "excluded_from_panel",
                    "psgc10": "",
                    "fiscal_year": fy,
                    "sef_province": prov,
                    "sef_lgu_name": name,
                    "sef_lgu_type": ltype,
                    "income_csv_row": inc_csv_row,
                    "expenditures_csv_row": exp_csv_row,
                    "detail": note,
                }
            )
            continue

        psgc10 = cw_row["psgc10"].strip()
        meta = lgu_meta[psgc10]

        if inc_raw is not None and exp_raw is not None:
            missing_sheet_status = "both_present"
        elif inc_raw is None:
            missing_sheet_status = "missing_income_sheet"
        else:
            missing_sheet_status = "missing_expenditures_sheet"

        # Parse collections
        collections_php = np.nan
        collections_nonnumeric = False
        if inc_raw is not None:
            val, bad = _parse_float(inc_raw.get(COLLECTIONS_COL))
            if bad:
                collections_nonnumeric = True
            elif val is not None:
                collections_php = val

        # Parse total expenditures & mutually exclusive category columns
        total_spending_php = np.nan
        spending_nonnumeric = False
        cat_values: dict[str, float] = {out_col: np.nan for out_col in EXPENDITURE_CATEGORY_MAP.values()}
        other_categories_php = np.nan
        category_sum_diff_php = np.nan
        has_negative_category = False

        if exp_raw is not None:
            tval, tbad = _parse_float(exp_raw.get(TOTAL_EXPENDITURE_COL))
            if tbad:
                spending_nonnumeric = True
            elif tval is not None:
                total_spending_php = tval

            cat_sum = 0.0
            for raw_col, out_col in EXPENDITURE_CATEGORY_MAP.items():
                cval, cbad = _parse_float(exp_raw.get(raw_col))
                if cbad:
                    spending_nonnumeric = True
                    cat_values[out_col] = np.nan
                elif cval is None:
                    cat_values[out_col] = 0.0
                else:
                    if cval < 0:
                        has_negative_category = True
                    cat_values[out_col] = cval
                    cat_sum += cval

            other_categories_php = float(
                sum(
                    0.0 if np.isnan(cat_values[c]) else cat_values[c]
                    for c in OTHER_CATEGORY_OUTPUT_COLS
                )
            )
            if not np.isnan(total_spending_php) and not spending_nonnumeric:
                category_sum_diff_php = float(cat_sum - total_spending_php)

        record: dict[str, Any] = {
            "psgc10": psgc10,
            "fiscal_year": fy,
            "region_code": meta["region_code"],
            "region_name": meta["region_name"],
            "sef_region": sef_region,
            "sef_province": prov,
            "sef_lgu_name": name,
            "sef_lgu_type": ltype,
            "lgu_type": meta["lgu_type"],
            "collections_php": collections_php,
            "total_spending_php": total_spending_php,
            "general_admin_php": cat_values["general_admin_php"],
            "others_php": cat_values["others_php"],
            "elementary_php": cat_values["elementary_php"],
            "secondary_php": cat_values["secondary_php"],
            "other_categories_php": other_categories_php,
            **{c: cat_values[c] for c in OTHER_CATEGORY_OUTPUT_COLS},
            "income_csv_row": inc_csv_row,
            "expenditures_csv_row": exp_csv_row,
            "missing_sheet_status": missing_sheet_status,
            "category_sum_diff_php": category_sum_diff_php,
            "reporting_status": "",
            "suppression_reasons": "",
            "is_eligible_for_scoring": False,
            "_collections_nonnumeric": collections_nonnumeric,
            "_spending_nonnumeric": spending_nonnumeric,
            "_has_negative_category": has_negative_category,
        }
        annual_records.append(record)

    sef_annual = pd.DataFrame(annual_records)
    if not sef_annual.empty:
        sef_annual["income_csv_row"] = sef_annual["income_csv_row"].astype("Int64")
        sef_annual["expenditures_csv_row"] = sef_annual["expenditures_csv_row"].astype("Int64")
        sef_annual = sef_annual.sort_values(["psgc10", "fiscal_year"]).reset_index(drop=True)

    return sef_annual, exceptions


# ------------------------------------------------------------------ Stage 5
def _determine_sre_year_scales(
    matched_pairs: list[tuple[int, str, float, float]],
) -> tuple[dict[tuple[int, str], float], bool]:
    """Determine nominal PHP multiplier per (fiscal_year, declared_units) for SRE.

    Note: BLGF SRE 2009-2025 files declare `source_units == 'In Php Million'` in the
    title block even though the SEF column values are already in nominal PHP.
    Checking the median ratio of SEF collections to positive SRE values distinguishes
    true millions-scaled data (ratio ~ 1e6) from already-PHP data (ratio ~ 1).
    """
    ratios_by_grp: dict[tuple[int, str], list[float]] = defaultdict(list)
    for fy, units_label, sef_val, sre_raw in matched_pairs:
        if sef_val > 0 and sre_raw > 0:
            ratios_by_grp[(fy, units_label)].append(sef_val / sre_raw)

    scales: dict[tuple[int, str], float] = {}
    discrepancy_detected = False
    all_groups = {(fy, units_label) for fy, units_label, _, _ in matched_pairs}

    for grp in all_groups:
        _, units_label = grp
        u_lower = units_label.lower()
        if "million" in u_lower:
            grp_ratios = ratios_by_grp.get(grp, [])
            if grp_ratios:
                med = float(np.median(grp_ratios))
                if med >= 1e4:
                    scales[grp] = 1_000_000.0
                else:
                    scales[grp] = 1.0
                    discrepancy_detected = True
            else:
                scales[grp] = 1_000_000.0
        elif "thousand" in u_lower:
            grp_ratios = ratios_by_grp.get(grp, [])
            if grp_ratios and float(np.median(grp_ratios)) < 100.0:
                scales[grp] = 1.0
                discrepancy_detected = True
            else:
                scales[grp] = 1_000.0
        else:
            scales[grp] = 1.0

    return scales, discrepancy_detected


def _validate_against_sre(
    sef_annual: pd.DataFrame,
    sre_path: Path,
    cw_lookup: dict[tuple[str, str, str], dict[str, str]],
    units: dict[str, dict[str, Any]],
    provinces: dict[str, dict[str, Any]],
    province_fixes: dict[str, str],
    name_fixes: dict[tuple[str, str, str], dict[str, str]],
) -> tuple[pd.DataFrame, dict[str, Any], list[dict[str, Any]]]:
    """Compare SEF collections_php with SRE RPT Special Education Fund by PSGC-year."""
    if not sre_path.exists():
        raise FileNotFoundError(f"SRE source CSV not found: {sre_path}")

    alias_index = build_alias_index(units)
    resolve_psgc = _make_psgc_resolver(
        cw_lookup, units, provinces, alias_index, province_fixes, name_fixes
    )
    sef_years = set(sef_annual["fiscal_year"].astype(int).tolist())
    sre_by_psgc_year: dict[tuple[str, int], tuple[str, str]] = {}
    declared_units_counts: Counter[str] = Counter()

    with sre_path.open(newline="", encoding="utf-8") as fh:
        reader = csv.reader(fh)
        header = next(reader, [])
        if SRE_SEF_COL not in header:
            raise ValueError(f"SRE CSV missing required column: {SRE_SEF_COL}")
        idx_fy = header.index("fiscal_year")
        idx_units = header.index("source_units")
        idx_prov = header.index("PROVINCE")
        idx_name = header.index("LGU NAME")
        idx_type = header.index("LGU TYPE")
        idx_sef = header.index(SRE_SEF_COL)

        for row in reader:
            fy_raw = row[idx_fy].strip()
            ltype = row[idx_type].strip()
            if not fy_raw or not ltype:
                continue
            try:
                fy = int(fy_raw)
            except ValueError:
                continue
            if fy not in sef_years:
                continue
            psgc10 = resolve_psgc(row[idx_prov].strip(), row[idx_name].strip(), ltype)
            if psgc10:
                units_label = row[idx_units].strip()
                sre_by_psgc_year[(psgc10, fy)] = (units_label, row[idx_sef])
                declared_units_counts[units_label] += 1

    # Gather matched numeric pairs first to verify nominal PHP unit scale
    matched_numeric_pairs: list[tuple[int, str, float, float]] = []
    parsed_sre: dict[tuple[str, int], tuple[str, float | None, bool, str]] = {}

    for rec in sef_annual[["psgc10", "fiscal_year", "collections_php"]].itertuples(index=False):
        key = (rec.psgc10, int(rec.fiscal_year))
        sre_entry = sre_by_psgc_year.get(key)
        if sre_entry is None:
            parsed_sre[key] = ("unmatched", None, False, "")
            continue
        units_label, sre_raw_str = sre_entry
        sre_val, sre_bad = _parse_float(sre_raw_str)
        if sre_bad:
            parsed_sre[key] = ("nonnumeric_sre_value", None, True, units_label)
        elif sre_val is None:
            parsed_sre[key] = ("missing_sre_value", None, False, units_label)
        else:
            parsed_sre[key] = ("matched", sre_val, False, units_label)
            if not pd.isna(rec.collections_php):
                matched_numeric_pairs.append((int(rec.fiscal_year), units_label, float(rec.collections_php), sre_val))

    scales, discrepancy_detected = _determine_sre_year_scales(matched_numeric_pairs)

    sre_rows_out: list[dict[str, Any]] = []
    sre_exceptions: list[dict[str, Any]] = []
    matched_count = 0
    unmatched_count = 0
    comparable_count = 0
    agree_1pct_count = 0
    agree_1pct_or_1k_count = 0

    for rec in sef_annual.itertuples(index=False):
        key = (rec.psgc10, int(rec.fiscal_year))
        status, sre_raw, _, units_label = parsed_sre[key]
        sef_val = np.nan if pd.isna(rec.collections_php) else float(rec.collections_php)

        if status == "unmatched":
            unmatched_count += 1
            sre_rows_out.append(
                {
                    "psgc10": rec.psgc10,
                    "fiscal_year": int(rec.fiscal_year),
                    "collections_php": sef_val,
                    "sre_rpt_sef_raw": np.nan,
                    "sre_declared_units": "",
                    "sre_unit_scale": np.nan,
                    "sre_rpt_sef_php": np.nan,
                    "abs_diff_php": np.nan,
                    "rel_diff": np.nan,
                    "sre_match_status": status,
                    "agrees_within_1pct": pd.NA,
                    "agrees_within_1pct_or_1k": pd.NA,
                }
            )
            continue

        matched_count += 1
        if sre_raw is None:
            sre_rows_out.append(
                {
                    "psgc10": rec.psgc10,
                    "fiscal_year": int(rec.fiscal_year),
                    "collections_php": sef_val,
                    "sre_rpt_sef_raw": np.nan,
                    "sre_declared_units": units_label,
                    "sre_unit_scale": np.nan,
                    "sre_rpt_sef_php": np.nan,
                    "abs_diff_php": np.nan,
                    "rel_diff": np.nan,
                    "sre_match_status": status,
                    "agrees_within_1pct": pd.NA,
                    "agrees_within_1pct_or_1k": pd.NA,
                }
            )
            continue

        scale = scales.get((int(rec.fiscal_year), units_label), 1.0)
        sre_php = sre_raw * scale
        if not np.isnan(sef_val):
            comparable_count += 1
            abs_diff = abs(sef_val - sre_php)
            denom = max(abs(sef_val), abs(sre_php), 1.0)
            rel_diff = abs_diff / denom
            agrees_1pct = bool(rel_diff <= SRE_AGREE_TOL_REL)
            agrees_1pct_or_1k = bool(
                rel_diff <= SRE_AGREE_TOL_REL or abs_diff <= SRE_AGREE_TOL_ABS_PHP
            )
            if agrees_1pct:
                agree_1pct_count += 1
            if agrees_1pct_or_1k:
                agree_1pct_or_1k_count += 1
            else:
                sre_exceptions.append(
                    {
                        "stage": "sre_validation",
                        "exception_type": "sre_disagreement",
                        "severity": "audit_info",
                        "psgc10": rec.psgc10,
                        "fiscal_year": int(rec.fiscal_year),
                        "sef_province": rec.sef_province,
                        "sef_lgu_name": rec.sef_lgu_name,
                        "sef_lgu_type": rec.sef_lgu_type,
                        "income_csv_row": rec.income_csv_row,
                        "expenditures_csv_row": rec.expenditures_csv_row,
                        "detail": (
                            f"SEF collections ({sef_val:,.2f} PHP) differs from SRE SEF "
                            f"({sre_php:,.2f} PHP) by {abs_diff:,.2f} PHP"
                        ),
                    }
                )
        else:
            abs_diff = np.nan
            rel_diff = np.nan
            agrees_1pct = pd.NA
            agrees_1pct_or_1k = pd.NA

        sre_rows_out.append(
            {
                "psgc10": rec.psgc10,
                "fiscal_year": int(rec.fiscal_year),
                "collections_php": sef_val,
                "sre_rpt_sef_raw": sre_raw,
                "sre_declared_units": units_label,
                "sre_unit_scale": scale,
                "sre_rpt_sef_php": sre_php,
                "abs_diff_php": abs_diff,
                "rel_diff": rel_diff,
                "sre_match_status": status,
                "agrees_within_1pct": agrees_1pct,
                "agrees_within_1pct_or_1k": agrees_1pct_or_1k,
            }
        )

    sre_check = pd.DataFrame(sre_rows_out)
    if not sre_check.empty:
        sre_check["agrees_within_1pct"] = sre_check["agrees_within_1pct"].astype("boolean")
        sre_check["agrees_within_1pct_or_1k"] = sre_check["agrees_within_1pct_or_1k"].astype("boolean")

    agreement_rate = (agree_1pct_or_1k_count / comparable_count) if comparable_count else 0.0
    agreement_rate_1pct = (agree_1pct_count / comparable_count) if comparable_count else 0.0
    unit_scale_by_year = {
        f"{fy}:{ul}": sc for (fy, ul), sc in sorted(scales.items())
    }

    sre_summary = {
        "matched_lgu_years": matched_count,
        "unmatched_lgu_years": unmatched_count,
        "comparable_lgu_years": comparable_count,
        "agree_count": agree_1pct_or_1k_count,
        "agree_within_1pct_count": agree_1pct_count,
        "disagree_count": comparable_count - agree_1pct_or_1k_count,
        "agreement_rate": round(agreement_rate, 6),
        "agreement_rate_within_1pct": round(agreement_rate_1pct, 6),
        "agreement_rule": "within 1% or 1,000 PHP",
        "declared_source_units": dict(sorted(declared_units_counts.items())),
        "unit_scale_by_year": unit_scale_by_year,
        "unit_header_discrepancy_detected": discrepancy_detected,
        "note": (
            "SRE 2009-2025 source_units header declares 'In Php Million' while SEF column "
            "values are already in nominal PHP; effective scale verified against matched "
            "positive SEF collections. SEF values are never replaced by SRE values."
            if discrepancy_detected
            else "SRE units verified against declared source_units. SEF values are never replaced."
        ),
    }

    return sre_check, sre_summary, sre_exceptions


def reconcile_and_validate(
    sef_annual: pd.DataFrame,
    crosswalk_exceptions: list[dict[str, Any]],
    sre_path: Path,
    cw_lookup: dict[tuple[str, str, str], dict[str, str]],
    units: dict[str, dict[str, Any]],
    provinces: dict[str, dict[str, Any]],
    province_fixes: dict[str, str],
    name_fixes: dict[tuple[str, str, str], dict[str, str]],
    profile: dict[str, Any],
    key_audit: dict[str, Any],
    crosswalk_stats: dict[str, Any],
    lgu_dim: pd.DataFrame,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    """Stage 5: Reconcile category totals, classify reporting status, and validate SRE."""
    exceptions = list(crosswalk_exceptions)

    # Check duplicate annual keys on (psgc10, fiscal_year)
    dup_annual_mask = sef_annual.duplicated(subset=["psgc10", "fiscal_year"], keep=False)
    dup_annual_count = int(dup_annual_mask.sum())

    statuses: list[str] = []
    suppression_lists: list[str] = []
    eligible_flags: list[bool] = []
    status_counts: Counter[str] = Counter()
    suppression_counts: Counter[str] = Counter()
    missing_sheet_counts: Counter[str] = Counter()

    mismatch_count = 0
    neg_spending_count = 0
    neg_cat_count = 0
    nonnumeric_count = 0

    for idx, row in sef_annual.iterrows():
        reasons: list[str] = []
        missing_sheet = row["missing_sheet_status"]
        missing_sheet_counts[missing_sheet] += 1
        fy = int(row["fiscal_year"])
        coll = row["collections_php"]
        spend = row["total_spending_php"]
        diff = row["category_sum_diff_php"]
        coll_bad = bool(row["_collections_nonnumeric"])
        spend_bad = bool(row["_spending_nonnumeric"])
        has_neg_cat = bool(row["_has_negative_category"])

        if coll_bad or spend_bad:
            nonnumeric_count += 1
            reasons.append("nonnumeric_amount")
            exceptions.append(
                {
                    "stage": "reconcile",
                    "exception_type": "nonnumeric_amount",
                    "severity": "blocking_for_scoring",
                    "psgc10": row["psgc10"],
                    "fiscal_year": fy,
                    "sef_province": row["sef_province"],
                    "sef_lgu_name": row["sef_lgu_name"],
                    "sef_lgu_type": row["sef_lgu_type"],
                    "income_csv_row": row["income_csv_row"],
                    "expenditures_csv_row": row["expenditures_csv_row"],
                    "detail": "Nonnumeric collection or expenditure amount encountered",
                }
            )

        if dup_annual_mask.iloc[idx]:
            reasons.append("duplicate_or_conflicting_source_rows")
            exceptions.append(
                {
                    "stage": "reconcile",
                    "exception_type": "duplicate_annual_key",
                    "severity": "blocking_for_scoring",
                    "psgc10": row["psgc10"],
                    "fiscal_year": fy,
                    "sef_province": row["sef_province"],
                    "sef_lgu_name": row["sef_lgu_name"],
                    "sef_lgu_type": row["sef_lgu_type"],
                    "income_csv_row": row["income_csv_row"],
                    "expenditures_csv_row": row["expenditures_csv_row"],
                    "detail": "Duplicate (psgc10, fiscal_year) annual key",
                }
            )

        if fy not in EXPECTED_FISCAL_YEARS:
            reasons.append("unexpected_fiscal_year")
            exceptions.append(
                {
                    "stage": "reconcile",
                    "exception_type": "unexpected_fiscal_year",
                    "severity": "blocking_for_scoring",
                    "psgc10": row["psgc10"],
                    "fiscal_year": fy,
                    "sef_province": row["sef_province"],
                    "sef_lgu_name": row["sef_lgu_name"],
                    "sef_lgu_type": row["sef_lgu_type"],
                    "income_csv_row": row["income_csv_row"],
                    "expenditures_csv_row": row["expenditures_csv_row"],
                    "detail": f"Fiscal year {fy} outside expected 2009-2025 panel",
                }
            )

        if missing_sheet != "both_present":
            reasons.append("missing_income_or_expenditure_sheet")
            exceptions.append(
                {
                    "stage": "reconcile",
                    "exception_type": "missing_sheet",
                    "severity": "blocking_for_scoring",
                    "psgc10": row["psgc10"],
                    "fiscal_year": fy,
                    "sef_province": row["sef_province"],
                    "sef_lgu_name": row["sef_lgu_name"],
                    "sef_lgu_type": row["sef_lgu_type"],
                    "income_csv_row": row["income_csv_row"],
                    "expenditures_csv_row": row["expenditures_csv_row"],
                    "detail": f"Sheet status: {missing_sheet}",
                }
            )

        if pd.isna(coll) or coll <= 0:
            reasons.append("invalid_or_zero_collections")
            exceptions.append(
                {
                    "stage": "reconcile",
                    "exception_type": "zero_or_invalid_collections",
                    "severity": "blocking_for_scoring",
                    "psgc10": row["psgc10"],
                    "fiscal_year": fy,
                    "sef_province": row["sef_province"],
                    "sef_lgu_name": row["sef_lgu_name"],
                    "sef_lgu_type": row["sef_lgu_type"],
                    "income_csv_row": row["income_csv_row"],
                    "expenditures_csv_row": row["expenditures_csv_row"],
                    "detail": f"Collections reported as {coll}; spending-to-collection ratio undefined",
                }
            )

        if not pd.isna(spend) and spend < 0:
            neg_spending_count += 1
            reasons.append("negative_or_invalid_spending")
            exceptions.append(
                {
                    "stage": "reconcile",
                    "exception_type": "negative_total_spending",
                    "severity": "blocking_for_scoring",
                    "psgc10": row["psgc10"],
                    "fiscal_year": fy,
                    "sef_province": row["sef_province"],
                    "sef_lgu_name": row["sef_lgu_name"],
                    "sef_lgu_type": row["sef_lgu_type"],
                    "income_csv_row": row["income_csv_row"],
                    "expenditures_csv_row": row["expenditures_csv_row"],
                    "detail": f"Negative Total Expenditures reported ({spend:,.2f} PHP); verify source record",
                }
            )
        elif not pd.isna(coll) and coll > 0 and not pd.isna(spend) and spend == 0:
            reasons.append("positive_collections_zero_spending_pending_verification")
            exceptions.append(
                {
                    "stage": "reconcile",
                    "exception_type": "positive_collections_zero_spending",
                    "severity": "blocking_for_scoring",
                    "psgc10": row["psgc10"],
                    "fiscal_year": fy,
                    "sef_province": row["sef_province"],
                    "sef_lgu_name": row["sef_lgu_name"],
                    "sef_lgu_type": row["sef_lgu_type"],
                    "income_csv_row": row["income_csv_row"],
                    "expenditures_csv_row": row["expenditures_csv_row"],
                    "detail": (
                        f"Positive collections ({coll:,.2f} PHP) with zero reported spending; "
                        "flagged for reporting verification"
                    ),
                }
            )

        if has_neg_cat:
            neg_cat_count += 1
            exceptions.append(
                {
                    "stage": "reconcile",
                    "exception_type": "negative_category_amount",
                    "severity": "warning",
                    "psgc10": row["psgc10"],
                    "fiscal_year": fy,
                    "sef_province": row["sef_province"],
                    "sef_lgu_name": row["sef_lgu_name"],
                    "sef_lgu_type": row["sef_lgu_type"],
                    "income_csv_row": row["income_csv_row"],
                    "expenditures_csv_row": row["expenditures_csv_row"],
                    "detail": "Negative expenditure category adjustment present in source record",
                }
            )

        if not pd.isna(diff) and not pd.isna(spend):
            tol = max(RECONCILE_TOL_ABS_PHP, RECONCILE_TOL_REL * abs(float(spend)))
            if abs(float(diff)) > tol:
                mismatch_count += 1
                reasons.append("category_total_mismatch")
                exceptions.append(
                    {
                        "stage": "reconcile",
                        "exception_type": "category_total_mismatch",
                        "severity": "blocking_for_scoring",
                        "psgc10": row["psgc10"],
                        "fiscal_year": fy,
                        "sef_province": row["sef_province"],
                        "sef_lgu_name": row["sef_lgu_name"],
                        "sef_lgu_type": row["sef_lgu_type"],
                        "income_csv_row": row["income_csv_row"],
                        "expenditures_csv_row": row["expenditures_csv_row"],
                        "detail": (
                            f"Mutually exclusive categories differ from Total Expenditures by "
                            f"{float(diff):,.2f} PHP"
                        ),
                    }
                )

        if not reasons:
            rep_status = "valid"
            is_eligible = True
        elif "missing_income_or_expenditure_sheet" in reasons:
            rep_status = missing_sheet
            is_eligible = False
        elif "invalid_or_zero_collections" in reasons:
            rep_status = "zero_or_missing_collections"
            is_eligible = False
        elif "negative_or_invalid_spending" in reasons:
            rep_status = "negative_spending_pending_verification"
            is_eligible = False
        elif "positive_collections_zero_spending_pending_verification" in reasons:
            rep_status = "positive_collections_zero_spending"
            is_eligible = False
        else:
            rep_status = "suppressed_reconciliation_error"
            is_eligible = False

        status_counts[rep_status] += 1
        for r in reasons:
            suppression_counts[r] += 1
        statuses.append(rep_status)
        suppression_lists.append(";".join(reasons))
        eligible_flags.append(is_eligible)

    out_annual = sef_annual.drop(
        columns=["_collections_nonnumeric", "_spending_nonnumeric", "_has_negative_category"]
    ).copy()
    out_annual["reporting_status"] = statuses
    out_annual["suppression_reasons"] = suppression_lists
    out_annual["is_eligible_for_scoring"] = eligible_flags

    sre_check, sre_summary, sre_exceptions = _validate_against_sre(
        out_annual, sre_path, cw_lookup, units, provinces, province_fixes, name_fixes
    )
    exceptions.extend(sre_exceptions)

    exceptions_df = pd.DataFrame(
        exceptions,
        columns=[
            "stage",
            "exception_type",
            "severity",
            "psgc10",
            "fiscal_year",
            "sef_province",
            "sef_lgu_name",
            "sef_lgu_type",
            "income_csv_row",
            "expenditures_csv_row",
            "detail",
        ],
    )
    if not exceptions_df.empty:
        exceptions_df["income_csv_row"] = exceptions_df["income_csv_row"].astype("Int64")
        exceptions_df["expenditures_csv_row"] = exceptions_df["expenditures_csv_row"].astype("Int64")

    max_abs_diff = (
        float(out_annual["category_sum_diff_php"].abs().max())
        if not out_annual["category_sum_diff_php"].dropna().empty
        else 0.0
    )

    sre_by_yr = (
        sre_check.groupby("fiscal_year", as_index=False)
        .agg(
            sre_matched=("sre_match_status", lambda s: int((s == "matched").sum())),
            sre_agree=("agrees_within_1pct_or_1k", lambda s: int(s.fillna(False).sum())),
        )
        .set_index("fiscal_year")
        .to_dict(orient="index")
        if not sre_check.empty
        else {}
    )
    cw_by_yr = {r["fiscal_year"]: r for r in crosswalk_stats["by_year"]}
    annual_by_yr = (
        out_annual.groupby("fiscal_year", as_index=False)
        .agg(
            sef_annual_rows=("psgc10", "count"),
            eligible_rows=("is_eligible_for_scoring", "sum"),
        )
        .to_dict(orient="records")
        if not out_annual.empty
        else []
    )
    by_year_coverage = []
    for rec in annual_by_yr:
        fy = int(rec["fiscal_year"])
        cw_r = cw_by_yr.get(fy, {})
        sre_r = sre_by_yr.get(fy, {})
        matched_sre = sre_r.get("sre_matched", 0)
        by_year_coverage.append(
            {
                "fiscal_year": fy,
                "sef_annual_rows": int(rec["sef_annual_rows"]),
                "eligible_rows": int(rec["eligible_rows"]),
                "matched": cw_r.get("matched", 0),
                "excluded": cw_r.get("excluded", 0),
                "ambiguous": cw_r.get("ambiguous", 0),
                "unmatched": cw_r.get("unmatched", 0),
                "sre_matched": matched_sre,
                "sre_agreement_rate": round(sre_r.get("sre_agree", 0) / matched_sre, 6)
                if matched_sre
                else None,
            }
        )

    coverage = {
        "pipeline_version": PIPELINE_VERSION,
        "geography_version": GEOGRAPHY_VERSION,
        "source_path": profile["source_path"],
        "source_sha256": profile["sha256"],
        "extraction_timestamp": profile["extraction_timestamp"],
        "total_csv_rows": profile["total_csv_rows"],
        "sef_annual_rows": int(len(out_annual)),
        "unique_lgu_count": int(len(lgu_dim)),
        "eligible_for_scoring_rows": int(out_annual["is_eligible_for_scoring"].sum()),
        "suppressed_rows": int((~out_annual["is_eligible_for_scoring"]).sum()),
        "excluded_from_panel_rows": int(crosswalk_stats["annual_counts"]["excluded"]),
        "duplicate_annual_keys": dup_annual_count,
        "apparent_duplicates_without_lgu_type": key_audit["apparent_duplicates_without_lgu_type_count"],
        "missing_sheet_counts": dict(sorted(missing_sheet_counts.items())),
        "reporting_status_counts": dict(sorted(status_counts.items())),
        "suppression_reason_counts": dict(sorted(suppression_counts.items())),
        "category_reconciliation": {
            "tolerance_abs_php": RECONCILE_TOL_ABS_PHP,
            "tolerance_rel": RECONCILE_TOL_REL,
            "max_abs_diff_php": round(max_abs_diff, 6),
            "mismatch_count": mismatch_count,
            "negative_total_spending_count": neg_spending_count,
            "negative_category_count": neg_cat_count,
            "nonnumeric_count": nonnumeric_count,
        },
        "sre_validation": sre_summary,
        "structural_breaks": [
            {
                "year": 2022,
                "event": "Maguindanao split into Maguindanao del Norte and Maguindanao del Sur; historical Maguindanao Province (2009-2021) excluded from PSGC scoring.",
            },
            {
                "year": 2024,
                "event": "Negros Island Region (NIR, region_code 18) established; Negros Occidental, Negros Oriental, and Siquijor assigned to current PSGC region NIR.",
            },
            {
                "year": "2020-2021",
                "event": "COVID-19 pandemic period affecting local property tax collections and SEF spending patterns.",
            },
        ],
        "by_fiscal_year": by_year_coverage,
    }

    return out_annual, sre_check, exceptions_df, coverage


def run_sef_ingest(root_dir: Path | None = None) -> dict[str, Any]:
    """Execute Stages 1-5 of the EDU-MONEYTOR ingestion pipeline without mutating raw files."""
    root = Path(root_dir) if root_dir is not None else Path(__file__).resolve().parent.parent

    sef_path = root / "data" / "LGF" / "SEF" / "lgu_sef_2009_2025.csv"
    crosswalk_path = root / "data" / "External" / "sef_psgc_crosswalk.csv"
    province_fixes_path = root / "data" / "External" / "sef_psgc_province_fixes.csv"
    name_fixes_path = root / "data" / "External" / "sef_psgc_name_fixes.csv"
    psgc_path = root / "data" / "External" / "PSGC-3Q-2026-Publication-Datafile.xlsx"
    ari_path = root / "data" / "LGF" / "ARI" / "lgu_ari_2009_2025.csv"
    sre_path = root / "data" / "LGF" / "SRE" / "lgu_finance_1992_2025.csv"

    # Stage 1: Snapshot & profile
    profile, indexed_rows = profile_sef_source(sef_path)

    # Stage 2: Audit SEF keys
    key_audit = audit_sef_keys(indexed_rows)

    # Stage 3: Resolve geography
    (
        crosswalk_stats,
        lgu_dim,
        cw_lookup,
        units,
        provinces,
        _,
        province_fixes,
        name_fixes,
    ) = resolve_geography(
        indexed_rows,
        crosswalk_path,
        psgc_path,
        ari_path,
        province_fixes_path,
        name_fixes_path,
    )

    # Stage 4: Build sef_annual
    sef_annual_raw, crosswalk_exceptions = build_sef_annual(
        indexed_rows, cw_lookup, lgu_dim, units
    )

    # Stage 5: Reconcile & SRE validation
    sef_annual, sre_check, exceptions, coverage = reconcile_and_validate(
        sef_annual_raw,
        crosswalk_exceptions,
        sre_path,
        cw_lookup,
        units,
        provinces,
        province_fixes,
        name_fixes,
        profile,
        key_audit,
        crosswalk_stats,
        lgu_dim,
    )

    return {
        "profile": profile,
        "key_audit": key_audit,
        "crosswalk_stats": crosswalk_stats,
        "lgu_dim": lgu_dim,
        "sef_annual": sef_annual,
        "sre_check": sre_check,
        "exceptions": exceptions,
        "coverage": coverage,
    }
