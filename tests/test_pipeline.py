"""End-to-end pipeline and PRD §11 / ERD validation gate tests for EDU-MONEYTOR."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.build_sefwatch import build_sefwatch  # noqa: E402
from sefwatch.core import ACTION_GROUPS, MANDATORY_DISCLAIMER  # noqa: E402

OUTPUTS_DIR = REPO_ROOT / "outputs"
TABULAR_STEMS = (
    "lgu_dim",
    "peer_groups",
    "sef_annual",
    "sre_check",
    "lgu_poverty",
    "lgu_enrolment",
    "sef_window",
    "risk_results",
    "action_prompts",
    "regional_summary",
    "province_gov_summary",
)
JSON_FILES = ("coverage.json", "exceptions.json", "meta.json")
FORBIDDEN_WORDS = ("utilization", "idle", "unspent budget", "corrupt", "misuse")


@pytest.fixture(scope="module")
def published_outputs() -> dict[str, object]:
    """Load published Parquet tables and JSON reports from outputs/."""
    tables = {
        stem: pd.read_parquet(OUTPUTS_DIR / f"{stem}.parquet")
        for stem in TABULAR_STEMS
    }
    reports = {
        Path(name).stem: json.loads((OUTPUTS_DIR / name).read_text(encoding="utf-8"))
        for name in JSON_FILES
    }
    return {"tables": tables, "reports": reports}


def test_published_files_exist_and_csv_matches_parquet(
    published_outputs: dict[str, object],
) -> None:
    tables: dict[str, pd.DataFrame] = published_outputs["tables"]  # type: ignore[assignment]
    for stem in TABULAR_STEMS:
        parquet_path = OUTPUTS_DIR / f"{stem}.parquet"
        csv_path = OUTPUTS_DIR / f"{stem}.csv"
        assert parquet_path.exists(), f"Missing {parquet_path}"
        assert csv_path.exists(), f"Missing {csv_path}"
        csv_df = pd.read_csv(csv_path, low_memory=False)
        assert len(csv_df) == len(tables[stem]), f"Row mismatch for {stem}"
        assert list(csv_df.columns) == list(tables[stem].columns)

    for name in JSON_FILES:
        path = OUTPUTS_DIR / name
        assert path.exists(), f"Missing {path}"
        raw = path.read_text(encoding="utf-8")
        # Strict JSON check: reject NaN/Infinity literals
        json.loads(
            raw,
            parse_constant=lambda c: (_ for _ in ()).throw(
                ValueError(f"Invalid JSON constant {c!r} in {name}")
            ),
        )


def test_provenance_columns_present(published_outputs: dict[str, object]) -> None:
    tables: dict[str, pd.DataFrame] = published_outputs["tables"]  # type: ignore[assignment]
    for stem, df in tables.items():
        assert "rule_version" in df.columns, f"{stem} missing rule_version"
        assert "data_version" in df.columns, f"{stem} missing data_version"
        assert (df["rule_version"] == "1.0.0").all()
        assert df["data_version"].notna().all()

    assert "period_panel" in tables["sef_annual"].columns
    assert "period_window" in tables["sef_window"].columns
    assert "period_window" in tables["risk_results"].columns
    assert "period_need" in tables["risk_results"].columns
    assert "period_window" in tables["regional_summary"].columns
    assert "period_context" in tables["regional_summary"].columns
    assert (tables["risk_results"]["disclaimer"] == MANDATORY_DISCLAIMER).all()
    assert (tables["regional_summary"]["disclaimer"] == MANDATORY_DISCLAIMER).all()


def test_erd_keys_uniqueness_and_no_double_counting(
    published_outputs: dict[str, object],
) -> None:
    tables: dict[str, pd.DataFrame] = published_outputs["tables"]  # type: ignore[assignment]
    reports: dict[str, dict] = published_outputs["reports"]  # type: ignore[assignment]

    lgu_dim = tables["lgu_dim"]
    sef_annual = tables["sef_annual"]
    sre_check = tables["sre_check"]
    sef_window = tables["sef_window"]
    risk_results = tables["risk_results"]
    lgu_poverty = tables["lgu_poverty"]
    lgu_enrolment = tables["lgu_enrolment"]

    assert lgu_dim["psgc10"].is_unique
    assert sef_window["psgc10"].is_unique
    assert risk_results["psgc10"].is_unique
    assert lgu_poverty["psgc10"].is_unique
    assert lgu_enrolment["psgc10"].is_unique

    assert not sef_annual.duplicated(subset=["psgc10", "fiscal_year"]).any()
    assert not sre_check.duplicated(subset=["psgc10", "fiscal_year"]).any()

    assert len(lgu_dim) == len(sef_window) == len(risk_results) == 1716
    assert set(lgu_dim["psgc10"]) == set(sef_window["psgc10"]) == set(risk_results["psgc10"])

    cov = reports["coverage"]
    assert cov["key_audit"]["full_key_duplicate_count"] == 0
    assert cov["key_audit"]["apparent_duplicates_without_lgu_type_count"] == 198
    assert cov["key_audit"]["apparent_duplicates_by_sheet"] == {
        "Expenditures": 99,
        "Income": 99,
    }
    assert cov["key_audit"]["dropped_for_apparent_duplication"] == 0
    assert cov["reconciliation_and_sre"]["category_reconciliation"]["mismatch_count"] == 0
    assert cov["reconciliation_and_sre"]["sre_validation"]["agreement_rate"] > 0.999

    # Verify category sums never double-count Total Expenditures
    valid_ann = sef_annual[sef_annual["is_valid_year"]]
    recomputed_sum = (
        valid_ann["untraceable_php"]
        + valid_ann["school_php"]
        + valid_ann["other_categories_php"]
    )
    assert np.allclose(
        recomputed_sum.to_numpy(),
        valid_ann["total_spending_php"].to_numpy(),
        rtol=1e-4,
        atol=1.0,
    )


def test_action_typology_and_prompts_consistency(
    published_outputs: dict[str, object],
) -> None:
    tables: dict[str, pd.DataFrame] = published_outputs["tables"]  # type: ignore[assignment]
    reports: dict[str, dict] = published_outputs["reports"]  # type: ignore[assignment]

    rr = tables["risk_results"]
    prompts = tables["action_prompts"]

    assert rr["action_group"].notna().all()
    assert set(rr["action_group"].unique()).issubset(set(ACTION_GROUPS))

    counts = rr["action_group"].value_counts().to_dict()
    cov_counts = reports["coverage"]["scoring_and_typology"]["action_group_counts"]
    assert sum(cov_counts.values()) == len(rr) == 1716
    for grp, cnt in cov_counts.items():
        assert counts.get(grp, 0) == cnt

    # Action prompts rows match exploded fired_action_ids exactly
    expected_pairs = {
        (str(r.psgc10), str(aid))
        for r in rr.itertuples(index=False)
        for aid in r.fired_action_ids
    }
    actual_pairs = set(zip(prompts["psgc10"].astype(str), prompts["rule"].astype(str)))
    assert actual_pairs == expected_pairs
    assert (prompts["disclaimer"] == MANDATORY_DISCLAIMER).all()


def test_province_governments_isolated_and_regional_summary_18(
    published_outputs: dict[str, object],
) -> None:
    tables: dict[str, pd.DataFrame] = published_outputs["tables"]  # type: ignore[assignment]
    rr = tables["risk_results"]
    reg = tables["regional_summary"]
    prov = tables["province_gov_summary"]
    pov = tables["lgu_poverty"]
    enr = tables["lgu_enrolment"]

    assert len(reg) == 18
    assert reg["region_code"].is_unique
    assert len(prov) == 17  # All regions except NCR have province governments

    prov_lgus = rr[rr["lgu_type"] == "province_government"]
    cm_lgus = rr[rr["lgu_type"] != "province_government"]
    assert len(prov_lgus) == 82
    assert len(cm_lgus) == 1634

    assert int(reg["lgu_count"].sum()) == len(cm_lgus)
    assert int(prov["province_gov_count"].sum()) == len(prov_lgus)

    # No province government leakage into poverty/enrolment/need_gap
    prov_codes = set(prov_lgus["psgc10"])
    assert not (prov_codes & set(pov["psgc10"]))
    assert not (prov_codes & set(enr["psgc10"]))
    assert prov_lgus["poverty_incidence_pct"].isna().all()
    assert prov_lgus["sef_per_learner"].isna().all()
    assert prov_lgus["need_gap"].isna().all()
    assert prov_lgus["N"].isna().all()

    # NIR & BARMM rules in regional_summary
    reg_by_code = reg.set_index("region_code")
    assert reg_by_code.loc["18", "nir_status"] == "combined_vi_vii_nir"
    assert reg_by_code.loc["06", "gaa_per_learner_php"] == pytest.approx(
        reg_by_code.loc["18", "gaa_per_learner_php"]
    )
    assert reg_by_code.loc["07", "gaa_per_learner_php"] == pytest.approx(
        reg_by_code.loc["18", "gaa_per_learner_php"]
    )
    assert reg_by_code.loc["19", "nir_status"] == "not_separately_appropriated"
    assert pd.isna(reg_by_code.loc["19", "gaa_per_learner_php"])


def test_no_nan_imputation_and_contributions_sum_to_risk(
    published_outputs: dict[str, object],
) -> None:
    tables: dict[str, pd.DataFrame] = published_outputs["tables"]  # type: ignore[assignment]
    rr = tables["risk_results"]

    low_cov = rr[rr["years_valid"] < 5]
    assert len(low_cov) == 175
    for col in ("S", "T", "N", "V", "risk"):
        assert low_cov[col].isna().all()
    assert (~low_cov["chronic"]).all()
    assert (low_cov["action_group"] == "Insufficient data").all()

    low_vol = rr[rr["years_valid"] < 4]
    assert low_vol["volatility"].isna().all()
    assert low_vol["V"].isna().all()

    scored = rr[rr["risk"].notna()]
    assert len(scored) == 1541
    contrib_sum = (
        scored["contrib_S"].fillna(0.0)
        + scored["contrib_T"].fillna(0.0)
        + scored["contrib_N"].fillna(0.0)
        + scored["contrib_V"].fillna(0.0)
    )
    assert np.allclose(contrib_sum.to_numpy(), scored["risk"].to_numpy(), atol=1e-12)

    weight_sum = (
        scored["weight_S_eff"].fillna(0.0)
        + scored["weight_T_eff"].fillna(0.0)
        + scored["weight_N_eff"].fillna(0.0)
        + scored["weight_V_eff"].fillna(0.0)
    )
    assert np.allclose(weight_sum.to_numpy(), 1.0, atol=1e-12)


def test_three_real_lgus_match_annual_source_metrics(
    published_outputs: dict[str, object],
) -> None:
    """Verify HUC, Priority review municipality, and zero-spending/zero-collection LGUs."""
    tables: dict[str, pd.DataFrame] = published_outputs["tables"]  # type: ignore[assignment]
    rr = tables["risk_results"].set_index("psgc10")
    ann = tables["sef_annual"]

    for psgc10, expected_group, expected_type in (
        ("0330100000", "Reporting fix", "highly_urbanized_city"),
        ("0501721000", "Priority review", "municipality"),
        ("0501702000", "Insufficient data", "municipality"),
        # Mahatao: 5 valid years plus a zero-spending year -> Option B keeps it scored (verify tag)
        ("0200904000", "No major flag", "municipality"),
    ):
        row = rr.loc[psgc10]
        assert row["lgu_type"] == expected_type
        assert row["action_group"] == expected_group

        sub = ann[(ann["psgc10"] == psgc10) & (ann["fiscal_year"].between(2019, 2025))]
        valid = sub[sub["is_valid_year"]]
        assert int(row["years_valid"]) == len(valid)
        if len(valid) > 0:
            exp_ratio = float(valid["total_spending_php"].sum()) / float(
                valid["collections_php"].sum()
            )
            assert row["pooled_ratio"] == pytest.approx(exp_ratio)
            assert int(row["low_years"]) == int((valid["ratio"] < 0.60).sum())
            assert row["gap_php_total"] == pytest.approx(float(valid["gap_php"].sum()))
            exp_untrace = float(valid["untraceable_php"].sum()) / float(
                valid["total_spending_php"].sum()
            )
            assert row["untraceable_share_pooled"] == pytest.approx(exp_untrace)
        else:
            assert pd.isna(row["pooled_ratio"])
            assert pd.isna(row["risk"])


def test_prd_section2_wording_rules() -> None:
    """Ensure PRD §2 forbidden words do not appear in build_sefwatch.py or outputs."""
    targets = [
        REPO_ROOT / "pipeline" / "build_sefwatch.py",
        *(OUTPUTS_DIR / f for f in JSON_FILES),
        OUTPUTS_DIR / "action_prompts.csv",
        OUTPUTS_DIR / "risk_results.csv",
        OUTPUTS_DIR / "regional_summary.csv",
        OUTPUTS_DIR / "province_gov_summary.csv",
    ]
    for path in targets:
        text = path.read_text(encoding="utf-8").lower()
        for word in FORBIDDEN_WORDS:
            assert word not in text, f"Forbidden PRD §2 word {word!r} found in {path}"


def test_end_to_end_reproducibility_to_tmp_dir(
    tmp_path: Path, published_outputs: dict[str, object]
) -> None:
    """Running build_sefwatch into a fresh tmp directory reproduces exact outputs."""
    sentinel = tmp_path / "boundaries_validation.json"
    sentinel.write_text('{"preserved": true}\n', encoding="utf-8")

    res = build_sefwatch(root_dir=REPO_ROOT, output_dir=tmp_path)

    # boundaries_validation.json must remain untouched
    assert json.loads(sentinel.read_text(encoding="utf-8")) == {"preserved": True}

    pub_tables: dict[str, pd.DataFrame] = published_outputs["tables"]  # type: ignore[assignment]
    pub_cov: dict = published_outputs["reports"]["coverage"]  # type: ignore[index]

    assert res["coverage"]["scoring_and_typology"]["action_group_counts"] == (
        pub_cov["scoring_and_typology"]["action_group_counts"]
    )
    assert res["coverage"]["scoring_and_typology"]["spearman_stability"] == pytest.approx(
        pub_cov["scoring_and_typology"]["spearman_stability"]
    )

    for stem in ("lgu_dim", "sef_window", "regional_summary", "province_gov_summary"):
        rebuilt_df = pd.read_parquet(tmp_path / f"{stem}.parquet")
        pd.testing.assert_frame_equal(rebuilt_df, pub_tables[stem])
