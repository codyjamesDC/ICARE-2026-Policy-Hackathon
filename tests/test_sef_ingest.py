"""Unit and integration tests for Stages 1-5 of EDU-MONEYTOR (pipeline/sef_ingest.py)."""

from __future__ import annotations

import csv
import sys
from pathlib import Path

import openpyxl
import pandas as pd
import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.sef_ingest import (
    COLLECTIONS_COL,
    EXPENDITURE_CATEGORY_MAP,
    REQUIRED_SEF_COLUMNS,
    SRE_SEF_COL,
    TOTAL_EXPENDITURE_COL,
    run_sef_ingest,
)

REGIONS_18 = [
    ("0100000000", "Region I (Ilocos Region)"),
    ("0200000000", "Region II (Cagayan Valley)"),
    ("0300000000", "Region III (Central Luzon)"),
    ("0400000000", "Region IV-A (CALABARZON)"),
    ("0500000000", "Region V (Bicol Region)"),
    ("0600000000", "Region VI (Western Visayas)"),
    ("0700000000", "Region VII (Central Visayas)"),
    ("0800000000", "Region VIII (Eastern Visayas)"),
    ("0900000000", "Region IX (Zamboanga Peninsula)"),
    ("1000000000", "Region X (Northern Mindanao)"),
    ("1100000000", "Region XI (Davao Region)"),
    ("1200000000", "Region XII (SOCCSKSARGEN)"),
    ("1300000000", "National Capital Region (NCR)"),
    ("1400000000", "Cordillera Administrative Region (CAR)"),
    ("1600000000", "Region XIII (Caraga)"),
    ("1700000000", "MIMAROPA Region"),
    ("1800000000", "Negros Island Region (NIR)"),
    ("1900000000", "Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)"),
]


def _make_sef_row(
    *,
    fy: int = 2024,
    sheet: str = "Income",
    units: str = "PHP",
    region: str = "Region I",
    province: str = "Alpha",
    lgu_name: str = "Beta",
    lgu_type: str = "Municipality",
    collections: str = "1000000.0",
    total_exp: str = "800000.0",
    ga: str = "200000.0",
    others: str = "100000.0",
    elem: str = "300000.0",
    sec: str = "200000.0",
    extra_cat: str = "0.0",
) -> dict[str, str]:
    row = {col: "" for col in REQUIRED_SEF_COLUMNS}
    row.update(
        {
            "fiscal_year": str(fy),
            "source_file": f"FY{fy}-SEF.xlsx",
            "source_sheet": sheet,
            "source_units": units,
            "Region": region,
            "Province": province,
            "LGU Name": lgu_name,
            "LGU Type": lgu_type,
        }
    )
    if sheet == "Income":
        row[COLLECTIONS_COL] = collections
    else:
        for col, out_name in EXPENDITURE_CATEGORY_MAP.items():
            if out_name == "general_admin_php":
                row[col] = ga
            elif out_name == "others_php":
                row[col] = others
            elif out_name == "elementary_php":
                row[col] = elem
            elif out_name == "secondary_php":
                row[col] = sec
            elif out_name == "education_subsidiary_services_php":
                row[col] = extra_cat
            else:
                row[col] = "0.0"
        row[TOTAL_EXPENDITURE_COL] = total_exp
    return row


def _write_csv(path: Path, fieldnames: list[str], rows: list[dict[str, str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def _write_synthetic_psgc(path: Path, unit_rows: list[list[str]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    wb = openpyxl.Workbook()
    ws_ns = wb.active
    ws_ns.title = "National Summary"
    ws_ns.append(["CODE", "", "REGION"])
    for code, name in REGIONS_18:
        ws_ns.append([code, "", name])

    ws_psgc = wb.create_sheet("PSGC")
    ws_psgc.append(
        [
            "",
            "10-digit PSGC",
            "Name",
            "Correspondence Code",
            "Geographic Level",
            "Old names",
            "City Class",
            "Income\nClassification (DOF DO No. 074.2024)",
        ]
    )
    for code, name in REGIONS_18:
        ws_psgc.append(["", code, name, code[:9], "Reg", "", "", ""])
    for r in unit_rows:
        ws_psgc.append(r)
    wb.save(path)
    wb.close()


def _build_synthetic_workspace(
    tmp_path: Path,
    *,
    sef_rows: list[dict[str, str]],
    crosswalk_rows: list[dict[str, str]],
    psgc_unit_rows: list[list[str]],
    ari_rows: list[dict[str, str]] | None = None,
    sre_rows: list[dict[str, str]] | None = None,
    sef_columns: list[str] | None = None,
) -> Path:
    _write_csv(
        tmp_path / "data/LGF/SEF/lgu_sef_2009_2025.csv",
        sef_columns or REQUIRED_SEF_COLUMNS,
        sef_rows,
    )
    _write_csv(
        tmp_path / "data/External/sef_psgc_crosswalk.csv",
        [
            "sef_province",
            "sef_lgu_name",
            "sef_lgu_type",
            "first_year",
            "last_year",
            "n_years",
            "psgc10",
            "psgc_name",
            "psgc_level",
            "city_class",
            "match_method",
            "note",
        ],
        crosswalk_rows,
    )
    _write_synthetic_psgc(
        tmp_path / "data/External/PSGC-3Q-2026-Publication-Datafile.xlsx",
        psgc_unit_rows,
    )
    _write_csv(
        tmp_path / "data/LGF/ARI/lgu_ari_2009_2025.csv",
        ["fiscal_year", "PROVINCE", "LGU NAME", "LGU TYPE", "INCOME CLASS"],
        ari_rows or [],
    )
    _write_csv(
        tmp_path / "data/LGF/SRE/lgu_finance_1992_2025.csv",
        ["fiscal_year", "source_units", "PROVINCE", "LGU NAME", "LGU TYPE", SRE_SEF_COL],
        sre_rows or [],
    )
    return tmp_path


# ------------------------------------------------------------------ Synthetic tests
def test_stage1_fails_loudly_on_missing_column(tmp_path: Path) -> None:
    bad_cols = [c for c in REQUIRED_SEF_COLUMNS if c != COLLECTIONS_COL]
    row = {c: v for c, v in _make_sef_row(sheet="Income").items() if c != COLLECTIONS_COL}
    root = _build_synthetic_workspace(
        tmp_path,
        sef_rows=[row],
        crosswalk_rows=[],
        psgc_unit_rows=[],
        sef_columns=bad_cols,
    )
    with pytest.raises(ValueError, match="missing required columns"):
        run_sef_ingest(root)


def test_stage1_fails_loudly_on_unexpected_units(tmp_path: Path) -> None:
    root = _build_synthetic_workspace(
        tmp_path,
        sef_rows=[_make_sef_row(sheet="Income", units="In Php Million")],
        crosswalk_rows=[],
        psgc_unit_rows=[],
    )
    with pytest.raises(ValueError, match="Unexpected source_units"):
        run_sef_ingest(root)


def test_stage2_blocks_full_key_duplicates_and_preserves_apparent_dups(tmp_path: Path) -> None:
    psgc_units = [
        ["", "1804500000", "Negros Occidental", "", "Prov", "", "", "1st"],
        ["", "1804501000", "San Carlos", "", "Mun", "", "", "3rd*"],
        ["", "1830200000", "City of Bacolod", "", "City", "", "HUC", "1st"],
    ]
    cw_rows = [
        {
            "sef_province": "Negros Occidental",
            "sef_lgu_name": "Negros Occidental",
            "sef_lgu_type": "Province",
            "first_year": "2024",
            "last_year": "2024",
            "n_years": "1",
            "psgc10": "1804500000",
            "psgc_name": "Negros Occidental",
            "psgc_level": "Prov",
            "city_class": "",
            "match_method": "auto_province",
            "note": "",
        },
        {
            "sef_province": "Negros Occidental",
            "sef_lgu_name": "Negros Occidental",
            "sef_lgu_type": "Municipality",
            "first_year": "2024",
            "last_year": "2024",
            "n_years": "1",
            "psgc10": "1804501000",
            "psgc_name": "San Carlos",
            "psgc_level": "Mun",
            "city_class": "",
            "match_method": "fix_table",
            "note": "",
        },
    ]

    # Same name & province with DIFFERENT LGU Type -> apparent dup preserved, NOT dropped
    sef_rows = [
        _make_sef_row(
            fy=2024, sheet="Income", region="NIR", province="Negros Occidental",
            lgu_name="Negros Occidental", lgu_type="Province", collections="5000000.0"
        ),
        _make_sef_row(
            fy=2024, sheet="Expenditures", region="NIR", province="Negros Occidental",
            lgu_name="Negros Occidental", lgu_type="Province"
        ),
        _make_sef_row(
            fy=2024, sheet="Income", region="NIR", province="Negros Occidental",
            lgu_name="Negros Occidental", lgu_type="Municipality", collections="2000000.0"
        ),
        _make_sef_row(
            fy=2024, sheet="Expenditures", region="NIR", province="Negros Occidental",
            lgu_name="Negros Occidental", lgu_type="Municipality"
        ),
    ]
    root = _build_synthetic_workspace(
        tmp_path, sef_rows=sef_rows, crosswalk_rows=cw_rows, psgc_unit_rows=psgc_units
    )
    res = run_sef_ingest(root)
    assert res["key_audit"]["full_key_duplicate_count"] == 0
    assert res["key_audit"]["apparent_duplicates_without_lgu_type_count"] == 2
    assert res["key_audit"]["dropped_for_apparent_duplication"] == 0
    assert len(res["sef_annual"]) == 2
    assert set(res["lgu_dim"]["region_code"]) == {"18"}
    assert set(res["lgu_dim"]["region_name"]) == {"Negros Island Region (NIR)"}
    mun_inc = res["lgu_dim"].loc[res["lgu_dim"]["psgc10"] == "1804501000", "income_class"].iloc[0]
    assert mun_inc == "3rd"

    # Now add a true full-key duplicate -> must raise ValueError
    sef_rows_dup = sef_rows + [sef_rows[0]]
    root_dup = _build_synthetic_workspace(
        tmp_path / "dup", sef_rows=sef_rows_dup, crosswalk_rows=cw_rows, psgc_unit_rows=psgc_units
    )
    with pytest.raises(ValueError, match="Unresolved conflicting/duplicate SEF keys"):
        run_sef_ingest(root_dup)


def test_stages3_to_5_ari_fallback_missing_sheets_reconciliation_and_sre(tmp_path: Path) -> None:
    psgc_units = [
        ["", "0102801000", "Town A", "", "Mun", "", "", "-"],  # triggers ARI fallback
        ["", "1380600000", "City of Manila", "", "City", "", "HUC", "1st"],
        ["", "0402103000", "City of Bacoor", "", "City", "", "CC", "1st"],
        ["", "0102800000", "Ilocos Norte", "", "Prov", "", "", "1st"],
    ]
    cw_rows = [
        {
            "sef_province": "Ilocos Norte",
            "sef_lgu_name": "Town A",
            "sef_lgu_type": "Municipality",
            "first_year": "2023",
            "last_year": "2024",
            "n_years": "2",
            "psgc10": "0102801000",
            "psgc_name": "Town A",
            "psgc_level": "Mun",
            "city_class": "",
            "match_method": "auto_name",
            "note": "",
        },
        {
            "sef_province": "Metro Manila",
            "sef_lgu_name": "Manila",
            "sef_lgu_type": "City",
            "first_year": "2024",
            "last_year": "2024",
            "n_years": "1",
            "psgc10": "1380600000",
            "psgc_name": "City of Manila",
            "psgc_level": "City",
            "city_class": "HUC",
            "match_method": "auto_name",
            "note": "",
        },
        {
            "sef_province": "Cavite",
            "sef_lgu_name": "Bacoor",
            "sef_lgu_type": "Municipality",
            "first_year": "2010",
            "last_year": "2010",
            "n_years": "1",
            "psgc10": "0402103000",
            "psgc_name": "City of Bacoor",
            "psgc_level": "City",
            "city_class": "CC",
            "match_method": "auto_name",
            "note": "",
        },
        {
            "sef_province": "Cavite",
            "sef_lgu_name": "Bacoor City",
            "sef_lgu_type": "City",
            "first_year": "2024",
            "last_year": "2024",
            "n_years": "1",
            "psgc10": "0402103000",
            "psgc_name": "City of Bacoor",
            "psgc_level": "City",
            "city_class": "CC",
            "match_method": "auto_name",
            "note": "",
        },
        {
            "sef_province": "Maguindanao",
            "sef_lgu_name": "Maguindanao",
            "sef_lgu_type": "Province",
            "first_year": "2020",
            "last_year": "2020",
            "n_years": "1",
            "psgc10": "",
            "psgc_name": "",
            "psgc_level": "",
            "city_class": "",
            "match_method": "excluded",
            "note": "Province dissolved",
        },
    ]

    sef_rows = [
        # 1. Town A 2024: valid, reconciled, matches SRE (reported in Php Million!)
        _make_sef_row(
            fy=2024, sheet="Income", province="Ilocos Norte", lgu_name="Town A",
            lgu_type="Municipality", collections="2500000.0"
        ),
        _make_sef_row(
            fy=2024, sheet="Expenditures", province="Ilocos Norte", lgu_name="Town A",
            lgu_type="Municipality", total_exp="1000000.0",
            ga="400000.0", others="100000.0", elem="300000.0", sec="150000.0", extra_cat="50000.0"
        ),
        # 2. Town A 2023: missing Expenditures sheet -> preserved with explicit status & suppressed
        _make_sef_row(
            fy=2023, sheet="Income", province="Ilocos Norte", lgu_name="Town A",
            lgu_type="Municipality", collections="1200000.0"
        ),
        # 3. Manila 2024: positive collections, zero spending -> suppressed; SRE disagrees
        _make_sef_row(
            fy=2024, sheet="Income", region="NCR", province="Metro Manila",
            lgu_name="Manila", lgu_type="City", collections="9000000.0"
        ),
        _make_sef_row(
            fy=2024, sheet="Expenditures", region="NCR", province="Metro Manila",
            lgu_name="Manila", lgu_type="City", total_exp="0.0",
            ga="0.0", others="0.0", elem="0.0", sec="0.0", extra_cat="0.0"
        ),
        # 4. Bacoor 2010 (Municipality) and 2024 (City): cityhood across years; 2024 has category mismatch
        _make_sef_row(
            fy=2010, sheet="Income", province="Cavite", lgu_name="Bacoor",
            lgu_type="Municipality", collections="1000000.0"
        ),
        _make_sef_row(
            fy=2010, sheet="Expenditures", province="Cavite", lgu_name="Bacoor",
            lgu_type="Municipality", total_exp="800000.0"
        ),
        _make_sef_row(
            fy=2024, sheet="Income", province="Cavite", lgu_name="Bacoor City",
            lgu_type="City", collections="5000000.0"
        ),
        _make_sef_row(
            fy=2024, sheet="Expenditures", province="Cavite", lgu_name="Bacoor City",
            lgu_type="City", total_exp="1000000.0",
            ga="100000.0", others="100000.0", elem="100000.0", sec="100000.0", extra_cat="0.0"
        ),
        # 5. Excluded Maguindanao row
        _make_sef_row(
            fy=2020, sheet="Income", region="BARMM", province="Maguindanao",
            lgu_name="Maguindanao", lgu_type="Province", collections="1000000.0"
        ),
        _make_sef_row(
            fy=2020, sheet="Expenditures", region="BARMM", province="Maguindanao",
            lgu_name="Maguindanao", lgu_type="Province", total_exp="500000.0"
        ),
    ]

    ari_rows = [
        {
            "fiscal_year": "2024",
            "PROVINCE": "Ilocos Norte",
            "LGU NAME": "Town A",
            "LGU TYPE": "Municipality",
            "INCOME CLASS": "2nd\n(as Municipality)",
        }
    ]

    sre_rows = [
        {
            "fiscal_year": "2024",
            "source_units": "In Php Million",
            "PROVINCE": "Ilocos Norte",
            "LGU NAME": "Town A",
            "LGU TYPE": "Municipality",
            SRE_SEF_COL: "2.5",
        },
        {
            "fiscal_year": "2024",
            "source_units": "In Php Million",
            "PROVINCE": "Metro Manila",
            "LGU NAME": "Manila",
            "LGU TYPE": "City",
            SRE_SEF_COL: "5.0",  # disagrees with 9,000,000 PHP
        },
    ]

    root = _build_synthetic_workspace(
        tmp_path,
        sef_rows=sef_rows,
        crosswalk_rows=cw_rows,
        psgc_unit_rows=psgc_units,
        ari_rows=ari_rows,
        sre_rows=sre_rows,
    )
    res = run_sef_ingest(root)

    lgu_dim = res["lgu_dim"].set_index("psgc10")
    assert lgu_dim.loc["0102801000", "income_class"] == "2nd"
    assert lgu_dim.loc["0102801000", "income_class_source"] == "ari_fallback"
    assert lgu_dim.loc["1380600000", "lgu_type"] == "highly_urbanized_city"
    assert lgu_dim.loc["0402103000", "lgu_type"] == "component_city"
    assert res["crosswalk_stats"]["ari_fallback_count"] == 1

    sa = res["sef_annual"]
    assert len(sa) == 5  # 5 matched LGU-years; Maguindanao excluded
    assert res["crosswalk_stats"]["annual_counts"]["excluded"] == 1

    town_24 = sa[(sa["psgc10"] == "0102801000") & (sa["fiscal_year"] == 2024)].iloc[0]
    assert town_24["is_eligible_for_scoring"]
    assert town_24["other_categories_php"] == pytest.approx(50000.0)
    assert town_24["category_sum_diff_php"] == pytest.approx(0.0)

    town_23 = sa[(sa["psgc10"] == "0102801000") & (sa["fiscal_year"] == 2023)].iloc[0]
    assert town_23["missing_sheet_status"] == "missing_expenditures_sheet"
    assert pd.isna(town_23["expenditures_csv_row"])
    assert not town_23["is_eligible_for_scoring"]

    manila_24 = sa[(sa["psgc10"] == "1380600000") & (sa["fiscal_year"] == 2024)].iloc[0]
    assert manila_24["reporting_status"] == "positive_collections_zero_spending"
    assert not manila_24["is_eligible_for_scoring"]
    assert manila_24["collections_php"] == pytest.approx(9000000.0)  # never replaced by SRE

    bacoor_24 = sa[(sa["psgc10"] == "0402103000") & (sa["fiscal_year"] == 2024)].iloc[0]
    assert "category_total_mismatch" in bacoor_24["suppression_reasons"]
    assert not bacoor_24["is_eligible_for_scoring"]

    sre = res["sre_check"]
    town_sre = sre[(sre["psgc10"] == "0102801000") & (sre["fiscal_year"] == 2024)].iloc[0]
    assert town_sre["sre_unit_scale"] == pytest.approx(1_000_000.0)
    assert town_sre["sre_rpt_sef_php"] == pytest.approx(2_500_000.0)
    assert bool(town_sre["agrees_within_1pct_or_1k"]) is True

    manila_sre = sre[(sre["psgc10"] == "1380600000") & (sre["fiscal_year"] == 2024)].iloc[0]
    assert bool(manila_sre["agrees_within_1pct_or_1k"]) is False
    assert res["coverage"]["sre_validation"]["agreement_rate"] == pytest.approx(0.5)


def test_edge_cases_nonnumeric_unexpected_year_missing_income_and_psgc_overlap(
    tmp_path: Path,
) -> None:
    psgc_units = [
        ["", "0102801000", "Town A", "", "Mun", "", "", "4th"],
        ["", "0102802000", "Town B", "", "Mun", "", "", "5th"],
    ]
    cw_rows = [
        {
            "sef_province": "Ilocos Norte",
            "sef_lgu_name": "Town A",
            "sef_lgu_type": "Municipality",
            "first_year": "2024",
            "last_year": "2026",
            "n_years": "2",
            "psgc10": "0102801000",
            "psgc_name": "Town A",
            "psgc_level": "Mun",
            "city_class": "",
            "match_method": "auto_name",
            "note": "",
        },
        {
            "sef_province": "Ilocos Norte",
            "sef_lgu_name": "Town B",
            "sef_lgu_type": "Municipality",
            "first_year": "2024",
            "last_year": "2024",
            "n_years": "1",
            "psgc10": "0102802000",
            "psgc_name": "Town B",
            "psgc_level": "Mun",
            "city_class": "",
            "match_method": "auto_name",
            "note": "",
        },
    ]
    sef_rows = [
        # Nonnumeric collections & unexpected year 2026
        _make_sef_row(
            fy=2026, sheet="Income", province="Ilocos Norte", lgu_name="Town A",
            lgu_type="Municipality", collections="N/A"
        ),
        _make_sef_row(
            fy=2026, sheet="Expenditures", province="Ilocos Norte", lgu_name="Town A",
            lgu_type="Municipality", total_exp="100000.0",
            ga="100000.0", others="0.0", elem="0.0", sec="0.0"
        ),
        # Expenditures only (missing Income sheet)
        _make_sef_row(
            fy=2024, sheet="Expenditures", province="Ilocos Norte", lgu_name="Town B",
            lgu_type="Municipality", total_exp="100000.0",
            ga="100000.0", others="0.0", elem="0.0", sec="0.0"
        ),
    ]
    root = _build_synthetic_workspace(
        tmp_path, sef_rows=sef_rows, crosswalk_rows=cw_rows, psgc_unit_rows=psgc_units
    )
    res = run_sef_ingest(root)
    sa = res["sef_annual"]
    r_26 = sa[(sa["psgc10"] == "0102801000") & (sa["fiscal_year"] == 2026)].iloc[0]
    assert not r_26["is_eligible_for_scoring"]
    assert "nonnumeric_amount" in r_26["suppression_reasons"]
    assert "unexpected_fiscal_year" in r_26["suppression_reasons"]

    r_b = sa[(sa["psgc10"] == "0102802000") & (sa["fiscal_year"] == 2024)].iloc[0]
    assert r_b["missing_sheet_status"] == "missing_income_sheet"
    assert pd.isna(r_b["income_csv_row"])
    assert not r_b["is_eligible_for_scoring"]

    # Same-year PSGC overlap across two SEF names must fail loudly
    cw_overlap = cw_rows + [
        {
            "sef_province": "Ilocos Norte",
            "sef_lgu_name": "Town A Alt",
            "sef_lgu_type": "Municipality",
            "first_year": "2024",
            "last_year": "2024",
            "n_years": "1",
            "psgc10": "0102801000",
            "psgc_name": "Town A",
            "psgc_level": "Mun",
            "city_class": "",
            "match_method": "fix_table",
            "note": "",
        }
    ]
    sef_overlap = sef_rows + [
        _make_sef_row(
            fy=2026, sheet="Income", province="Ilocos Norte", lgu_name="Town A Alt",
            lgu_type="Municipality", collections="100000.0"
        )
    ]
    root_overlap = _build_synthetic_workspace(
        tmp_path / "overlap", sef_rows=sef_overlap, crosswalk_rows=cw_overlap, psgc_unit_rows=psgc_units
    )
    with pytest.raises(ValueError, match="Same-year PSGC overlap"):
        run_sef_ingest(root_overlap)


# ------------------------------------------------------------------ Real dataset integration test
def test_real_dataset_stages1_to_5() -> None:
    res = run_sef_ingest(REPO_ROOT)

    assert set(res.keys()) == {
        "profile",
        "key_audit",
        "crosswalk_stats",
        "lgu_dim",
        "sef_annual",
        "sre_check",
        "exceptions",
        "coverage",
    }

    profile = res["profile"]
    assert profile["pipeline_version"] == "1.0.0"
    assert profile["total_csv_rows"] == 57848
    assert profile["fiscal_year_min"] == 2009
    assert profile["fiscal_year_max"] == 2025
    assert profile["source_sheets"] == {"Expenditures": 28924, "Income": 28924}
    assert profile["source_units"] == {"PHP": 57848}
    assert profile["units_verified_nominal_php"] is True

    key_audit = res["key_audit"]
    assert key_audit["full_key_duplicate_count"] == 0
    assert key_audit["join_key_duplicate_count"] == 0
    assert key_audit["apparent_duplicates_without_lgu_type_count"] == 198
    assert key_audit["apparent_duplicates_by_sheet"] == {"Expenditures": 99, "Income": 99}
    assert key_audit["apparent_duplicates_distinct_types_verified"] is True
    assert key_audit["dropped_for_apparent_duplication"] == 0

    lgu_dim = res["lgu_dim"]
    assert len(lgu_dim) == 1716
    assert lgu_dim["psgc10"].is_unique
    assert lgu_dim["region_code"].nunique() == 18
    assert "Negros Island Region (NIR)" in set(lgu_dim["region_name"])
    assert set(lgu_dim["lgu_type"]) == {
        "municipality",
        "component_city",
        "highly_urbanized_city",
        "province_government",
    }
    assert set(lgu_dim["income_class"]).issubset({"1st", "2nd", "3rd", "4th", "5th", "6th"})

    sef_annual = res["sef_annual"]
    assert len(sef_annual) == 28911
    assert not sef_annual.duplicated(subset=["psgc10", "fiscal_year"]).any()
    assert res["crosswalk_stats"]["annual_counts"]["excluded"] == 13
    assert sef_annual["category_sum_diff_php"].abs().max() <= 1.0
    assert (sef_annual["missing_sheet_status"] == "both_present").all()

    # Zero collections & positive-collections-zero-spending rows must not be eligible
    zero_coll = sef_annual[sef_annual["collections_php"] <= 0]
    assert len(zero_coll) == 211
    assert not zero_coll["is_eligible_for_scoring"].any()

    pos_zero_exp = sef_annual[
        (sef_annual["collections_php"] > 0) & (sef_annual["total_spending_php"] == 0)
    ]
    assert len(pos_zero_exp) == 2856
    assert not pos_zero_exp["is_eligible_for_scoring"].any()

    # Negative Total Expenditures row must be suppressed
    neg_exp = sef_annual[sef_annual["total_spending_php"] < 0]
    assert len(neg_exp) == 1
    assert not neg_exp["is_eligible_for_scoring"].any()

    # Sum of parts equals category_sum_diff_php + total_spending_php (never adding Total twice)
    recomputed_sum = (
        sef_annual["general_admin_php"]
        + sef_annual["others_php"]
        + sef_annual["elementary_php"]
        + sef_annual["secondary_php"]
        + sef_annual["other_categories_php"]
    )
    assert (recomputed_sum - sef_annual["total_spending_php"] - sef_annual["category_sum_diff_php"]).abs().max() < 1e-6

    sre_val = res["coverage"]["sre_validation"]
    assert sre_val["matched_lgu_years"] == 28910
    assert sre_val["agreement_rate"] > 0.999
    assert len(res["exceptions"]) > 0
