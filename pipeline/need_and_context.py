"""Need inputs and regional context processing for EDU-MONEYTOR.

Implements PRD sections 4, 5.1, 5.3, 6.3.1, and 6.6, plus ERD Rules 7, 9, and 10:
- Municipal SAE 2023 poverty (City/Mun levels only via Correspondence Code)
- PSA 2023 HUC and independent city poverty (population poverty incidence + CV)
- SY 2024-25 DepEd public school enrolment aggregated to City/Mun PSGC codes
- 18-region context table (2024 FLEMMS functional literacy, 2023 regional poverty,
  SY 2024-25 learners per school by current PSGC region, and FY 2024 DepEd OSEC
  GAA per learner with Central Office kept separate and the VI+VII+NIR rule).

All wording follows PRD section 2. Raw source files are never modified.
"""

from __future__ import annotations

import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

_PIPELINE_DIR = Path(__file__).resolve().parent
if str(_PIPELINE_DIR) not in sys.path:
    sys.path.insert(0, str(_PIPELINE_DIR))

from build_sef_psgc_crosswalk import clean, norm  # noqa: E402
from sef_ingest import load_psgc_catalog  # noqa: E402
from xlsx_reader import read_sheet  # noqa: E402

POVERTY_SURVEY_YEAR = 2023
ENROLMENT_SCHOOL_YEAR = "2024-25"
LITERACY_SURVEY_YEAR = 2024
GAA_FISCAL_YEAR = 2024
POVERTY_CV_CUTOFF_PCT = 20.0

SAE_SHEET_NAME = "2023_NoHUC_Maguindanao grouped"
CITY_MUN_LGU_TYPES = {"municipality", "component_city", "highly_urbanized_city"}

REGION_SHORT_TO_CODE: dict[str, str] = {
    "Region I": "01",
    "Region II": "02",
    "Region III": "03",
    "Region IV-A": "04",
    "Region V": "05",
    "Region VI": "06",
    "Region VII": "07",
    "Region VIII": "08",
    "Region IX": "09",
    "Region X": "10",
    "Region XI": "11",
    "Region XII": "12",
    "NCR": "13",
    "CAR": "14",
    "Region XIII": "16",
    "CARAGA": "16",
    "MIMAROPA": "17",
    "Region IV-B": "17",
    "NIR": "18",
    "BARMM": "19",
}

CODE_TO_REGION_SHORT: dict[str, str] = {
    "01": "Region I",
    "02": "Region II",
    "03": "Region III",
    "04": "Region IV-A",
    "05": "Region V",
    "06": "Region VI",
    "07": "Region VII",
    "08": "Region VIII",
    "09": "Region IX",
    "10": "Region X",
    "11": "Region XI",
    "12": "Region XII",
    "13": "NCR",
    "14": "CAR",
    "16": "Region XIII",
    "17": "MIMAROPA",
    "18": "NIR",
    "19": "BARMM",
}

# Provinces mislabeled under geo_level == "HUC" in subnational_poverty_incidence_2018_2023.csv
HUC_EXCLUDED_PROVINCE_NAMES: set[str] = {
    "Maguindanao del Norte",
    "Maguindanao del Sur",
}

# Reviewed mapping for HUC / independent city rows in subnational_poverty_incidence_2018_2023.csv
# Includes cities tagged geo_level == "Province" in PSA Tables 1a/2a (Isabela, Lapu-Lapu, GenSan)
# and handles replacement characters in Las Pinas / Paranaque.
HUC_CITY_TO_PSGC: dict[str, str] = {
    "Cotabato City": "1908703000",
    "City of Baguio": "1430300000",
    "City of Puerto Princesa": "1731500000",
    "City of Caloocan": "1380100000",
    "City of Las Pi\ufffdas": "1380200000",
    "City of Las Piñas": "1380200000",
    "City of Las Pinas": "1380200000",
    "City of Makati": "1380300000",
    "City of Malabon": "1380400000",
    "City of Mandaluyong": "1380500000",
    "City of Manila": "1380600000",
    "City of Marikina": "1380700000",
    "City of Muntinlupa": "1380800000",
    "City of Navotas": "1380900000",
    "City of Para\ufffdaque": "1381000000",
    "City of Parañaque": "1381000000",
    "City of Paranaque": "1381000000",
    "City of Pasig": "1381200000",
    "City of San Juan": "1381400000",
    "City of Taguig": "1381500000",
    "City of Valenzuela": "1381600000",
    "Pasay City": "1381100000",
    "Pateros": "1381701000",
    "Quezon City": "1381300000",
    "City of Bacolod": "1830200000",
    "City of Angeles": "0330100000",
    "City of Olongapo": "0331400000",
    "City of Lucena": "0431200000",
    "City of Zamboanga": "0931700000",
    "Isabela City": "0990101000",
    "City of Iloilo": "0631000000",
    "City of Cebu": "0730600000",
    "City of Lapu-Lapu (Opon)": "0731100000",
    "City of Mandaue": "0731300000",
    "City of Tacloban": "0831600000",
    "City of Cagayan De Oro": "1030500000",
    "City of Iligan": "1030900000",
    "City of Davao": "1130700000",
    "City of General Santos (Dadiangas)": "1230800000",
    "City of Butuan": "1630400000",
}

# Province name harmonization between DepEd SY 2024-25 enrolment and PSGC 3Q 2026
ENROLMENT_PROVINCE_FIXES: dict[str, list[str]] = {
    "COMPOSTELA VALLEY": ["Davao de Oro"],
    "NORTH COTABATO": ["Cotabato"],
    "WESTERN SAMAR": ["Samar"],
    "MAGUINDANAO": ["Maguindanao del Norte", "Maguindanao del Sur"],
}

# Reviewed place-level fix table for DepEd SY 2024-25 enrolment -> PSGC 3Q 2026
ENROLMENT_PLACE_FIXES: dict[tuple[str, str, str], tuple[str, str]] = {
    ("BARMM", "CITY OF COTABATO", "COTABATO CITY"): (
        "1908703000",
        "Independent component city listed under own province label in DepEd file",
    ),
    ("BARMM", "MAGUINDANAO", "DATU MONTAWAL (PAGAGAWAN)"): (
        "1908815000",
        "Pagagawan renamed Datu Montawal (MMA Act No. 152); Maguindanao del Sur",
    ),
    ("MIMAROPA", "PALAWAN", "RIZAL (MARCOS)"): (
        "1705323000",
        "Short/old name for Dr. Jose P. Rizal, Palawan",
    ),
    ("NCR", "NCR THIRD DISTRICT", "KALOOKAN CITY"): (
        "1380100000",
        "Old K-spelling for City of Caloocan",
    ),
    ("Region II", "ISABELA", "CABANGAN"): (
        "0203106000",
        "DepEd spelling variant for Cabagan, Isabela",
    ),
    ("Region II", "NUEVA VIZCAYA", "BAGBAG"): (
        "0205003000",
        "DepEd spelling variant for Bagabag, Nueva Vizcaya",
    ),
    ("Region III", "BULACAN", "BALIUAG"): (
        "0301403000",
        "Old u-spelling for City of Baliwag, Bulacan",
    ),
    ("Region V", "MASBATE", "PIO V. CORPUZ (LIMBUHAN)"): (
        "0504116000",
        "Z-spelling variant with old name for Pio V. Corpus, Masbate",
    ),
    ("Region VII", "CEBU", "PINAMUNGAHAN"): (
        "0702237000",
        "H-spelling variant for Pinamungajan, Cebu",
    ),
    ("Region VIII", "LEYTE", "BARAUEN"): (
        "0803710000",
        "DepEd vowel typo for Burauen, Leyte",
    ),
    ("Region X", "BUKIDNON", "ANTAPAN"): (
        "1001310000",
        "DepEd missing leading L typo for Lantapan, Bukidnon",
    ),
    ("Region X", "BUKIDNON", "CITY MALAYBALAY (Capital)"): (
        "1001312000",
        "Non-standard prefix for City of Malaybalay, Bukidnon",
    ),
    ("Region X", "MISAMIS OCCIDENTAL", "DON VICTORIANO CHIONGBIAN"): (
        "1004217000",
        "Long official variant for Don Victoriano, Misamis Occidental",
    ),
    ("Region X", "MISAMIS OCCIDENTAL", "OZAMIS CITY"): (
        "1004210000",
        "S-spelling variant for City of Ozamiz, Misamis Occidental",
    ),
    ("Region XI", "DAVAO DEL NORTE", "SAN ISIDRO"): (
        "1102324000",
        "Old name for Sawata (formerly San Isidro), Davao del Norte",
    ),
}


def _make_exception(
    dataset: str,
    rule: str,
    reason: str,
    source_key: str,
    psgc10: str | None = None,
    details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Create a structured exception record."""
    rec: dict[str, Any] = {
        "dataset": dataset,
        "rule": rule,
        "reason": reason,
        "source_key": source_key,
        "psgc10": psgc10,
    }
    if details:
        rec["details"] = details
    return rec


def load_psgc_need_catalog(psgc_path: Path) -> dict[str, Any]:
    """Load PSGC 3Q 2026 units, correspondence codes, and alias lookup."""
    units, provinces, regions = load_psgc_catalog(psgc_path)

    rows = read_sheet(str(psgc_path), "PSGC")
    header = [h.strip() for h in rows[0]]
    col_code = header.index("10-digit PSGC")
    col_corr = header.index("Correspondence Code")
    col_level = header.index("Geographic Level")
    col_name = header.index("Name")

    corr_to_city_mun: dict[str, str] = {}
    corr_to_submun: dict[str, str] = {}
    corr_to_prov: dict[str, str] = {}

    for raw in rows[1:]:
        row = raw + [""] * (len(header) - len(raw))
        code = row[col_code].strip()
        corr = row[col_corr].strip()
        level = row[col_level].strip()
        if not re.fullmatch(r"\d{10}", code) or not corr:
            continue
        if level in ("City", "Mun"):
            corr_to_city_mun[corr] = code
        elif level == "SubMun":
            corr_to_submun[corr] = clean(row[col_name])
        elif level == "Prov":
            corr_to_prov[corr] = code

    alias_index: dict[str, list[tuple[dict[str, Any], bool]]] = defaultdict(list)
    for u in units.values():
        if u["level"] == "Prov":
            continue
        alias_index[norm(u["name"])].append((u, False))
        for old in u["old_names"]:
            if norm(old) != norm(u["name"]):
                alias_index[norm(old)].append((u, True))

    return {
        "units": units,
        "provinces": provinces,
        "regions": regions,
        "corr_to_city_mun": corr_to_city_mun,
        "corr_to_submun": corr_to_submun,
        "corr_to_prov": corr_to_prov,
        "alias_index": alias_index,
    }


def _find_sae_2023_columns(rows: list[list[str]]) -> tuple[int, int, int]:
    """Identify PSGC, 2023 poverty incidence, and 2023 CV columns from SAE headers."""
    group_row = rows[1]
    year_row = rows[4]

    pov_start = next(
        i for i, v in enumerate(group_row) if "poverty incidence" in (v or "").lower()
    )
    cv_start = next(
        i for i, v in enumerate(group_row) if "coefficient of variation" in (v or "").lower()
    )

    pov_2023_col = next(
        i
        for i in range(pov_start, cv_start)
        if str(year_row[i]).strip() == str(POVERTY_SURVEY_YEAR)
    )
    se_start = next(
        (i for i, v in enumerate(group_row) if "standard error" in (v or "").lower()),
        len(year_row),
    )
    cv_2023_col = next(
        i
        for i in range(cv_start, se_start)
        if str(year_row[i]).strip() == str(POVERTY_SURVEY_YEAR)
    )
    return 0, pov_2023_col, cv_2023_col


def _extract_sae_2023(
    sae_path: Path,
    catalog: dict[str, Any],
) -> tuple[list[dict[str, Any]], dict[str, Any], list[dict[str, Any]]]:
    """Extract 2023 municipal SAE poverty incidence and CV at City/Mun levels only."""
    if not sae_path.exists():
        raise FileNotFoundError(f"SAE workbook not found: {sae_path}")

    rows = read_sheet(str(sae_path), SAE_SHEET_NAME)
    col_id, col_pov, col_cv = _find_sae_2023_columns(rows)

    corr_to_city_mun = catalog["corr_to_city_mun"]
    corr_to_submun = catalog["corr_to_submun"]
    corr_to_prov = catalog["corr_to_prov"]
    units = catalog["units"]

    records: list[dict[str, Any]] = []
    exceptions: list[dict[str, Any]] = []
    stats = Counter()

    for raw in rows[5:]:
        row = raw + [""] * (max(col_id, col_pov, col_cv) + 1 - len(raw))
        raw_id = str(row[col_id]).strip()
        if not raw_id.isdigit():
            continue

        stats["total_data_rows"] += 1
        corr9 = raw_id.zfill(6) + "000"
        mun_label = clean(row[2]) if len(row) > 2 else raw_id

        if corr9 in corr_to_submun:
            stats["excluded_submun"] += 1
            exceptions.append(
                _make_exception(
                    dataset="sae_2023",
                    rule="exclude_sub_municipality",
                    reason=(
                        "Manila sub-municipal district excluded from SAE municipal layer; "
                        "City of Manila poverty comes from the PSA 2023 HUC series"
                    ),
                    source_key=f"{raw_id}:{mun_label}",
                )
            )
            continue

        if corr9 in corr_to_prov and corr9 not in corr_to_city_mun:
            stats["excluded_province"] += 1
            exceptions.append(
                _make_exception(
                    dataset="sae_2023",
                    rule="exclude_province",
                    reason="Province-level code excluded from municipal SAE layer",
                    source_key=f"{raw_id}:{mun_label}",
                )
            )
            continue

        psgc10 = corr_to_city_mun.get(corr9)
        if psgc10 is None or units[psgc10]["level"] not in ("City", "Mun"):
            stats["unmatched"] += 1
            exceptions.append(
                _make_exception(
                    dataset="sae_2023",
                    rule="unmatched_correspondence_code",
                    reason=f"SAE correspondence code {corr9} did not match a PSGC City/Mun unit",
                    source_key=f"{raw_id}:{mun_label}",
                )
            )
            continue

        pov_val = pd.to_numeric(row[col_pov], errors="coerce")
        cv_val = pd.to_numeric(row[col_cv], errors="coerce")
        if pd.isna(pov_val) or pd.isna(cv_val):
            stats["missing_estimate"] += 1
            exceptions.append(
                _make_exception(
                    dataset="sae_2023",
                    rule="missing_or_unreliable_need_context",
                    reason=f"SAE 2023 estimate not generated for {mun_label}",
                    source_key=f"{raw_id}:{mun_label}",
                    psgc10=psgc10,
                )
            )
            continue

        stats["matched_valid"] += 1
        records.append(
            {
                "psgc10": psgc10,
                "survey_year": POVERTY_SURVEY_YEAR,
                "poverty_incidence_pct": float(pov_val),
                "estimate_cv_pct": float(cv_val),
                "poverty_cv_gt_20": bool(float(cv_val) > POVERTY_CV_CUTOFF_PCT),
                "source_series": "PSA_SAE_2023",
            }
        )

    summary = {
        "total_data_rows": int(stats["total_data_rows"]),
        "matched_valid": int(stats["matched_valid"]),
        "missing_estimate": int(stats["missing_estimate"]),
        "excluded_submun": int(stats["excluded_submun"]),
        "excluded_province": int(stats["excluded_province"]),
        "unmatched": int(stats["unmatched"]),
        "poverty_cv_gt_20_count": sum(1 for r in records if r["poverty_cv_gt_20"]),
    }
    return records, summary, exceptions


def _extract_huc_2023(
    subnat_pov_path: Path,
    catalog: dict[str, Any],
) -> tuple[list[dict[str, Any]], dict[str, Any], list[dict[str, Any]]]:
    """Extract 2023 HUC and independent-city population poverty from PSA series."""
    if not subnat_pov_path.exists():
        raise FileNotFoundError(f"Subnational poverty CSV not found: {subnat_pov_path}")

    df = pd.read_csv(subnat_pov_path)
    df23 = df[df["fiscal_year"] == POVERTY_SURVEY_YEAR].copy()
    units = catalog["units"]

    # Include geo_level == "HUC" plus the three HUC/ICC cities tagged "Province" in Table 2a
    city_like_mask = (df23["geo_level"] == "HUC") | (
        (df23["geo_level"] == "Province") & (df23["geo_name"].isin(HUC_CITY_TO_PSGC))
    )
    candidates = df23[city_like_mask].copy()

    records: list[dict[str, Any]] = []
    exceptions: list[dict[str, Any]] = []
    stats = Counter()
    stats["non_huc_rows_excluded"] = int(len(df23) - len(candidates))

    for _, row in candidates.iterrows():
        geo_name = str(row["geo_name"]).strip()
        geo_level = str(row["geo_level"]).strip()
        stats["candidate_rows"] += 1

        if geo_name in HUC_EXCLUDED_PROVINCE_NAMES:
            stats["excluded_provinces"] += 1
            exceptions.append(
                _make_exception(
                    dataset="huc_2023",
                    rule="exclude_province_mislabeled_huc",
                    reason=(
                        f"{geo_name} is a province mislabeled geo_level='HUC' in PSA CSV; "
                        "constituent municipalities are covered by SAE 2023"
                    ),
                    source_key=f"{row['region']}:{geo_name}",
                )
            )
            continue

        psgc10 = HUC_CITY_TO_PSGC.get(geo_name)
        if psgc10 is None or psgc10 not in units or units[psgc10]["level"] not in ("City", "Mun"):
            stats["unmatched"] += 1
            exceptions.append(
                _make_exception(
                    dataset="huc_2023",
                    rule="unmatched_huc_name",
                    reason=f"Unmatched HUC/city row {geo_name!r} (geo_level={geo_level!r})",
                    source_key=f"{row['region']}:{geo_name}",
                )
            )
            continue

        # Use pop_pov_pct / pop_pov_cv_pct so HUC series matches SAE 2023 population poverty
        pov_val = pd.to_numeric(row["pop_pov_pct"], errors="coerce")
        cv_val = pd.to_numeric(row["pop_pov_cv_pct"], errors="coerce")
        if pd.isna(pov_val) or pd.isna(cv_val):
            stats["missing_estimate"] += 1
            exceptions.append(
                _make_exception(
                    dataset="huc_2023",
                    rule="missing_or_unreliable_need_context",
                    reason=f"PSA 2023 population poverty estimate is missing for {geo_name}",
                    source_key=f"{row['region']}:{geo_name}",
                    psgc10=psgc10,
                )
            )
            continue

        stats["matched_valid"] += 1
        records.append(
            {
                "psgc10": psgc10,
                "survey_year": POVERTY_SURVEY_YEAR,
                "poverty_incidence_pct": float(pov_val),
                "estimate_cv_pct": float(cv_val),
                "poverty_cv_gt_20": bool(float(cv_val) > POVERTY_CV_CUTOFF_PCT),
                "source_series": "PSA_HUC_2023",
            }
        )

    summary = {
        "candidate_rows": int(stats["candidate_rows"]),
        "matched_valid": int(stats["matched_valid"]),
        "missing_estimate": int(stats["missing_estimate"]),
        "excluded_provinces": int(stats["excluded_provinces"]),
        "non_huc_rows_excluded": int(stats["non_huc_rows_excluded"]),
        "unmatched": int(stats["unmatched"]),
        "poverty_cv_gt_20_count": sum(1 for r in records if r["poverty_cv_gt_20"]),
    }
    return records, summary, exceptions


def build_lgu_poverty(
    sae_path: Path,
    subnat_pov_path: Path,
    catalog: dict[str, Any],
) -> tuple[pd.DataFrame, dict[str, Any], list[dict[str, Any]]]:
    """Combine 2023 municipal SAE and HUC/independent city poverty into lgu_poverty."""
    sae_records, sae_stats, sae_exc = _extract_sae_2023(sae_path, catalog)
    huc_records, huc_stats, huc_exc = _extract_huc_2023(subnat_pov_path, catalog)

    sae_codes = {r["psgc10"] for r in sae_records}
    huc_codes = {r["psgc10"] for r in huc_records}
    overlap = sorted(sae_codes & huc_codes)
    if overlap:
        raise ValueError(f"Unexpected overlap between SAE 2023 and HUC 2023 PSGC codes: {overlap}")

    cols = [
        "psgc10",
        "survey_year",
        "poverty_incidence_pct",
        "estimate_cv_pct",
        "poverty_cv_gt_20",
        "source_series",
    ]
    df = pd.DataFrame(sae_records + huc_records, columns=cols)
    df = df.sort_values("psgc10").reset_index(drop=True)
    df["survey_year"] = df["survey_year"].astype(int)
    df["poverty_incidence_pct"] = df["poverty_incidence_pct"].astype(float)
    df["estimate_cv_pct"] = df["estimate_cv_pct"].astype(float)
    df["poverty_cv_gt_20"] = df["poverty_cv_gt_20"].astype(bool)

    stats = {
        "poverty_basis": "population_poverty_incidence_pct",
        "sae_2023": sae_stats,
        "huc_2023": huc_stats,
        "combined_valid_lgus": int(len(df)),
        "combined_cv_gt_20": int(df["poverty_cv_gt_20"].sum()),
        "overlap_count": len(overlap),
    }
    return df, stats, sae_exc + huc_exc


def _resolve_enrolment_place(
    region: str,
    province: str,
    municipality: str,
    catalog: dict[str, Any],
) -> tuple[str | None, str, str | None]:
    """Resolve one (region, province, municipality) tuple to (psgc10, match_method, note)."""
    if region == "BARMM" and province in ("NORTH COTABATO", "(SGA - North Cotabato)"):
        return (
            None,
            "excluded_barmm_sga",
            "BARMM Special Geographic Area schools listed under old North Cotabato "
            "parent municipalities cannot map 1-to-1 to PSGC 19999xx000 at place grain",
        )

    if province == "MANILA, NCR, FIRST DISTRICT":
        return "1380600000", "manila_district_rollup", None

    key = (region, province, municipality)
    if key in ENROLMENT_PLACE_FIXES:
        psgc10, reason = ENROLMENT_PLACE_FIXES[key]
        return psgc10, "fix_table", reason

    provinces = catalog["provinces"]
    alias_index = catalog["alias_index"]

    wanted_provs = ENROLMENT_PROVINCE_FIXES.get(province, [province])
    wanted_norm = {norm(p) for p in wanted_provs}
    prov_codes = {p5 for p5, u in provinces.items() if norm(u["name"]) in wanted_norm}

    candidates = alias_index.get(norm(municipality), [])
    in_prov = [(u, old) for u, old in candidates if u["has_province"] and u["prov5"] in prov_codes]
    if not in_prov:
        in_prov = [(u, old) for u, old in candidates if not u["has_province"]]
    if len(in_prov) > 1:
        current = [(u, old) for u, old in in_prov if not old]
        if current:
            in_prov = current

    unique = {u["psgc10"]: (u, old) for u, old in in_prov}
    if len(unique) == 1:
        u, old = next(iter(unique.values()))
        method = "auto_old_name" if old else "auto_name"
        return u["psgc10"], method, None

    return None, "UNRESOLVED", f"Candidates: {[u['psgc10'] for u in unique.values()]}"


def build_lgu_enrolment(
    enrolment_path: Path,
    catalog: dict[str, Any],
) -> tuple[pd.DataFrame, dict[str, Any], list[dict[str, Any]]]:
    """Aggregate SY 2024-25 public schools and learners to 10-digit City/Mun PSGC."""
    if not enrolment_path.exists():
        raise FileNotFoundError(f"Enrolment CSV not found: {enrolment_path}")

    df = pd.read_csv(enrolment_path, dtype=str)
    sector_counts = {str(k): int(v) for k, v in df["sector"].value_counts(dropna=False).items()}

    pub = df[df["sector"] == "Public"].copy()
    grade_cols = [c for c in df.columns if c.endswith("_male") or c.endswith("_female")]
    if not grade_cols:
        raise ValueError("No grade/sex learner columns (*_male / *_female) found in enrolment CSV")

    pub[grade_cols] = pub[grade_cols].apply(pd.to_numeric, errors="coerce").fillna(0)
    pub["school_learners"] = pub[grade_cols].sum(axis=1).astype(int)

    places = pub.groupby(["region", "province", "municipality"], as_index=False).agg(
        public_schools=("school_id", "count"),
        public_learners=("school_learners", "sum"),
    )

    units = catalog["units"]
    matched_rows: list[dict[str, Any]] = []
    exceptions: list[dict[str, Any]] = []
    method_counts: Counter[str] = Counter()
    unmatched_places = 0
    unmatched_schools = 0
    unmatched_learners = 0
    excluded_places = 0
    excluded_schools = 0
    excluded_learners = 0

    for _, row in places.iterrows():
        region = str(row["region"]).strip()
        province = str(row["province"]).strip()
        municipality = str(row["municipality"]).strip()
        n_schools = int(row["public_schools"])
        n_learners = int(row["public_learners"])

        psgc10, method, note = _resolve_enrolment_place(region, province, municipality, catalog)
        if psgc10 is None:
            if method == "excluded_barmm_sga":
                excluded_places += 1
                excluded_schools += n_schools
                excluded_learners += n_learners
                rule = "barmm_sga_unmapped_at_lgu_grain"
            else:
                unmatched_places += 1
                unmatched_schools += n_schools
                unmatched_learners += n_learners
                rule = "unresolved_enrolment_place"
            exceptions.append(
                _make_exception(
                    dataset="enrolment_2024_25",
                    rule=rule,
                    reason=note or "Unresolved enrolment place",
                    source_key=f"{region} | {province} | {municipality}",
                    details={"public_schools": n_schools, "public_learners": n_learners},
                )
            )
            continue

        if psgc10 not in units or units[psgc10]["level"] not in ("City", "Mun"):
            raise ValueError(f"Enrolment mapped to non-City/Mun PSGC {psgc10!r}")

        method_counts[method] += 1
        matched_rows.append(
            {
                "psgc10": psgc10,
                "public_learners": n_learners,
                "public_schools": n_schools,
                "match_method": method,
            }
        )

    matched_df = pd.DataFrame(matched_rows)
    if matched_df.empty:
        out = pd.DataFrame(
            columns=[
                "psgc10",
                "school_year",
                "public_learners",
                "public_schools",
                "learners_per_school",
                "match_method",
            ]
        )
    else:
        out = matched_df.groupby("psgc10", as_index=False).agg(
            public_learners=("public_learners", "sum"),
            public_schools=("public_schools", "sum"),
            match_method=("match_method", lambda s: "|".join(sorted(set(s)))),
        )
        out["school_year"] = ENROLMENT_SCHOOL_YEAR
        out["learners_per_school"] = np.where(
            out["public_schools"] > 0,
            out["public_learners"] / out["public_schools"],
            np.nan,
        )
        out = out[
            [
                "psgc10",
                "school_year",
                "public_learners",
                "public_schools",
                "learners_per_school",
                "match_method",
            ]
        ].sort_values("psgc10").reset_index(drop=True)

    total_schools = int(pub.shape[0])
    total_learners = int(pub["school_learners"].sum())
    matched_schools = int(out["public_schools"].sum()) if not out.empty else 0
    matched_learners = int(out["public_learners"].sum()) if not out.empty else 0

    stats = {
        "total_raw_rows": int(len(df)),
        "sector_counts": sector_counts,
        "public_schools_total": total_schools,
        "public_learners_total": total_learners,
        "unique_places_total": int(len(places)),
        "matched_places": int(len(places) - excluded_places - unmatched_places),
        "matched_lgus": int(len(out)),
        "matched_schools": matched_schools,
        "matched_learners": matched_learners,
        "matched_learner_share": (matched_learners / total_learners) if total_learners else 0.0,
        "excluded_places": excluded_places,
        "excluded_schools": excluded_schools,
        "excluded_learners": excluded_learners,
        "unmatched_places": unmatched_places,
        "unmatched_schools": unmatched_schools,
        "unmatched_learners": unmatched_learners,
        "match_methods": dict(sorted(method_counts.items())),
    }
    return out, stats, exceptions


def _load_flemms_2024_by_region(literacy_path: Path) -> tuple[dict[str, dict[str, float]], int]:
    """Load 2024 FLEMMS literacy by canonical PSGC 2-digit region code, excluding PHL."""
    if not literacy_path.exists():
        raise FileNotFoundError(f"Literacy CSV not found: {literacy_path}")

    df = pd.read_csv(literacy_path)
    df24 = df[df["fiscal_year"] == LITERACY_SURVEY_YEAR].copy()
    phl_excluded = int((df24["is_national_total"] == 1).sum() or (df24["region"] == "PHL").sum())
    reg_rows = df24[(df24["is_national_total"] == 0) & (df24["region"] != "PHL")].copy()

    out: dict[str, dict[str, float]] = {}
    for _, row in reg_rows.iterrows():
        raw_reg = str(row["region"]).strip()
        reg_code = REGION_SHORT_TO_CODE.get(raw_reg)
        if reg_code is None:
            raise ValueError(f"Unknown region label in FLEMMS 2024: {raw_reg!r}")
        out[reg_code] = {
            "functional_literacy_pct": float(row["func_lit_pct_total"]),
            "basic_literacy_pct": float(row["basic_lit_pct_total"]),
        }
    return out, phl_excluded


def _load_regional_poverty_2023(subnat_pov_path: Path) -> tuple[dict[str, dict[str, float]], int]:
    """Load 2023 regional poverty (population + family) by canonical PSGC 2-digit region code."""
    df = pd.read_csv(subnat_pov_path)
    df23 = df[df["fiscal_year"] == POVERTY_SURVEY_YEAR].copy()
    phl_excluded = int((df23["is_national_total"] == 1).sum() or (df23["region"] == "PHL").sum())
    reg_rows = df23[
        (df23["is_regional_total"] == 1)
        & (df23["is_national_total"] == 0)
        & (df23["region"] != "PHL")
    ].copy()

    out: dict[str, dict[str, float]] = {}
    for _, row in reg_rows.iterrows():
        raw_reg = str(row["region"]).strip()
        reg_code = REGION_SHORT_TO_CODE.get(raw_reg)
        if reg_code is None:
            raise ValueError(f"Unknown region label in regional poverty 2023: {raw_reg!r}")
        out[reg_code] = {
            "poverty_pct": float(row["pop_pov_pct"]),
            "fam_poverty_pct": float(row["fam_pov_pct"]),
        }
    return out, phl_excluded


def _load_deped_osec_gaa_2024(
    gaa_panel_path: Path,
    gaa_parquet_path: Path | None,
) -> tuple[dict[str, float], float | None, list[dict[str, Any]]]:
    """Load FY 2024 DepEd OSEC regional GAA, keeping Central Office separate from NCR."""
    if not gaa_panel_path.exists():
        raise FileNotFoundError(f"GAA agency-region panel CSV not found: {gaa_panel_path}")

    panel = pd.read_csv(gaa_panel_path)
    osec = panel[
        (panel["fiscal_year"] == GAA_FISCAL_YEAR)
        & (panel["department_name"].str.contains("Department of Education", na=False))
        & (panel["agency_name"] == "Office of the Secretary")
    ].copy()

    gaa_by_code: dict[str, float] = {}
    for _, row in osec.iterrows():
        raw_reg = str(row["region"]).strip()
        if raw_reg == "Central/Nationwide":
            continue
        reg_code = REGION_SHORT_TO_CODE.get(raw_reg)
        if reg_code is None:
            raise ValueError(f"Unknown region label in GAA panel: {raw_reg!r}")
        gaa_by_code[reg_code] = float(row["gaa_total_php"])

    central_office_php: float | None = None
    exceptions: list[dict[str, Any]] = []
    if gaa_parquet_path is not None and gaa_parquet_path.exists():
        line_items = pd.read_parquet(
            gaa_parquet_path,
            columns=[
                "fiscal_year",
                "department_code",
                "agency_code",
                "region",
                "operunit_code",
                "is_line_item",
                "amount_php",
            ],
            filters=[
                ("fiscal_year", "==", GAA_FISCAL_YEAR),
                ("department_code", "==", "07"),
                ("agency_code", "==", "001"),
                ("is_line_item", "==", 1),
            ],
        )
        central_mask = line_items["operunit_code"].astype(str).eq("0100000")
        central_office_php = float(line_items.loc[central_mask, "amount_php"].sum())
        if "13" in gaa_by_code and central_office_php > 0:
            ncr_central = float(
                line_items.loc[central_mask & line_items["region"].eq("NCR"), "amount_php"].sum()
            )
            gaa_by_code["13"] = gaa_by_code["13"] - ncr_central
            exceptions.append(
                _make_exception(
                    dataset="gaa_2024",
                    rule="separate_central_office_from_ncr",
                    reason=(
                        "DepEd OSEC Central Office appropriation (operunit_code 0100000) "
                        "is tagged NCR in the raw extract; separated from NCR regional total "
                        "per ERD Rule 9"
                    ),
                    source_key="DepEd OSEC FY2024 operunit 0100000",
                    details={"central_office_gaa_php": ncr_central},
                )
            )

    return gaa_by_code, central_office_php, exceptions


def build_regional_context(
    literacy_path: Path,
    subnat_pov_path: Path,
    gaa_panel_path: Path,
    gaa_parquet_path: Path | None,
    lgu_enrolment: pd.DataFrame,
    catalog: dict[str, Any],
) -> tuple[pd.DataFrame, dict[str, Any], list[dict[str, Any]]]:
    """Build the 18-region context DataFrame with NIR and Central Office rules."""
    regions = catalog["regions"]
    lit_by_code, lit_phl_excluded = _load_flemms_2024_by_region(literacy_path)
    pov_by_code, pov_phl_excluded = _load_regional_poverty_2023(subnat_pov_path)
    gaa_by_code, central_office_php, gaa_exc = _load_deped_osec_gaa_2024(
        gaa_panel_path, gaa_parquet_path
    )

    enr_reg = lgu_enrolment.copy()
    enr_reg["region_code"] = enr_reg["psgc10"].str[:2]
    enr_by_code = (
        enr_reg.groupby("region_code", as_index=False)
        .agg(public_learners=("public_learners", "sum"), public_schools=("public_schools", "sum"))
        .set_index("region_code")
        .to_dict(orient="index")
    )

    # NIR rule (PRD §5.3 & ERD Rule 9): combine VI (06) + VII (07) GAA over VI + VII + NIR (18) learners
    vi_vii_gaa = gaa_by_code.get("06", 0.0) + gaa_by_code.get("07", 0.0)
    vi_vii_nir_learners = sum(
        int(enr_by_code.get(code, {}).get("public_learners", 0)) for code in ("06", "07", "18")
    )
    combined_vi_vii_nir_per_learner = (
        vi_vii_gaa / vi_vii_nir_learners if vi_vii_nir_learners > 0 else np.nan
    )

    rows: list[dict[str, Any]] = []
    exceptions: list[dict[str, Any]] = list(gaa_exc)
    for reg_code in sorted(regions):
        enr_info = enr_by_code.get(reg_code, {"public_learners": 0, "public_schools": 0})
        learners = int(enr_info["public_learners"])
        schools = int(enr_info["public_schools"])
        lps = learners / schools if schools > 0 else np.nan

        if reg_code in ("06", "07", "18"):
            gaa_php = gaa_by_code.get(reg_code, np.nan)
            gaa_per_learner = combined_vi_vii_nir_per_learner
            nir_status = "combined_vi_vii_nir"
        elif reg_code == "19":
            gaa_php = np.nan
            gaa_per_learner = np.nan
            nir_status = "not_separately_appropriated"
            exceptions.append(
                _make_exception(
                    dataset="gaa_2024",
                    rule="barmm_not_separately_appropriated",
                    reason=(
                        "BARMM education is funded via BARMM MBHTE regional block grant, "
                        "not DepEd OSEC regional appropriations"
                    ),
                    source_key="19:BARMM",
                )
            )
        else:
            gaa_php = gaa_by_code.get(reg_code, np.nan)
            gaa_per_learner = (
                gaa_php / learners if pd.notna(gaa_php) and learners > 0 else np.nan
            )
            nir_status = "direct"

        lit_info = lit_by_code.get(reg_code, {})
        pov_info = pov_by_code.get(reg_code, {})
        rows.append(
            {
                "region_code": reg_code,
                "region_short": CODE_TO_REGION_SHORT[reg_code],
                "region_name": regions[reg_code],
                "reference_year": GAA_FISCAL_YEAR,
                "functional_literacy_pct": lit_info.get("functional_literacy_pct", np.nan),
                "basic_literacy_pct": lit_info.get("basic_literacy_pct", np.nan),
                "literacy_year": LITERACY_SURVEY_YEAR,
                "poverty_pct": pov_info.get("poverty_pct", np.nan),
                "fam_poverty_pct": pov_info.get("fam_poverty_pct", np.nan),
                "poverty_year": POVERTY_SURVEY_YEAR,
                "public_learners": learners,
                "public_schools": schools,
                "learners_per_school": lps,
                "school_year": ENROLMENT_SCHOOL_YEAR,
                "deped_osec_gaa_php": gaa_php,
                "gaa_fiscal_year": GAA_FISCAL_YEAR,
                "gaa_per_learner_php": gaa_per_learner,
                "nir_status": nir_status,
            }
        )

    out = pd.DataFrame(rows)
    stats = {
        "regions_count": int(len(out)),
        "literacy_phl_excluded": lit_phl_excluded,
        "poverty_phl_excluded": pov_phl_excluded,
        "central_office_gaa_php_separated": central_office_php,
        "combined_vi_vii_nir_gaa_php": float(vi_vii_gaa),
        "combined_vi_vii_nir_learners": int(vi_vii_nir_learners),
        "combined_vi_vii_nir_per_learner_php": float(combined_vi_vii_nir_per_learner),
        "barmm_gaa_status": "not_separately_appropriated",
    }
    return out, stats, exceptions


def compute_lgu_dim_coverage(
    lgu_dim: pd.DataFrame,
    lgu_poverty: pd.DataFrame,
    lgu_enrolment: pd.DataFrame,
) -> dict[str, Any]:
    """Summarize LGU dimension join coverage for cities/municipalities and exclude provinces."""
    if lgu_dim.empty:
        return {"lgu_dim_rows": 0}

    is_city_mun = lgu_dim["lgu_type"].isin(CITY_MUN_LGU_TYPES)
    city_mun = lgu_dim[is_city_mun]
    provinces = lgu_dim[~is_city_mun]

    pov_codes = set(lgu_poverty["psgc10"])
    enr_codes = set(lgu_enrolment["psgc10"])
    cm_codes = set(city_mun["psgc10"])
    prov_codes = set(provinces["psgc10"])

    return {
        "lgu_dim_total": int(len(lgu_dim)),
        "city_mun_total": int(len(city_mun)),
        "city_mun_with_poverty": int(len(cm_codes & pov_codes)),
        "city_mun_missing_poverty": sorted(cm_codes - pov_codes),
        "city_mun_with_enrolment": int(len(cm_codes & enr_codes)),
        "city_mun_missing_enrolment": sorted(cm_codes - enr_codes),
        "city_mun_with_both": int(len(cm_codes & pov_codes & enr_codes)),
        "province_governments_count": int(len(provinces)),
        "province_leakage_in_poverty": sorted(prov_codes & pov_codes),
        "province_leakage_in_enrolment": sorted(prov_codes & enr_codes),
    }


def run_need_and_context(
    root_dir: Path | None = None,
    lgu_dim: pd.DataFrame | None = None,
) -> dict[str, Any]:
    """Run Need inputs and Regional Context processing against repository data files."""
    root = Path(root_dir) if root_dir is not None else Path(__file__).resolve().parent.parent

    psgc_path = root / "data" / "External" / "PSGC-3Q-2026-Publication-Datafile.xlsx"
    sae_path = root / "data" / "External" / "2_2023 SAE_with PSGC_noHUC_06Feb2026.xlsx"
    subnat_pov_path = (
        root
        / "data"
        / "PSA"
        / "Poverty"
        / "Poverty_Thresholds_Incidence"
        / "subnational_poverty_incidence_2018_2023.csv"
    )
    enrolment_path = (
        root
        / "data"
        / "External"
        / "Enrollment"
        / "Enrollment-in-SY-2024-2025"
        / "Enrollment in SY 2024-2025"
        / "enrollment_2024-25.csv"
    )
    literacy_path = (
        root
        / "data"
        / "PSA"
        / "Education"
        / "Regional_Learning_Literacy"
        / "region_learning_literacy_2013_2024.csv"
    )
    gaa_panel_path = (
        root
        / "data"
        / "BetterGov"
        / "Open_Budget_Data"
        / "open_budget_gaa_agency_region_panel_2020_2026.csv"
    )
    gaa_parquet_path = (
        root
        / "data"
        / "BetterGov"
        / "Open_Budget_Data"
        / "open_budget_gaa_2020_2026.parquet"
    )

    catalog = load_psgc_need_catalog(psgc_path)
    lgu_poverty, pov_stats, pov_exc = build_lgu_poverty(sae_path, subnat_pov_path, catalog)
    lgu_enrolment, enr_stats, enr_exc = build_lgu_enrolment(enrolment_path, catalog)
    regional_context, reg_stats, reg_exc = build_regional_context(
        literacy_path=literacy_path,
        subnat_pov_path=subnat_pov_path,
        gaa_panel_path=gaa_panel_path,
        gaa_parquet_path=gaa_parquet_path,
        lgu_enrolment=lgu_enrolment,
        catalog=catalog,
    )

    join_stats: dict[str, Any] = {
        "lgu_poverty": pov_stats,
        "lgu_enrolment": enr_stats,
        "regional_context": reg_stats,
    }
    if lgu_dim is not None:
        join_stats["lgu_dim_coverage"] = compute_lgu_dim_coverage(
            lgu_dim, lgu_poverty, lgu_enrolment
        )

    return {
        "lgu_poverty": lgu_poverty,
        "lgu_enrolment": lgu_enrolment,
        "regional_context": regional_context,
        "join_stats": join_stats,
        "exceptions": pov_exc + enr_exc + reg_exc,
    }


if __name__ == "__main__":
    import json

    result = run_need_and_context()
    print("=== join_stats ===")
    print(json.dumps(result["join_stats"], indent=2))
    print("\n=== lgu_poverty sample ===")
    print(result["lgu_poverty"].head(5).to_string())
    print("\n=== lgu_enrolment sample ===")
    print(result["lgu_enrolment"].head(5).to_string())
    print("\n=== regional_context ===")
    print(result["regional_context"].to_string())
