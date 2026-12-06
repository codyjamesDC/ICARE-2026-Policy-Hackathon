"""Unit and integration tests for pipeline.need_and_context."""

from __future__ import annotations

import math
import sys
from pathlib import Path

import pandas as pd
import pytest

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from pipeline.need_and_context import (  # noqa: E402
    CITY_MUN_LGU_TYPES,
    compute_lgu_dim_coverage,
    run_need_and_context,
)


@pytest.fixture(scope="module")
def real_result() -> dict:
    """Run need_and_context once against the actual repository datasets."""
    return run_need_and_context(ROOT)


def test_return_contract(real_result: dict) -> None:
    expected_keys = {
        "lgu_poverty",
        "lgu_enrolment",
        "regional_context",
        "join_stats",
        "exceptions",
    }
    assert set(real_result.keys()) == expected_keys
    assert isinstance(real_result["lgu_poverty"], pd.DataFrame)
    assert isinstance(real_result["lgu_enrolment"], pd.DataFrame)
    assert isinstance(real_result["regional_context"], pd.DataFrame)
    assert isinstance(real_result["join_stats"], dict)
    assert isinstance(real_result["exceptions"], list)


def test_lgu_poverty_schema_and_coverage(real_result: dict) -> None:
    df = real_result["lgu_poverty"]
    stats = real_result["join_stats"]["lgu_poverty"]

    assert list(df.columns) == [
        "psgc10",
        "survey_year",
        "poverty_incidence_pct",
        "estimate_cv_pct",
        "poverty_cv_gt_20",
        "source_series",
    ]
    assert df["psgc10"].is_unique
    assert df["psgc10"].str.fullmatch(r"\d{10}").all()
    assert (df["survey_year"] == 2023).all()
    assert df["poverty_incidence_pct"].notna().all()
    assert df["estimate_cv_pct"].notna().all()
    assert ((df["estimate_cv_pct"] > 20.0) == df["poverty_cv_gt_20"]).all()

    assert stats["poverty_basis"] == "population_poverty_incidence_pct"
    assert stats["sae_2023"]["matched_valid"] == 1597
    assert stats["sae_2023"]["excluded_submun"] == 14
    assert stats["sae_2023"]["missing_estimate"] == 1
    assert stats["sae_2023"]["unmatched"] == 0
    assert stats["huc_2023"]["matched_valid"] == 35
    assert stats["huc_2023"]["excluded_provinces"] == 2
    assert stats["huc_2023"]["missing_estimate"] == 1
    assert stats["huc_2023"]["unmatched"] == 0
    assert len(df) == 1632

    by_code = df.set_index("psgc10")
    # Manila uses PSA HUC series, not SubMun districts
    assert "1380601000" not in by_code.index
    assert by_code.loc["1380600000", "source_series"] == "PSA_HUC_2023"
    assert by_code.loc["1380600000", "poverty_incidence_pct"] == pytest.approx(2.0)
    assert bool(by_code.loc["1380600000", "poverty_cv_gt_20"]) is True

    # Pateros, Lapu-Lapu, General Santos, Isabela City, Cotabato City present
    for code in ("1381701000", "0731100000", "1230800000", "0990101000", "1908703000"):
        assert code in by_code.index
        assert by_code.loc[code, "source_series"] == "PSA_HUC_2023"

    # Province rows (including Maguindanao del Norte/Sur) never appear in lgu_poverty
    assert "1908700000" not in by_code.index
    assert "1908800000" not in by_code.index

    # Missing estimates (Kalayaan, San Juan) excluded and logged in exceptions
    assert "1705321000" not in by_code.index
    assert "1381400000" not in by_code.index
    missing_codes = {
        e["psgc10"]
        for e in real_result["exceptions"]
        if e["rule"] == "missing_or_unreliable_need_context"
    }
    assert {"1705321000", "1381400000"}.issubset(missing_codes)


def test_lgu_enrolment_schema_and_fixes(real_result: dict) -> None:
    df = real_result["lgu_enrolment"]
    stats = real_result["join_stats"]["lgu_enrolment"]

    assert list(df.columns) == [
        "psgc10",
        "school_year",
        "public_learners",
        "public_schools",
        "learners_per_school",
        "match_method",
    ]
    assert df["psgc10"].is_unique
    assert (df["school_year"] == "2024-25").all()
    assert (df["public_schools"] > 0).all()
    assert (df["public_learners"] >= 0).all()

    assert stats["sector_counts"]["Public"] == 47972
    assert stats["public_learners_total"] == 22543711
    assert stats["matched_lgus"] == 1634
    assert stats["unmatched_places"] == 0
    assert stats["matched_learner_share"] > 0.998

    by_code = df.set_index("psgc10")
    # Manila rolled up from 13 districts
    assert by_code.loc["1380600000", "match_method"] == "manila_district_rollup"
    assert by_code.loc["1380600000", "public_learners"] > 200_000

    # Maguindanao split resolved into both Maguindanao del Norte and del Sur
    assert df["psgc10"].str.startswith("19087").sum() == 13  # 12 muns + Cotabato City
    assert df["psgc10"].str.startswith("19088").sum() == 24  # 24 muns incl. Datu Montawal
    assert "1908815000" in by_code.index

    # Reviewed fix-table LGUs
    for code in (
        "0203106000",  # Cabagan (DepEd: CABANGAN)
        "0205003000",  # Bagabag (DepEd: BAGBAG)
        "0301403000",  # City of Baliwag (DepEd: BALIUAG)
        "0803710000",  # Burauen (DepEd: BARAUEN)
        "1001310000",  # Lantapan (DepEd: ANTAPAN)
        "1102324000",  # Sawata (DepEd: SAN ISIDRO)
    ):
        assert code in by_code.index

    # BARMM SGA schools must NOT pollute Region XII Pikit (1204712000)
    assert by_code.loc["1204712000", "public_schools"] == 33
    assert by_code.loc["1204712000", "public_learners"] == 19353


def test_regional_context_18_regions_and_nir_rule(real_result: dict) -> None:
    reg = real_result["regional_context"]
    stats = real_result["join_stats"]["regional_context"]

    assert len(reg) == 18
    assert reg["region_code"].is_unique
    assert "PHL" not in set(reg["region_short"])
    assert "18" in set(reg["region_code"])  # NIR
    assert "19" in set(reg["region_code"])  # BARMM
    assert stats["literacy_phl_excluded"] == 1
    assert stats["poverty_phl_excluded"] == 1

    by_reg = reg.set_index("region_code")
    # MIMAROPA mapped from Region IV-B in FLEMMS 2024
    assert by_reg.loc["17", "region_short"] == "MIMAROPA"
    assert by_reg.loc["17", "functional_literacy_pct"] == pytest.approx(70.7)

    # NIR regional poverty and literacy
    assert by_reg.loc["18", "region_short"] == "NIR"
    assert by_reg.loc["18", "poverty_pct"] == pytest.approx(29.0)
    assert by_reg.loc["18", "functional_literacy_pct"] == pytest.approx(65.7)
    assert math.isnan(by_reg.loc["18", "deped_osec_gaa_php"])

    # VI + VII + NIR combined GAA per learner rule
    for code in ("06", "07", "18"):
        assert by_reg.loc[code, "nir_status"] == "combined_vi_vii_nir"
    expected_combined = (
        by_reg.loc["06", "deped_osec_gaa_php"] + by_reg.loc["07", "deped_osec_gaa_php"]
    ) / (
        by_reg.loc["06", "public_learners"]
        + by_reg.loc["07", "public_learners"]
        + by_reg.loc["18", "public_learners"]
    )
    for code in ("06", "07", "18"):
        assert by_reg.loc[code, "gaa_per_learner_php"] == pytest.approx(expected_combined)

    # BARMM not separately appropriated
    assert by_reg.loc["19", "nir_status"] == "not_separately_appropriated"
    assert math.isnan(by_reg.loc["19", "deped_osec_gaa_php"])
    assert math.isnan(by_reg.loc["19", "gaa_per_learner_php"])

    # NCR Central Office separated (148.778B removed, leaving 50.559B)
    assert stats["central_office_gaa_php_separated"] == pytest.approx(148_777_641_000.0)
    assert by_reg.loc["13", "deped_osec_gaa_php"] == pytest.approx(50_559_084_000.0)


def test_lgu_dim_coverage_excludes_provinces(real_result: dict) -> None:
    lgu_dim = pd.DataFrame(
        [
            {"psgc10": "1380600000", "lgu_type": "highly_urbanized_city"},
            {"psgc10": "0102801000", "lgu_type": "municipality"},
            {"psgc10": "0102800000", "lgu_type": "province_government"},
            {"psgc10": "1705321000", "lgu_type": "municipality"},  # Kalayaan (no poverty)
        ]
    )
    assert set(CITY_MUN_LGU_TYPES) == {
        "municipality",
        "component_city",
        "highly_urbanized_city",
    }
    cov = compute_lgu_dim_coverage(
        lgu_dim, real_result["lgu_poverty"], real_result["lgu_enrolment"]
    )
    assert cov["city_mun_total"] == 3
    assert cov["city_mun_with_poverty"] == 2
    assert cov["city_mun_missing_poverty"] == ["1705321000"]
    assert cov["city_mun_with_enrolment"] == 3
    assert cov["city_mun_with_both"] == 2
    assert cov["province_governments_count"] == 1
    assert cov["province_leakage_in_poverty"] == []
    assert cov["province_leakage_in_enrolment"] == []


def test_prd_wording_rules_in_exceptions(real_result: dict) -> None:
    forbidden = ("utilization", "idle", "unspent budget", "corrupt", "misuse")
    for exc in real_result["exceptions"]:
        text = f"{exc['rule']} {exc['reason']}".lower()
        for word in forbidden:
            assert word not in text
