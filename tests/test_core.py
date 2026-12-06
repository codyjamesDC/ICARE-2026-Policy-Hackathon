"""Comprehensive unit tests for sefwatch.core (PRD v1.1)."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import numpy as np
import pandas as pd
import pytest

from sefwatch.core import (
    DEFAULT_WEIGHTS,
    ACTION_GROUPS,
    MANDATORY_DISCLAIMER,
    assign_action_typology,
    assign_peer_groups,
    compute_annual_metrics,
    compute_modified_z_scores,
    compute_need_gap,
    compute_regional_aggregates,
    compute_risk_and_sensitivity,
    compute_sef_per_learner,
    compute_window_metrics,
    load_rules,
)


def _make_peer_cohort(
    prefix: str,
    lgu_type: str,
    income_class: str,
    region_code: str,
    n: int,
    start_idx: int = 1,
) -> pd.DataFrame:
    return pd.DataFrame(
        {
            "psgc10": [f"{prefix}{i:04d}" for i in range(start_idx, start_idx + n)],
            "lgu_type": [lgu_type] * n,
            "income_class": [income_class] * n,
            "region_code": [region_code] * n,
        }
    )


def test_load_rules_reads_config() -> None:
    rules_path = Path(__file__).resolve().parent.parent / "config" / "rules.v1.json"
    rules = load_rules(rules_path)
    assert rules["version"] == "1.0.0"
    assert rules["mandatory_label"] == MANDATORY_DISCLAIMER


def test_hand_checked_three_sample_lgus_annual_and_window() -> None:
    """Hand-checked metrics for 3 LGUs: normal municipality, HUC, zero-collections LGU."""
    rows = []
    # LGU 1: Normal municipality (1000000001), 7 valid years 2019-2025.
    # Collections = 1000 each year.
    # Spendings = [400, 500, 500, 800, 1800, 700, 500] -> sum = 5200, coll = 7000
    # Ratios = [0.4, 0.5, 0.5, 0.8, 1.8 (cap 1.5), 0.7, 0.5]
    # Low years (<0.60): 2019, 2020, 2021, 2025 -> 4 low years (chronic!)
    # Gaps: [600, 500, 500, 200, 0, 300, 500] -> sum = 2600
    # GA+Others: 50% of spending in every year -> untraceable_share_pooled = 0.50
    muni_spends = [400.0, 500.0, 500.0, 800.0, 1800.0, 700.0, 500.0]
    for yr, sp in zip(range(2019, 2026), muni_spends):
        rows.append(
            {
                "psgc10": "1000000001",
                "fiscal_year": yr,
                "collections_php": 1000.0,
                "total_spending_php": sp,
                "general_admin_php": 0.4 * sp,
                "others_php": 0.1 * sp,
                "elementary_php": 0.3 * sp,
                "secondary_php": 0.2 * sp,
            }
        )

    # LGU 2: HUC (2000000001), 6 valid years (2019-2024) + 2025 missing sheet.
    # Collections = 2000 each year; Spending = 1600 each year (ratio = 0.80, not low)
    # GA+Others = 1600 (100% untraceable), Elem+Sec = 0
    for yr in range(2019, 2026):
        rows.append(
            {
                "psgc10": "2000000001",
                "fiscal_year": yr,
                "collections_php": 2000.0,
                "total_spending_php": 1600.0,
                "general_admin_php": 1200.0,
                "others_php": 400.0,
                "elementary_php": 0.0,
                "secondary_php": 0.0,
                "missing_sheet": yr == 2025,
            }
        )

    # LGU 3: Zero-collections LGU (3000000001): 5 valid years (2019-2023) + 2 years zero collections (2024-2025).
    # Valid years: coll = 500, spend = 450 (ratio = 0.90), GA+Others = 90 (20%)
    for yr in range(2019, 2026):
        coll = 0.0 if yr >= 2024 else 500.0
        rows.append(
            {
                "psgc10": "3000000001",
                "fiscal_year": yr,
                "collections_php": coll,
                "total_spending_php": 450.0,
                "general_admin_php": 90.0,
                "others_php": 0.0,
                "elementary_php": 360.0,
                "secondary_php": 0.0,
            }
        )

    annual_df = compute_annual_metrics(pd.DataFrame(rows), threshold_t=0.60, ratio_cap=1.5)

    # Check annual metrics for LGU 1 year 2023 (ratio 1.8 capped to 1.5, gap 0)
    r_muni_2023 = annual_df[
        (annual_df["psgc10"] == "1000000001") & (annual_df["fiscal_year"] == 2023)
    ].iloc[0]
    assert r_muni_2023["is_valid_year"]
    assert r_muni_2023["ratio"] == pytest.approx(1.8)
    assert r_muni_2023["ratio_capped"] == pytest.approx(1.5)
    assert r_muni_2023["gap_php"] == pytest.approx(0.0)
    assert not r_muni_2023["low_year"]
    assert r_muni_2023["untraceable_share"] == pytest.approx(0.5)
    assert r_muni_2023["school_share"] == pytest.approx(0.5)

    # Check zero-collections rows for LGU 3
    r_zero_2024 = annual_df[
        (annual_df["psgc10"] == "3000000001") & (annual_df["fiscal_year"] == 2024)
    ].iloc[0]
    assert not r_zero_2024["is_valid_year"]
    assert np.isnan(r_zero_2024["ratio"])
    assert np.isnan(r_zero_2024["gap_php"])
    assert not r_zero_2024["low_year"]
    assert r_zero_2024["suppression_reason"] == "invalid_or_zero_collections"

    # Window metrics
    win_df = compute_window_metrics(annual_df)
    w1 = win_df[win_df["psgc10"] == "1000000001"].iloc[0]
    w2 = win_df[win_df["psgc10"] == "2000000001"].iloc[0]
    w3 = win_df[win_df["psgc10"] == "3000000001"].iloc[0]

    # Hand-checked LGU 1
    expected_ratios_capped = np.array([0.4, 0.5, 0.5, 0.8, 1.5, 0.7, 0.5])
    assert w1["years_valid"] == 7
    assert w1["coverage_label"] == "7 of 7"
    assert w1["coverage_eligible"]
    assert w1["pooled_ratio"] == pytest.approx(5200.0 / 7000.0)
    assert w1["pooled_ratio_capped"] == pytest.approx(5200.0 / 7000.0)
    assert w1["low_years"] == 4
    assert w1["chronic"]
    assert w1["gap_php_total"] == pytest.approx(2600.0)
    assert w1["volatility"] == pytest.approx(float(np.std(expected_ratios_capped, ddof=1)))
    assert w1["untraceable_share_pooled"] == pytest.approx(0.5)
    # 2022-2024 spendings: 800, 1800, 700 -> mean = 1100.0
    assert w1["avg_annual_spending_2022_2024_php"] == pytest.approx(1100.0)

    # Hand-checked LGU 2 (HUC)
    assert w2["years_valid"] == 6
    assert w2["coverage_label"] == "6 of 7"
    assert w2["coverage_eligible"]
    assert w2["pooled_ratio"] == pytest.approx(0.8)
    assert w2["low_years"] == 0
    assert not w2["chronic"]
    assert w2["gap_php_total"] == pytest.approx(6 * 400.0)
    assert w2["volatility"] == pytest.approx(0.0)
    assert w2["untraceable_share_pooled"] == pytest.approx(1.0)
    assert w2["avg_annual_spending_2022_2024_php"] == pytest.approx(1600.0)

    # Hand-checked LGU 3 (zero-collections in 2024-2025)
    assert w3["years_valid"] == 5
    assert w3["coverage_label"] == "5 of 7"
    assert w3["coverage_eligible"]
    assert w3["pooled_ratio"] == pytest.approx(0.9)
    assert w3["low_years"] == 0
    assert not w3["chronic"]
    assert w3["gap_php_total"] == pytest.approx(5 * 50.0)
    assert w3["volatility"] == pytest.approx(0.0)
    assert w3["untraceable_share_pooled"] == pytest.approx(0.2)
    # 2022-2024 valid years: only 2022 and 2023 (2 valid years >= 2) -> mean = 450.0
    assert w3["sef_spending_years_2022_2024"] == 2
    assert w3["avg_annual_spending_2022_2024_php"] == pytest.approx(450.0)


def test_positive_collections_zero_spending_triggers_verification_and_excludes_year() -> None:
    """Positive collections with zero spending sets is_valid_year=False and excludes year."""
    rows = []
    for yr in range(2019, 2026):
        rows.append(
            {
                "psgc10": "4000000001",
                "fiscal_year": yr,
                "collections_php": 1000.0,
                "total_spending_php": 0.0 if yr in (2023, 2024) else 800.0,
                "general_admin_php": 0.0 if yr in (2023, 2024) else 200.0,
                "others_php": 0.0,
                "elementary_php": 0.0 if yr in (2023, 2024) else 600.0,
                "secondary_php": 0.0,
            }
        )
    ann = compute_annual_metrics(pd.DataFrame(rows))
    verif_rows = ann[ann["fiscal_year"].isin([2023, 2024])]
    assert (~verif_rows["is_valid_year"]).all()
    assert verif_rows["is_zero_spending_verification"].all()
    assert (verif_rows["verification_flag"] == "positive_collections_zero_spending").all()
    assert (
        verif_rows["suppression_reason"]
        == "positive_collections_zero_spending_pending_verification"
    ).all()
    assert verif_rows["ratio"].isna().all()
    assert verif_rows["gap_php"].isna().all()
    assert (~verif_rows["low_year"]).all()

    win = compute_window_metrics(ann)
    row = win.iloc[0]
    assert row["years_valid"] == 5
    assert row["low_years"] == 0
    assert row["has_zero_spending_verification"]
    assert row["zero_spending_verification_years"] == "2023,2024"
    # In 2022-2024 only 2022 is valid (< 2 valid years) -> avg spending is NaN!
    assert row["sef_spending_years_2022_2024"] == 1
    assert np.isnan(row["avg_annual_spending_2022_2024_php"])

    spl = compute_sef_per_learner(
        ann, pd.DataFrame({"psgc10": ["4000000001"], "public_learners": [1000]})
    )
    assert np.isnan(spl.iloc[0]["sef_per_learner"])


def test_category_mismatch_and_invalid_numeric_are_invalid_years() -> None:
    df = pd.DataFrame(
        [
            {
                "psgc10": "5000000001",
                "fiscal_year": 2020,
                "collections_php": 1000.0,
                "total_spending_php": 500.0,
                "category_mismatch": True,
            },
            {
                "psgc10": "5000000001",
                "fiscal_year": 2021,
                "collections_php": "bad_num",
                "total_spending_php": 500.0,
                "category_mismatch": False,
            },
            {
                "psgc10": "5000000001",
                "fiscal_year": 2022,
                "collections_php": 1000.0,
                "total_spending_php": -50.0,
                "category_mismatch": False,
            },
        ]
    )
    out = compute_annual_metrics(df)
    assert (~out["is_valid_year"]).all()
    assert list(out["suppression_reason"]) == [
        "category_total_mismatch",
        "invalid_or_missing_numeric",
        "negative_spending",
    ]


def test_less_than_five_valid_years_suppresses_chronic_and_assigns_insufficient_data() -> None:
    """PRD v1.1 coverage rule: < 5 valid years suppresses chronic and sets Insufficient data."""
    peers = _make_peer_cohort("600000", "municipality", "1st", "01", 16)
    rows = []
    # LGU 6000000001 has only 4 valid years, ALL with ratio 0.30 (< 0.60)
    for yr in range(2019, 2023):
        rows.append(
            {
                "psgc10": peers.iloc[0]["psgc10"],
                "fiscal_year": yr,
                "collections_php": 1000.0,
                "total_spending_php": 300.0,
                "general_admin_php": 150.0,
                "others_php": 0.0,
                "elementary_php": 150.0,
                "secondary_php": 0.0,
            }
        )
    # Remaining 15 peers have 7 valid years
    for i in range(1, 16):
        psgc = peers.iloc[i]["psgc10"]
        for yr in range(2019, 2026):
            rows.append(
                {
                    "psgc10": psgc,
                    "fiscal_year": yr,
                    "collections_php": 1000.0,
                    "total_spending_php": 700.0 + i * 10.0,
                    "general_admin_php": 300.0,
                    "others_php": 0.0,
                    "elementary_php": 400.0,
                    "secondary_php": 0.0,
                }
            )

    peers = assign_peer_groups(peers)
    ann = compute_annual_metrics(pd.DataFrame(rows))
    win = compute_window_metrics(ann).merge(peers, on="psgc10", how="left")

    pov = pd.DataFrame(
        {"psgc10": peers["psgc10"], "poverty_incidence_pct": np.linspace(10, 40, 16)}
    )
    enrol = pd.DataFrame(
        {
            "psgc10": peers["psgc10"],
            "public_learners": [1000 + i * 50 for i in range(16)],
            "public_schools": [10] * 16,
        }
    )
    need = compute_need_gap(win, pov, enrol)
    risk_df, _ = compute_risk_and_sensitivity(win, need)
    typ_df = assign_action_typology(risk_df)

    low_cov = typ_df[typ_df["psgc10"] == peers.iloc[0]["psgc10"]].iloc[0]
    assert low_cov["years_valid"] == 4
    assert low_cov["coverage_label"] == "4 of 7"
    assert not low_cov["coverage_eligible"]
    assert low_cov["low_years"] == 4
    assert not low_cov["chronic"]
    assert np.isnan(low_cov["S"])
    assert np.isnan(low_cov["risk"])
    assert low_cov["action_group"] == "Insufficient data"
    assert "data_verification" in low_cov["fired_action_ids"]


def test_missing_components_never_imputed_and_contributions_sum_to_risk() -> None:
    """Missing N (for province_government and missing SAE) or missing T/V never imputed."""
    muni = _make_peer_cohort("710000", "municipality", "1st", "01", 15)
    prov = _make_peer_cohort("720000", "province_government", "1st", "01", 15)
    lgu_df = assign_peer_groups(pd.concat([muni, prov], ignore_index=True))

    rows = []
    for idx, r in lgu_df.iterrows():
        psgc = r["psgc10"]
        is_missing_trace = idx == 0  # First municipality omits category breakdown -> T is NaN
        for yr in range(2019, 2026):
            rows.append(
                {
                    "psgc10": psgc,
                    "fiscal_year": yr,
                    "collections_php": 1000.0,
                    "total_spending_php": 500.0 + (idx % 15) * 30.0 + (yr - 2022) * 20.0,
                    "general_admin_php": np.nan if is_missing_trace else 200.0 + (idx % 15) * 10.0,
                    "others_php": np.nan if is_missing_trace else 50.0,
                    "elementary_php": np.nan if is_missing_trace else 200.0,
                    "secondary_php": np.nan if is_missing_trace else 0.0,
                }
            )
    ann = compute_annual_metrics(pd.DataFrame(rows))
    win = compute_window_metrics(ann).merge(lgu_df, on="psgc10", how="left")

    # Give poverty/enrolment to ALL (even province) to verify province still gets N=NaN!
    pov = pd.DataFrame(
        {"psgc10": lgu_df["psgc10"], "poverty_incidence_pct": np.linspace(5, 35, 30)}
    )
    enrol = pd.DataFrame(
        {
            "psgc10": lgu_df["psgc10"],
            "public_learners": [1000] * 30,
            "public_schools": [10 + (i % 5) for i in range(30)],
        }
    )
    need = compute_need_gap(win, pov, enrol)

    # Province governments MUST have need_gap = NaN
    prov_need = need[need["lgu_type"] == "province_government"]
    assert prov_need["need_gap"].isna().all()
    assert prov_need["poverty_pct"].isna().all()

    risk_df, _ = compute_risk_and_sensitivity(win, need)

    # Check municipality with missing T
    m_missing_t = risk_df[risk_df["psgc10"] == muni.iloc[0]["psgc10"]].iloc[0]
    assert np.isnan(m_missing_t["T"])
    assert np.isnan(m_missing_t["contrib_T"])
    assert "T" in m_missing_t["missing_components"]
    assert m_missing_t["available_weight_sum"] == pytest.approx(1 - DEFAULT_WEIGHTS["traceability"])
    contrib_sum = (
        m_missing_t["contrib_S"] + m_missing_t["contrib_N"] + m_missing_t["contrib_V"]
    )
    assert contrib_sum == pytest.approx(m_missing_t["risk"], abs=1e-12)

    # Check province governments: N is NaN, contrib_N is NaN, contrib_S+contrib_T+contrib_V == risk
    prov_risk = risk_df[risk_df["lgu_type"] == "province_government"]
    assert prov_risk["N"].isna().all()
    assert prov_risk["contrib_N"].isna().all()
    assert np.allclose(prov_risk["available_weight_sum"], 1 - DEFAULT_WEIGHTS["need"])
    sums = prov_risk[["contrib_S", "contrib_T", "contrib_V"]].sum(axis=1)
    assert np.allclose(sums, prov_risk["risk"], atol=1e-12)


def test_peer_group_small_cohort_merge_determinism() -> None:
    """Verify small_cohort_policy, tie-breaking, missing income class, and <15 total suppression."""
    # Case 1: Tie-breaking within component_city:
    # 1st=20, 2nd=5, 3rd=20, 4th=5, 5th=16
    # Smallest <15: 2nd (5) vs 4th (5) -> 2nd (lower class).
    # Adjacent to 2nd: 1st (20) vs 3rd (20) -> 1st (lower class). Merge 1st+2nd (25).
    # Next smallest <15: 4th (5). Adjacent: 3rd (20) vs 5th (16) -> 3rd (more units). Merge 3rd+4th (25).
    parts = [
        _make_peer_cohort("800100", "component_city", "1st", "01", 20),
        _make_peer_cohort("800200", "component_city", "2nd*", "01", 5),
        _make_peer_cohort("800300", "component_city", "3rd", "01", 20),
        _make_peer_cohort("800400", "component_city", "4th", "01", 5),
        _make_peer_cohort("800500", "component_city", "5th", "01", 16),
        # Whole LGU type < 15 (HUC with 10 units)
        _make_peer_cohort("800600", "highly_urbanized_city", "1st", "01", 10),
        # Missing income class unit inside municipality
        _make_peer_cohort("800700", "municipality", "1st", "01", 15),
        pd.DataFrame(
            {
                "psgc10": ["8008000001"],
                "lgu_type": ["municipality"],
                "income_class": ["-"],
                "region_code": ["01"],
            }
        ),
    ]
    lgu_df = pd.concat(parts, ignore_index=True)

    pg_a = assign_peer_groups(lgu_df, min_cohort_size=15)
    # Shuffle input and confirm identical mapping per psgc10
    pg_b = assign_peer_groups(
        lgu_df.sample(frac=1.0, random_state=42).reset_index(drop=True),
        min_cohort_size=15,
    )
    map_a = pg_a.set_index("psgc10")["peer_group"].to_dict()
    map_b = pg_b.set_index("psgc10")["peer_group"].to_dict()
    assert map_a == map_b

    cc_2nd = pg_a[pg_a["psgc10"] == "8002000001"].iloc[0]
    assert cc_2nd["peer_group"] == "component_city__1st_2nd"
    assert cc_2nd["peer_group_size"] == 25
    assert cc_2nd["income_classes_merged"] == "1st+2nd"
    assert cc_2nd["peer_eligible"]

    cc_4th = pg_a[pg_a["psgc10"] == "8004000001"].iloc[0]
    assert cc_4th["peer_group"] == "component_city__3rd_4th"
    assert cc_4th["peer_group_size"] == 25
    assert cc_4th["income_classes_merged"] == "3rd+4th"
    assert cc_4th["peer_eligible"]

    huc = pg_a[pg_a["psgc10"] == "8006000001"].iloc[0]
    assert not huc["peer_eligible"]
    assert huc["peer_suppression_reason"] == "peer_group_below_minimum"

    miss = pg_a[pg_a["psgc10"] == "8008000001"].iloc[0]
    assert not miss["peer_eligible"]
    assert miss["peer_suppression_reason"] == "missing_income_class"
    assert pd.isna(miss["peer_group"])


def test_modified_z_score_flags_outlier_and_suppresses_zero_mad() -> None:
    """Modified z-score flags |M| > 3.5 and suppresses when MAD == 0."""
    peers = assign_peer_groups(_make_peer_cohort("810000", "municipality", "1st", "01", 15))
    rows = []
    # FY 2020: 14 LGUs around 0.70..0.83 (median=0.77, MAD=0.04), 1 outlier at 2.50 -> |M| >> 3.5
    for i, psgc in enumerate(peers["psgc10"]):
        rows.append(
            {
                "psgc10": psgc,
                "fiscal_year": 2020,
                "collections_php": 1000.0,
                "total_spending_php": 2500.0 if i == 0 else 700.0 + i * 10.0,
            }
        )
        # FY 2021: all 15 LGUs have exact same ratio 0.80 -> MAD == 0 -> suppressed!
        rows.append(
            {
                "psgc10": psgc,
                "fiscal_year": 2021,
                "collections_php": 1000.0,
                "total_spending_php": 800.0,
            }
        )
    ann = compute_annual_metrics(pd.DataFrame(rows))
    ann_z, summary = compute_modified_z_scores(ann, peer_df=peers)

    outlier_2020 = ann_z[
        (ann_z["psgc10"] == peers.iloc[0]["psgc10"]) & (ann_z["fiscal_year"] == 2020)
    ].iloc[0]
    assert outlier_2020["is_unusual_year"]
    assert abs(outlier_2020["modified_z"]) > 3.5

    zero_mad_2021 = ann_z[ann_z["fiscal_year"] == 2021]
    assert zero_mad_2021["modified_z"].isna().all()
    assert (~zero_mad_2021["is_unusual_year"]).all()
    assert (zero_mad_2021["z_suppression_reason"] == "zero_median_absolute_deviation").all()

    s0 = summary[summary["psgc10"] == peers.iloc[0]["psgc10"]].iloc[0]
    assert s0["has_unusual_year"]
    assert s0["unusual_years"] == "2020"


def test_sensitivity_and_robust_flags() -> None:
    """Verify all 5 sensitivity settings, Spearman stability, CV>20 exclusion, and robust_flag."""
    peers = assign_peer_groups(_make_peer_cohort("820000", "municipality", "2nd", "01", 15))
    rows = []
    for i, psgc in enumerate(peers["psgc10"]):
        # LGU 0 is worst on EVERY dimension -> must be robust_flag=True
        for yr in range(2019, 2026):
            spend = (200.0 if i == 0 else 500.0 + i * 40.0) + (yr - 2022) * (
                40.0 if i == 0 else 5.0
            )
            ga = spend * (0.98 if i == 0 else max(0.05, 0.80 - i * 0.05))
            rows.append(
                {
                    "psgc10": psgc,
                    "fiscal_year": yr,
                    "collections_php": 1000.0,
                    "total_spending_php": spend,
                    "general_admin_php": ga,
                    "others_php": 0.0,
                    "elementary_php": spend - ga,
                    "secondary_php": 0.0,
                }
            )
    ann = compute_annual_metrics(pd.DataFrame(rows))
    win = compute_window_metrics(ann, peer_df=peers).merge(peers, on="psgc10", how="left")
    pov = pd.DataFrame(
        {
            "psgc10": peers["psgc10"],
            "poverty_incidence_pct": [50.0 - i * 2.5 for i in range(15)],
            "estimate_cv_pct": [10.0 if i != 1 else 25.0 for i in range(15)],
        }
    )
    enrol = pd.DataFrame(
        {
            "psgc10": peers["psgc10"],
            "public_learners": [2000 - i * 50 for i in range(15)],
            "public_schools": [10] * 15,
        }
    )
    need = compute_need_gap(win, pov, enrol)
    risk_df, spearman = compute_risk_and_sensitivity(win, need, robust_top_fraction=0.10)

    expected_keys = {
        "equal",
        "spending_heavy",
        "traceability_heavy",
        "cv_gt_20_excluded",
        "poverty_only",
    }
    assert set(spearman.keys()) == expected_keys
    for k, v in spearman.items():
        assert -1.0 <= v <= 1.0, f"Unexpected spearman value for {k}: {v}"

    top_lgu = risk_df[risk_df["psgc10"] == peers.iloc[0]["psgc10"]].iloc[0]
    assert top_lgu["robust_flag"]
    assert top_lgu["risk_rank"] == 1.0


def test_action_typology_mutual_exclusivity_precedence_and_wording() -> None:
    """Every LGU gets exactly one action_group following PRD §6.5 order 1..6."""
    df = pd.DataFrame(
        [
            # 1. Priority review: chronic + need_gap >= 0.50 (even with 100% untraceable!)
            {
                "psgc10": "9000000001",
                "years_valid": 7,
                "coverage_eligible": True,
                "chronic": True,
                "need_gap": 0.65,
                "untraceable_share_pooled": 1.0,
                "has_zero_spending_verification": False,
                "S": 0.95,
                "T": 1.0,
                "N": 0.90,
                "V": 0.40,
                "risk": 0.895,
                "gap_php_total": 5000.0,
                "total_spending_window_php": 2000.0,
                "total_collections_window_php": 7000.0,
                "crowding_alert": True,
                "robust_flag": True,
                "has_unusual_year": True,
            },
            # 2. Technical assistance: chronic + need_gap NaN (e.g. province_government)
            {
                "psgc10": "9000000002",
                "years_valid": 6,
                "coverage_eligible": True,
                "chronic": True,
                "need_gap": np.nan,
                "untraceable_share_pooled": 0.40,
                "has_zero_spending_verification": False,
                "S": 0.80,
                "T": 0.30,
                "N": np.nan,
                "V": 0.20,
                "risk": 0.5375,
                "gap_php_total": 3000.0,
                "total_spending_window_php": 3000.0,
                "total_collections_window_php": 6000.0,
                "crowding_alert": False,
                "robust_flag": False,
                "has_unusual_year": False,
            },
            # 3. National support candidate: need_gap >= 0.50, not chronic
            {
                "psgc10": "9000000003",
                "years_valid": 7,
                "coverage_eligible": True,
                "chronic": False,
                "need_gap": 0.55,
                "untraceable_share_pooled": 0.95,
                "has_zero_spending_verification": False,
                "S": 0.20,
                "T": 0.92,
                "N": 0.85,
                "V": 0.10,
                "risk": 0.536,
                "gap_php_total": 200.0,
                "total_spending_window_php": 6800.0,
                "total_collections_window_php": 7000.0,
                "crowding_alert": False,
                "robust_flag": False,
                "has_unusual_year": False,
            },
            # 4. Reporting fix: not in 1-3, coverage_eligible, untraceable == 1.0
            {
                "psgc10": "9000000004",
                "years_valid": 7,
                "coverage_eligible": True,
                "chronic": False,
                "need_gap": 0.10,
                "untraceable_share_pooled": 1.0,
                "has_zero_spending_verification": False,
                "S": 0.10,
                "T": 1.0,
                "N": 0.50,
                "V": 0.10,
                "risk": 0.45,
                "gap_php_total": 100.0,
                "total_spending_window_php": 9000.0,
                "total_collections_window_php": 9100.0,
                "crowding_alert": False,
                "robust_flag": False,
                "has_unusual_year": False,
            },
            # 5. Insufficient data: years_valid < 5 (even if need_gap >= 0.50!)
            {
                "psgc10": "9000000005",
                "years_valid": 4,
                "coverage_eligible": False,
                "chronic": False,
                "need_gap": 0.80,
                "untraceable_share_pooled": 1.0,
                "has_zero_spending_verification": False,
                "S": np.nan,
                "T": np.nan,
                "N": np.nan,
                "V": np.nan,
                "risk": np.nan,
                "gap_php_total": 500.0,
                "total_spending_window_php": 1000.0,
                "total_collections_window_php": 1500.0,
                "crowding_alert": False,
                "robust_flag": False,
                "has_unusual_year": False,
            },
            # 5b. Option B: coverage_eligible=True with a zero-spending year keeps its group (No major flag) + verify tag
            {
                "psgc10": "9000000006",
                "years_valid": 5,
                "coverage_eligible": True,
                "chronic": False,
                "need_gap": 0.10,
                "untraceable_share_pooled": 0.30,
                "has_zero_spending_verification": True,
                "S": 0.20,
                "T": 0.20,
                "N": 0.20,
                "V": 0.20,
                "risk": 0.20,
                "gap_php_total": 100.0,
                "total_spending_window_php": 4900.0,
                "total_collections_window_php": 5000.0,
                "crowding_alert": False,
                "robust_flag": False,
                "has_unusual_year": False,
            },
            # 6. No major flag
            {
                "psgc10": "9000000007",
                "years_valid": 7,
                "coverage_eligible": True,
                "chronic": False,
                "need_gap": -0.20,
                "untraceable_share_pooled": 0.25,
                "has_zero_spending_verification": False,
                "S": 0.10,
                "T": 0.10,
                "N": 0.10,
                "V": 0.10,
                "risk": 0.10,
                "gap_php_total": 0.0,
                "total_spending_window_php": 7500.0,
                "total_collections_window_php": 7000.0,
                "crowding_alert": False,
                "robust_flag": False,
                "has_unusual_year": False,
            },
        ]
    )
    out = assign_action_typology(df)
    by_id = out.set_index("psgc10")

    assert by_id.loc["9000000001", "action_group"] == "Priority review"
    assert by_id.loc["9000000002", "action_group"] == "Technical assistance"
    assert by_id.loc["9000000003", "action_group"] == "National support candidate"
    assert by_id.loc["9000000004", "action_group"] == "Reporting fix"
    assert by_id.loc["9000000005", "action_group"] == "Insufficient data"
    assert by_id.loc["9000000006", "action_group"] == "No major flag"
    assert any(t.startswith("verify_fy") for t in by_id.loc["9000000006", "secondary_tags"])
    assert by_id.loc["9000000007", "action_group"] == "No major flag"

    assert set(out["action_group"]).issubset(set(ACTION_GROUPS))
    assert set(by_id.loc["9000000001", "secondary_tags"]) == {
        "untraceable",
        "crowding_alert",
        "robust_flag",
        "unusual_year",
    }
    assert "untraceable" in by_id.loc["9000000003", "secondary_tags"]
    assert "high_need_chronic" in by_id.loc["9000000001", "fired_action_ids"]
    assert "data_verification" in by_id.loc["9000000006", "fired_action_ids"]
    assert (out["disclaimer"] == MANDATORY_DISCLAIMER).all()

    # PRD §2 wording check across all generated action strings
    forbidden = ("utilization", "idle", "unspent budget", "corrupt", "misuse")
    for actions in out["fired_actions"]:
        for item in actions:
            txt = item["follow_up"].lower()
            for word in forbidden:
                assert word not in txt


def test_regional_aggregates_exclude_province_governments() -> None:
    """Province governments must be excluded from regional city/mun aggregates and Need gap."""
    # Two regions: R01 and R02
    lgu_risk_df = pd.DataFrame(
        [
            # R01 city/mun
            {
                "psgc10": "0100000001",
                "region_code": "01",
                "lgu_type": "municipality",
                "coverage_eligible": True,
                "chronic": True,
                "total_collections_window_php": 1000.0,
                "total_spending_window_php": 400.0,
                "total_untraceable_window_php": 300.0,
                "total_spending_with_trace_php": 400.0,
                "untraceable_share_pooled": 0.75,
                "gap_php_total": 600.0,
                "risk": 0.80,
            },
            {
                "psgc10": "0100000002",
                "region_code": "01",
                "lgu_type": "component_city",
                "coverage_eligible": True,
                "chronic": False,
                "total_collections_window_php": 2000.0,
                "total_spending_window_php": 1700.0,
                "total_untraceable_window_php": 170.0,
                "total_spending_with_trace_php": 1700.0,
                "untraceable_share_pooled": 0.10,
                "gap_php_total": 300.0,
                "risk": 0.30,
            },
            # R01 province_government (huge numbers that MUST NOT enter R01 totals!)
            {
                "psgc10": "0100000000",
                "region_code": "01",
                "lgu_type": "province_government",
                "coverage_eligible": True,
                "chronic": True,
                "total_collections_window_php": 100000.0,
                "total_spending_window_php": 10000.0,
                "total_untraceable_window_php": 10000.0,
                "total_spending_with_trace_php": 10000.0,
                "untraceable_share_pooled": 1.00,
                "gap_php_total": 90000.0,
                "risk": 0.99,
            },
            # R02 city/mun
            {
                "psgc10": "0200000001",
                "region_code": "02",
                "lgu_type": "highly_urbanized_city",
                "coverage_eligible": True,
                "chronic": False,
                "total_collections_window_php": 4000.0,
                "total_spending_window_php": 3600.0,
                "total_untraceable_window_php": 900.0,
                "total_spending_with_trace_php": 3600.0,
                "untraceable_share_pooled": 0.25,
                "gap_php_total": 400.0,
                "risk": 0.40,
            },
        ]
    )

    ann_rows = []
    for yr in (2022, 2023, 2024):
        ann_rows.extend(
            [
                {
                    "psgc10": "0100000001",
                    "fiscal_year": yr,
                    "collections_php": 200.0,
                    "total_spending_php": 100.0,
                },
                {
                    "psgc10": "0100000002",
                    "fiscal_year": yr,
                    "collections_php": 500.0,
                    "total_spending_php": 300.0,
                },
                # Province spending MUST be excluded from regional sef_per_learner
                {
                    "psgc10": "0100000000",
                    "fiscal_year": yr,
                    "collections_php": 50000.0,
                    "total_spending_php": 20000.0,
                },
                {
                    "psgc10": "0200000001",
                    "fiscal_year": yr,
                    "collections_php": 1000.0,
                    "total_spending_php": 800.0,
                },
            ]
        )
    annual_df = compute_annual_metrics(pd.DataFrame(ann_rows))

    reg_ctx = pd.DataFrame(
        [
            {
                "region_code": "01",
                "region_name": "Region I",
                "poverty_pct": 25.0,  # higher poverty -> percentile 1.0
                "functional_literacy_pct": 80.0,  # lower literacy -> low_literacy_pct = 1.0
                "public_learners": 400,
                "public_schools": 10,  # learners_per_school = 40 -> crowding_pct = 1.0
                "gaa_per_learner_php": 15000.0,
                "nir_status": "standard",
            },
            {
                "region_code": "02",
                "region_name": "Region II",
                "poverty_pct": 10.0,  # lower poverty -> percentile 0.0
                "functional_literacy_pct": 92.0,  # higher literacy -> low_literacy_pct = 0.0
                "public_learners": 400,
                "public_schools": 20,  # learners_per_school = 20 -> crowding_pct = 0.0
                "gaa_per_learner_php": 16000.0,
                "nir_status": "standard",
            },
        ]
    )

    reg_df, prov_df = compute_regional_aggregates(lgu_risk_df, reg_ctx, annual_df)

    r1 = reg_df[reg_df["region_code"] == "01"].iloc[0]
    r2 = reg_df[reg_df["region_code"] == "02"].iloc[0]

    # R01 city/mun ONLY: 2 LGUs, 1 chronic (50%), coll=3000, spend=2100, untrace=470, gap=900
    assert r1["lgu_count"] == 2
    assert r1["eligible_count"] == 2
    assert r1["pct_chronic"] == pytest.approx(0.5)
    assert r1["pooled_ratio"] == pytest.approx(2100.0 / 3000.0)
    assert r1["untraceable_share_pooled"] == pytest.approx(470.0 / 2100.0)
    assert r1["gap_php_total"] == pytest.approx(900.0)
    assert r1["median_risk"] == pytest.approx(0.55)

    # Regional sef_per_learner: R01 = (100+300)/400 = 1.0 (resource_pct=0.0); R02 = 800/400 = 2.0 (resource_pct=1.0)
    assert r1["sef_per_learner"] == pytest.approx(1.0)
    assert r2["sef_per_learner"] == pytest.approx(2.0)
    assert r1["need_score"] == pytest.approx(1.0)
    assert r1["resource_pct"] == pytest.approx(0.0)
    assert r1["need_gap"] == pytest.approx(1.0)
    assert r2["need_score"] == pytest.approx(0.0)
    assert r2["resource_pct"] == pytest.approx(1.0)
    assert r2["need_gap"] == pytest.approx(-1.0)

    # Province summary holds R01 province government separately
    assert len(prov_df) == 1
    p1 = prov_df.iloc[0]
    assert p1["region_code"] == "01"
    assert p1["province_gov_count"] == 1
    assert p1["total_collections_window_php"] == pytest.approx(100000.0)
    assert p1["gap_php_total"] == pytest.approx(90000.0)
    assert p1["pooled_ratio"] == pytest.approx(0.10)
